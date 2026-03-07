/**
 * @file app/api/phase1/cluster/[id]/drilldown/route.ts
 * @description GET /api/phase1/cluster/:id/drilldown[?year=YYYY]
 *
 * Returns enriched cluster details used by the ChartPair drilldown panel:
 *   - clusterName
 *   - topTerms (from top_terms_by_cluster_tfidf.parquet)
 *   - topCpcTokens: top-10 CPC tokens with freq (from sampled_preload_cpc_full.parquet)
 *   - samplePatents: up to 10 patents with title + abstract + cpc_tokens
 *
 * Query params:
 *   ?year=YYYY  — when present, restricts topCpcTokens and samplePatents to that year only.
 *
 * Data sources (all from data/outputs/phase1/):
 *   - cluster_assignments.parquet      (patent_id, clusterId, year, title, clusterName)
 *   - top_terms_by_cluster_tfidf.parquet (cluster_id, top_terms)
 *   - sampled_preload_cpc_full.parquet  (patent_id, year, title, abstract, cpc_tokens)
 *
 * Leakage prevention: structural Phase 1 outputs only — no growth labels or Phase 2 features.
 *
 * @module api/phase1/cluster/drilldown
 */

import { NextResponse } from 'next/server';
import path from 'path';
import { readFile } from 'fs/promises';

const PHASE1_DIR = path.join(process.cwd(), 'data', 'outputs', 'phase1');
const ASSIGNMENTS_PARQUET = path.join(PHASE1_DIR, 'cluster_assignments.parquet');
const TOP_TERMS_PARQUET  = path.join(PHASE1_DIR, 'top_terms_by_cluster_tfidf.parquet');
const CPC_FULL_PARQUET   = path.join(PHASE1_DIR, 'sampled_preload_cpc_full.parquet');
const SUMMARY_PATH       = path.join(PHASE1_DIR, 'phase1_summary.json');

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function tryRequireDuckDB(): any | null {
  try { return require('duckdb'); } catch { return null; }
}

/** Strip trailing TF-IDF score from term strings: "term (1234.5)" → "term" */
function stripScore(s: string): string {
  return s.replace(/\s*\(\d+(?:\.\d+)?\)\s*$/, '').trim();
}

/** Parse Python list-of-string or JS array into clean term strings. */
function parseTopTerms(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return (raw as unknown[]).map((s) => stripScore(String(s))).filter(Boolean);
  try {
    const inner = String(raw).trim().replace(/^\[|\]$/g, '');
    const items = inner.match(/'[^']*'|"[^"]*"/g) ?? [];
    return items.map((s) => stripScore(s.replace(/^['"]/,'').replace(/['"]$/,''))).filter(Boolean);
  } catch {
    return [];
  }
}

/**
 * Parse cpc_tokens: handles space-separated string OR DuckDB LIST / JS array.
 * Returns individual tokens filtered to non-empty strings.
 */
function parseCpcTokens(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return (raw as unknown[]).map(String).filter(Boolean);
  const str = String(raw).trim();
  if (!str) return [];
  // JSON array stringification?
  if (str.startsWith('[')) {
    try {
      const parsed = JSON.parse(str);
      if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
    } catch { /* fall through */ }
  }
  // Space-separated (common for CPC codes)
  return str.split(/\s+/).filter(Boolean);
}

/** Aggregate CPC token frequency from an array of raw cpc_tokens values. */
function aggregateCpcFreq(rawValues: unknown[]): { token: string; freq: number }[] {
  const freq = new Map<string, number>();
  for (const raw of rawValues) {
    for (const token of parseCpcTokens(raw)) {
      freq.set(token, (freq.get(token) ?? 0) + 1);
    }
  }
  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 10)
    .map(([token, freq]) => ({ token, freq }));
}

// ── Route handler ────────────────────────────────────────────────────────────

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  const idStr = params?.id ?? null;
  const clusterId = idStr ? Number(idStr) : NaN;
  if (Number.isNaN(clusterId)) {
    return NextResponse.json(
      { success: false, error: { code: 'INVALID_ID', message: 'Cluster id must be a number' } },
      { status: 400 }
    );
  }

  const { searchParams } = new URL(request.url);
  const yearParam = searchParams.get('year');
  const selectedYear: number | null = yearParam ? Number(yearParam) : null;

  const duckdb = tryRequireDuckDB();

  if (!duckdb) {
    // ── JSON-only fallback (no DuckDB) ────────────────────────────────────────
    try {
      const raw = await readFile(SUMMARY_PATH, 'utf-8');
      const json = JSON.parse(raw) as { clusters?: any[] };
      const cluster = (json?.clusters ?? []).find((c: any) => Number(c.clusterId) === clusterId);
      if (!cluster) {
        return NextResponse.json(
          { success: false, error: { code: 'NOT_FOUND', message: 'Cluster not found' } },
          { status: 404 }
        );
      }
      return NextResponse.json({
        success: true,
        data: {
          clusterId,
          clusterName: cluster.clusterName ?? `Cluster ${clusterId}`,
          topTerms: cluster.topTerms ?? [],
          topCpcTokens: [],
          samplePatents: [],
        },
      });
    } catch {
      return NextResponse.json(
        { success: false, error: { code: 'DUCKDB_NOT_AVAILABLE', message: 'DuckDB unavailable' } },
        { status: 500 }
      );
    }
  }

  // ── DuckDB queries (in-memory) ────────────────────────────────────────────
  const db = new duckdb.Database(':memory:');
  const conn = db.connect();

  const posixAssign   = ASSIGNMENTS_PARQUET.replace(/\\/g, '/');
  const posixTerms    = TOP_TERMS_PARQUET.replace(/\\/g, '/');
  const posixCpcFull  = CPC_FULL_PARQUET.replace(/\\/g, '/');

  const assignSrc  = `read_parquet('${posixAssign}')`;
  const termsSrc   = `read_parquet('${posixTerms}')`;
  const cpcSrc     = `read_parquet('${posixCpcFull}')`;

  const yearFilter   = selectedYear ? `AND ca.year = ${selectedYear}` : '';
  const cpcYearFilter = selectedYear ? `AND cpc.year = ${selectedYear}` : '';

  try {
    // 1) Cluster name
    const nameSql = `
      SELECT ANY_VALUE(clusterName) AS clusterName
      FROM ${assignSrc}
      WHERE clusterId = ${clusterId}`;
    const nameRow: any = await new Promise((resolve, reject) =>
      conn.all(nameSql, (err: Error | null, rows?: any[]) =>
        err ? reject(err) : resolve(rows?.[0] ?? null)
      )
    ).catch(() => null);

    // 2) Top terms
    const ttSql = `
      SELECT top_terms
      FROM ${termsSrc}
      WHERE cluster_id = ${clusterId}
      LIMIT 1`;
    const ttRow: any = await new Promise((resolve, reject) =>
      conn.all(ttSql, (err: Error | null, rows?: any[]) =>
        err ? reject(err) : resolve(rows?.[0] ?? null)
      )
    ).catch(() => null);

    // 3) Sample patents joined with CPC full data
    //    cast both patent_id to VARCHAR for safe join across parquet type differences
    const sampleSql = `
      SELECT
        ca.patent_id,
        ca.year,
        ca.title,
        cpc.abstract,
        cpc.cpc_tokens
      FROM ${assignSrc} ca
      INNER JOIN ${cpcSrc} cpc
        ON CAST(ca.patent_id AS VARCHAR) = CAST(cpc.patent_id AS VARCHAR)
      WHERE ca.clusterId = ${clusterId}
        ${yearFilter}
      ORDER BY RANDOM()
      LIMIT 10`;
    const sampleRows: any[] = await new Promise<any[]>((resolve, reject) =>
      conn.all(sampleSql, (err: Error | null, rows?: any[]) =>
        err ? reject(err) : resolve(rows || [])
      )
    ).catch(() => [] as any[]);

    // 4) Fetch raw cpc_tokens for the cluster (for freq aggregation in JS)
    //    limit to prevent excessive memory usage; 3000 rows is enough for token stats
    const cpcTokensSql = `
      SELECT cpc.cpc_tokens
      FROM ${assignSrc} ca
      INNER JOIN ${cpcSrc} cpc
        ON CAST(ca.patent_id AS VARCHAR) = CAST(cpc.patent_id AS VARCHAR)
      WHERE ca.clusterId = ${clusterId}
        ${cpcYearFilter}
      LIMIT 3000`;
    const cpcTokenRows: any[] = await new Promise<any[]>((resolve, reject) =>
      conn.all(cpcTokensSql, (err: Error | null, rows?: any[]) =>
        err ? reject(err) : resolve(rows || [])
      )
    ).catch(() => [] as any[]);

    try { conn.close(); } catch { /* ignore */ }
    try { db.close(); }  catch { /* ignore */ }

    const topTerms = parseTopTerms(ttRow?.top_terms ?? ttRow?.topTerms ?? null);
    const topCpcTokens = aggregateCpcFreq(cpcTokenRows.map((r) => r.cpc_tokens));

    return NextResponse.json({
      success: true,
      data: {
        clusterId,
        clusterName: nameRow?.clusterName ?? `Cluster ${clusterId}`,
        topTerms,
        topCpcTokens,
        samplePatents: sampleRows.map((r) => ({
          patent_id: r.patent_id,
          year: Number(r.year),
          title: String(r.title ?? ''),
          abstract: String(r.abstract ?? ''),
          cpc_tokens: r.cpc_tokens,
        })),
      },
    });
  } catch (err: unknown) {
    try { conn.close(); } catch { /* ignore */ }
    try { db.close(); }  catch { /* ignore */ }
    const msg = err instanceof Error ? err.message : 'Query failed';
    return NextResponse.json(
      { success: false, error: { code: 'QUERY_FAILED', message: msg } },
      { status: 500 }
    );
  }
}
