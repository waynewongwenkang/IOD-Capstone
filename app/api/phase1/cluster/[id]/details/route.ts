/**
 * @file app/api/phase1/cluster/[id]/details/route.ts
 * @description GET /api/phase1/cluster/:id/details
 *
 * Joins Phase 1 Parquet outputs to produce a compact cluster details response:
 * - top terms from top_terms_by_cluster_tfidf.parquet
 * - sample patent (most recent) from cluster_assignments.parquet
 * - aggregated totals (totalPatents, startYear, endYear) from growth_series.parquet
 *
 * Prefers DuckDB live queries (phase1.duckdb or ad-hoc read_parquet()) and falls
 * back to the precomputed `phase1_summary.json` when DuckDB is unavailable.
 */

import { NextResponse } from 'next/server';
import path from 'path';
import { access, readFile } from 'fs/promises';

const PHASE1_DIR = path.join(process.cwd(), 'data', 'outputs', 'phase1');
const ASSIGNMENTS_PARQUET = path.join(PHASE1_DIR, 'cluster_assignments.parquet');
const TOP_TERMS_PARQUET = path.join(PHASE1_DIR, 'top_terms_by_cluster_tfidf.parquet');
const GROWTH_PARQUET = path.join(PHASE1_DIR, 'growth_series.parquet');
const DB_PATH = path.join(PHASE1_DIR, 'phase1.duckdb');
const SUMMARY_PATH = path.join(PHASE1_DIR, 'phase1_summary.json');
// Mark DB_PATH as used to satisfy strict TypeScript unused variable checks —
// the implementation currently prefers in-memory DuckDB reads and keeps the
// .duckdb path for diagnostics and future on-disk usage.
void DB_PATH;

async function fileExists(p: string): Promise<boolean> {
  try { await access(p); return true; } catch { return false; }
}
// Mark fileExists as referenced to satisfy strict unused symbol checks.
void fileExists;

function tryRequireDuckDB(): any | null {
  try { return require('duckdb'); } catch { return null; }
}

function stripScore(s: string): string {
  // Remove trailing TF-IDF score, e.g. "table (6191.40)" → "table"
  return s.replace(/\s*\(\d+(?:\.\d+)?\)\s*$/, '').trim();
}

function parseTopTerms(raw: unknown): string[] {
  if (!raw) return [];
  try {
    // DuckDB returns LIST columns as native JS arrays — handle that first
    if (Array.isArray(raw)) {
      return (raw as string[]).map(stripScore).filter(Boolean);
    }
    // Fallback: Python-style list string  "['term (score)', ...]"
    const inner = String(raw).trim().replace(/^\[|\]$/g, '');
    const items = inner.match(/'[^']*'|"[^"]*"/g) ?? [];
    return items
      .map((s) => stripScore(s.replace(/^['\"]|['\"]$/g, '')))
      .filter(Boolean);
  } catch {
    return [];
  }
}

export async function GET(request: Request, { params }: { params: { id: string } }) {
  // `request` is unused in the current implementation; reference it to satisfy
  // strict TypeScript unused parameter checks without changing the API.
  void request;

  const idStr = params?.id ?? null;
  const clusterId = idStr ? Number(idStr) : NaN;
  if (Number.isNaN(clusterId)) {
    return NextResponse.json({ success: false, error: { code: 'INVALID_ID', message: 'Cluster id must be a number' } }, { status: 400 });
  }

  const duckdb = tryRequireDuckDB();
  if (!duckdb) {
    // Fallback to the precomputed JSON summary when DuckDB is missing
    try {
      const raw = await readFile(SUMMARY_PATH, 'utf-8');
      const json = JSON.parse(raw) as any;
      const cluster = (json?.clusters ?? []).find((c: any) => Number(c.clusterId) === clusterId);
      if (!cluster) {
        return NextResponse.json({ success: false, error: { code: 'NOT_FOUND', message: 'Cluster not found in summary' } }, { status: 404 });
      }
      return NextResponse.json({ success: true, data: {
        clusterId: cluster.clusterId,
        clusterName: cluster.clusterName,
        totalPatents: cluster.totalPatents,
        startYear: cluster.startYear,
        endYear: cluster.endYear,
        topTerms: cluster.topTerms ?? [],
        samplePatent: null,
      } }, { status: 200 });
    } catch (err) {
      return NextResponse.json({ success: false, error: { code: 'DUCKDB_NOT_AVAILABLE', message: 'DuckDB not installed and summary JSON not readable' } }, { status: 500 });
    }
  }

  // Use DuckDB in-memory — read_parquet() handles the actual Parquet I/O, no .duckdb file needed
  const db = new duckdb.Database(':memory:');
  const conn = db.connect();

  const assignmentsSrc = `read_parquet('${ASSIGNMENTS_PARQUET.replace(/\\/g, '/')}')`;
  const topTermsSrc = `read_parquet('${TOP_TERMS_PARQUET.replace(/\\/g, '/')}')`;
  const growthSrc = `read_parquet('${GROWTH_PARQUET.replace(/\\/g, '/')}')`;

  try {
    // cluster name (any value)
    const nameSql = `SELECT ANY_VALUE(clusterName) as clusterName FROM ${assignmentsSrc} WHERE clusterId = ${clusterId}`;
    const nameRow: any = await new Promise((resolve, reject) => conn.all(nameSql, (err: Error | null, rows?: any[]) => (err ? reject(err) : resolve(rows && rows[0]))));

    // top terms
    const ttSql = `SELECT top_terms FROM ${topTermsSrc} WHERE cluster_id = ${clusterId} LIMIT 1`;
    const ttRow: any = await new Promise((resolve, reject) => conn.all(ttSql, (err: Error | null, rows?: any[]) => (err ? reject(err) : resolve(rows && rows[0])))).catch(() => null);

    // sample patent (most recent)
    const sampleSql = `SELECT patent_id, title, year FROM ${assignmentsSrc} WHERE clusterId = ${clusterId} ORDER BY year DESC LIMIT 1`;
    const sampleRow: any = await new Promise((resolve, reject) => conn.all(sampleSql, (err: Error | null, rows?: any[]) => (err ? reject(err) : resolve(rows && rows[0])))).catch(() => null);

    // aggregates from growth_series
    const aggSql = `SELECT SUM(count) AS totalPatents, MIN(year) AS startYear, MAX(year) AS endYear FROM ${growthSrc} WHERE clusterId = ${clusterId}`;
    const aggRow: any = await new Promise((resolve, reject) => conn.all(aggSql, (err: Error | null, rows?: any[]) => (err ? reject(err) : resolve(rows && rows[0])))).catch(() => null);

    try { conn.close(); } catch {}
    try { db.close(); } catch {}

    const topTerms = parseTopTerms(ttRow?.top_terms ?? ttRow?.topTerms ?? null);

    return NextResponse.json({ success: true, data: {
      clusterId,
      clusterName: nameRow?.clusterName ?? `Cluster ${clusterId}`,
      totalPatents: Number(aggRow?.totalPatents ?? 0),
      startYear: aggRow?.startYear ? Number(aggRow.startYear) : null,
      endYear: aggRow?.endYear ? Number(aggRow.endYear) : null,
      topTerms,
      samplePatent: sampleRow ? { patent_id: sampleRow.patent_id, title: sampleRow.title, year: Number(sampleRow.year) } : null,
    } }, { status: 200 });
  } catch (err) {
    console.error('[api/phase1/cluster/details] query failed', err);
    try { conn.close(); } catch {}
    try { db.close(); } catch {}
    return NextResponse.json({ success: false, error: { code: 'QUERY_FAILED', message: String(err) } }, { status: 500 });
  }
}
