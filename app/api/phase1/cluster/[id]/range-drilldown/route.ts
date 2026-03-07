/**
 * @file app/api/phase1/cluster/[id]/range-drilldown/route.ts
 * @description GET /api/phase1/cluster/:id/range-drilldown?startYear=YYYY&endYear=YYYY
 *
 * Range-aware drilldown for the Phase 1 interactive analysis page.
 * Returns all data needed for the three-row layout's Row 2 and Row 3.
 *
 * Response includes:
 *   - KPI stats: rangeCount, rangeTotalAll, sharePct, yoy, yoyPct, peakYear, allTimeCount
 *   - topTerms from TF-IDF
 *   - topCpcCodes: top-10 CPC subclass codes with freq + resolved title
 *   - samplePatents: up to 10 patents within the range
 *
 * Query params:
 *   startYear — range start (inclusive, defaults to min year)
 *   endYear   — range end (inclusive, defaults to max year)
 *
 * Data sources (data/outputs/phase1/):
 *   - growth_series.parquet            (clusterId, year, count)
 *   - cluster_assignments.parquet      (patent_id, clusterId, year, title, clusterName)
 *   - top_terms_by_cluster_tfidf.parquet (cluster_id, top_terms)
 *   - sampled_preload_cpc_full.parquet  (patent_id, year, title, abstract, cpc_tokens)
 *
 * CPC titles loaded from data/cpc_titles.json (static lookup).
 *
 * Leakage prevention: structural Phase 1 outputs only.
 *
 * @module api/phase1/cluster/range-drilldown
 */

import { NextResponse } from 'next/server';
import path from 'path';
import { readFile } from 'fs/promises';

const PHASE1_DIR         = path.join(process.cwd(), 'data', 'outputs', 'phase1');
const GROWTH_PARQUET     = path.join(PHASE1_DIR, 'growth_series.parquet');
const ASSIGNMENTS_PARQUET = path.join(PHASE1_DIR, 'cluster_assignments.parquet');
const TOP_TERMS_PARQUET  = path.join(PHASE1_DIR, 'top_terms_by_cluster_tfidf.parquet');
const CPC_FULL_PARQUET   = path.join(PHASE1_DIR, 'sampled_preload_cpc_full.parquet');
const SUMMARY_PATH       = path.join(PHASE1_DIR, 'phase1_summary.json');
const CPC_TITLES_PATH    = path.join(process.cwd(), 'data', 'cpc_titles.json');

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function tryRequireDuckDB(): any | null {
  try { return require('duckdb'); } catch { return null; }
}

/** Strip trailing TF-IDF score from term strings: "term (1234.5)" → "term" */
function stripScore(s: string): string {
  return s.replace(/\s*\(\d+(?:\.\d+)?\)\s*$/, '').trim();
}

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

function parseCpcTokens(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return (raw as unknown[]).map(String).filter(Boolean);
  const str = String(raw).trim();
  if (!str) return [];
  if (str.startsWith('[')) {
    try {
      const parsed = JSON.parse(str);
      if (Array.isArray(parsed)) return parsed.map(String).filter(Boolean);
    } catch { /* fall through */ }
  }
  return str.split(/\s+/).filter(Boolean);
}

/**
 * Given raw CPC token values, extract 4-char subclass codes and aggregate freq.
 * Returns top-N sorted by freq desc.
 */
function aggregateCpcSubclass(rawValues: unknown[], limit = 10): { code: string; freq: number }[] {
  const freq = new Map<string, number>();
  for (const raw of rawValues) {
    for (const token of parseCpcTokens(raw)) {
      if (token.length >= 4) {
        // Normalize: take first 4 chars as subclass
        const subclass = token.slice(0, 4).toUpperCase();
        // Only include if it looks like a valid CPC subclass (letter, letter, digit, letter)
        if (/^[A-H][0-9A-Z][0-9A-Z][A-Z]$/i.test(subclass)) {
          freq.set(subclass, (freq.get(subclass) ?? 0) + 1);
        }
      }
    }
  }
  return Array.from(freq.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([code, freq]) => ({ code, freq }));
}

// ── Route handler ─────────────────────────────────────────────────────────────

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
  const startYearParam = searchParams.get('startYear');
  const endYearParam   = searchParams.get('endYear');
  const startYear: number | null = startYearParam ? Number(startYearParam) : null;
  const endYear: number | null   = endYearParam   ? Number(endYearParam)   : null;

  // Load CPC titles lookup (non-failing — missing titles fall back to code)
  let cpcTitles: Record<string, string> = {};
  try {
    const raw = await readFile(CPC_TITLES_PATH, 'utf-8');
    cpcTitles = JSON.parse(raw) as Record<string, string>;
  } catch { /* use empty lookup */ }

  const duckdb = tryRequireDuckDB();

  // ── JSON-only fallback ────────────────────────────────────────────────────
  if (!duckdb) {
    try {
      const raw = await readFile(SUMMARY_PATH, 'utf-8');
      const json = JSON.parse(raw) as { clusters?: Array<Record<string, unknown>> };
      const cluster = (json?.clusters ?? []).find((c) => Number(c.clusterId) === clusterId);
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
          kpi: {
            rangeCount: cluster.totalPatents ?? 0,
            rangeTotalAll: null,
            sharePct: null,
            yoy: null,
            yoyPct: null,
            peakYear: null,
            allTimeCount: cluster.totalPatents ?? 0,
          },
          topTerms: cluster.topTerms ?? [],
          topCpcCodes: [],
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

  // ── DuckDB queries ────────────────────────────────────────────────────────
  const db = new duckdb.Database(':memory:');
  const conn = db.connect();

  const posixGrowth   = GROWTH_PARQUET.replace(/\\/g, '/');
  const posixAssign   = ASSIGNMENTS_PARQUET.replace(/\\/g, '/');
  const posixTerms    = TOP_TERMS_PARQUET.replace(/\\/g, '/');
  const posixCpcFull  = CPC_FULL_PARQUET.replace(/\\/g, '/');

  const growthSrc  = `read_parquet('${posixGrowth}')`;
  const assignSrc  = `read_parquet('${posixAssign}')`;
  const termsSrc   = `read_parquet('${posixTerms}')`;
  const cpcSrc     = `read_parquet('${posixCpcFull}')`;

  // Range filter fragment
  const rangeFilter    = startYear && endYear  ? `AND year >= ${startYear} AND year <= ${endYear}`
                       : startYear              ? `AND year >= ${startYear}`
                       : endYear                ? `AND year <= ${endYear}`
                       :                          '';
  // Used inside CTEs (no table alias inside the CTE body)
  const innerRangeFilter = startYear && endYear  ? `AND year >= ${startYear} AND year <= ${endYear}`
                         : startYear              ? `AND year >= ${startYear}`
                         : endYear                ? `AND year <= ${endYear}`
                         :                          '';

  try {
    // 1) Cluster name
    const nameSql = `
      SELECT ANY_VALUE(clusterName) AS clusterName
      FROM ${assignSrc}
      WHERE clusterId = ${clusterId}`;
    const nameRow = await new Promise<Record<string, unknown>|null>((resolve, reject) =>
      conn.all(nameSql, (err: Error|null, rows?: Record<string, unknown>[]) =>
        err ? reject(err) : resolve(rows?.[0] ?? null)
      )
    ).catch(() => null);

    // 2) Range count for this cluster
    const rangeCountSql = `
      SELECT COALESCE(SUM(count), 0) AS rangeCount
      FROM ${growthSrc}
      WHERE clusterId = ${clusterId}
        ${rangeFilter}`;
    const rangeCountRow = await new Promise<Record<string, unknown>|null>((resolve, reject) =>
      conn.all(rangeCountSql, (err: Error|null, rows?: Record<string, unknown>[]) =>
        err ? reject(err) : resolve(rows?.[0] ?? null)
      )
    ).catch(() => null);

    // 3) Range total across ALL clusters (for share %)
    const rangeTotalSql = `
      SELECT COALESCE(SUM(count), 0) AS rangeTotalAll
      FROM ${growthSrc}
      WHERE 1=1 ${rangeFilter}`;
    const rangeTotalRow = await new Promise<Record<string, unknown>|null>((resolve, reject) =>
      conn.all(rangeTotalSql, (err: Error|null, rows?: Record<string, unknown>[]) =>
        err ? reject(err) : resolve(rows?.[0] ?? null)
      )
    ).catch(() => null);

    // 4) All-time count for this cluster
    const allTimeSql = `
      SELECT COALESCE(SUM(count), 0) AS allTimeCount
      FROM ${growthSrc}
      WHERE clusterId = ${clusterId}`;
    const allTimeRow = await new Promise<Record<string, unknown>|null>((resolve, reject) =>
      conn.all(allTimeSql, (err: Error|null, rows?: Record<string, unknown>[]) =>
        err ? reject(err) : resolve(rows?.[0] ?? null)
      )
    ).catch(() => null);

    // 5) Year-by-year counts for this cluster within range → derive YoY and peak
    //    DuckDB returns BIGINT columns as JS BigInt — cast to Number immediately
    //    to avoid "Cannot convert a BigInt value to a number" from NextResponse.json()
    const yearSeriesSql = `
      SELECT CAST(year AS INTEGER) AS year, CAST(count AS BIGINT) AS count
      FROM ${growthSrc}
      WHERE clusterId = ${clusterId}
        ${rangeFilter}
      ORDER BY year ASC`;
    const yearSeriesRaw = await new Promise<Array<Record<string, unknown>>>((resolve, reject) =>
      conn.all(yearSeriesSql, (err: Error|null, rows?: Array<Record<string, unknown>>) =>
        err ? reject(err) : resolve(rows || [])
      )
    ).catch(() => [] as Array<Record<string, unknown>>);
    // Normalise to plain Numbers — DuckDB may still return BigInt for BIGINT columns
    const yearSeries = yearSeriesRaw.map((r) => ({
      year:  Number(r.year),
      count: Number(r.count),
    }));

    // Derive YoY for endYear (last year in series)
    let yoyAbs: number | null = null;
    let yoyPct: number | null = null;
    let peakYear: number | null = null;

    if (yearSeries.length > 0) {
      const lastEntry = yearSeries[yearSeries.length - 1];
      const prevEntry = yearSeries.length > 1 ? yearSeries[yearSeries.length - 2] : null;
      if (prevEntry && prevEntry.count > 0) {
        yoyAbs = lastEntry.count - prevEntry.count;
        yoyPct = (yoyAbs / prevEntry.count) * 100;
      }

      // Peak year within range
      const peakEntry = yearSeries.reduce((best, cur) => cur.count > best.count ? cur : best, yearSeries[0]);
      peakYear = peakEntry.year; // Number, safe to serialize
    }

    // Note: yoy uses the filtered series (prev entry in range) — intentional

    // 6) Top terms
    const ttSql = `
      SELECT top_terms
      FROM ${termsSrc}
      WHERE cluster_id = ${clusterId}
      LIMIT 1`;
    const ttRow = await new Promise<Record<string, unknown>|null>((resolve, reject) =>
      conn.all(ttSql, (err: Error|null, rows?: Record<string, unknown>[]) =>
        err ? reject(err) : resolve(rows?.[0] ?? null)
      )
    ).catch(() => null);

    // 7) Sample patents within range
    //    Use a CTE to pre-filter cluster_assignments (limiting rows before the join)
    //    This avoids a full cross-scan of both 9M-row parquet files and is significantly faster.
    //    innerRangeFilter is used (not caRangeFilter) because inside the CTE there is no 'ca' alias.
    const sampleSql = `
      WITH ca_ids AS (
        SELECT patent_id, CAST(year AS INTEGER) AS year, title
        FROM ${assignSrc}
        WHERE clusterId = ${clusterId}
          ${innerRangeFilter}
        LIMIT 2000
      )
      SELECT
        i.patent_id,
        i.year,
        i.title,
        cpc.abstract,
        cpc.cpc_tokens
      FROM ca_ids i
      INNER JOIN ${cpcSrc} cpc ON i.patent_id = cpc.patent_id
      ORDER BY RANDOM()
      LIMIT 10`;
    const sampleRows = await new Promise<Array<Record<string, unknown>>>((resolve, reject) =>
      conn.all(sampleSql, (err: Error|null, rows?: Array<Record<string, unknown>>) =>
        err ? reject(err) : resolve(rows || [])
      )
    ).catch(() => [] as Array<Record<string, unknown>>);

    // 8) CPC tokens for range → aggregate subclass freq
    //    Same CTE pattern — pre-filter by cluster+range before joining the full CPC table.
    //    innerRangeFilter is used (not caRangeFilter) because inside the CTE there is no 'ca' alias.
    const cpcTokensSql = `
      WITH ca_ids AS (
        SELECT patent_id
        FROM ${assignSrc}
        WHERE clusterId = ${clusterId}
          ${innerRangeFilter}
        LIMIT 5000
      )
      SELECT cpc.cpc_tokens
      FROM ca_ids i
      INNER JOIN ${cpcSrc} cpc ON i.patent_id = cpc.patent_id`;
    const cpcTokenRows = await new Promise<Array<Record<string, unknown>>>((resolve, reject) =>
      conn.all(cpcTokensSql, (err: Error|null, rows?: Array<Record<string, unknown>>) =>
        err ? reject(err) : resolve(rows || [])
      )
    ).catch(() => [] as Array<Record<string, unknown>>);

    // 9) CPC tokens for ALL-TIME for this cluster → aggregate subclass freq for validation
    const cpcTokensAllSql = `
      WITH ca_ids AS (
        SELECT patent_id
        FROM ${assignSrc}
        WHERE clusterId = ${clusterId}
        LIMIT 50000
      )
      SELECT cpc.cpc_tokens
      FROM ca_ids i
      INNER JOIN ${cpcSrc} cpc ON i.patent_id = cpc.patent_id`;
    const cpcTokenAllRows = await new Promise<Array<Record<string, unknown>>>((resolve, reject) =>
      conn.all(cpcTokensAllSql, (err: Error|null, rows?: Array<Record<string, unknown>>) =>
        err ? reject(err) : resolve(rows || [])
      )
    ).catch(() => [] as Array<Record<string, unknown>>);

    try { conn.close(); } catch { /* ignore */ }
    try { db.close(); }  catch { /* ignore */ }

    const rangeCount    = Number(rangeCountRow?.rangeCount   ?? 0);
    const rangeTotalAll = Number(rangeTotalRow?.rangeTotalAll ?? 0);
    const sharePct      = rangeTotalAll > 0 ? (rangeCount / rangeTotalAll) * 100 : null;
    const allTimeCount  = Number(allTimeRow?.allTimeCount ?? 0);

    const topTerms = parseTopTerms(ttRow?.top_terms ?? ttRow?.topTerms ?? null);

    // Build top CPC codes with titles
    const rawCpcFreq = aggregateCpcSubclass(cpcTokenRows.map((r) => r.cpc_tokens));
    const rawCpcAllFreq = aggregateCpcSubclass(cpcTokenAllRows.map((r) => r.cpc_tokens), 99999);
    // Build a lookup of all-time counts for validation
    const allFreqMap = new Map<string, number>(rawCpcAllFreq.map(({ code, freq }) => [code, freq]));

    const topCpcCodes = rawCpcFreq.map(({ code, freq }) => ({
      code,
      title: cpcTitles[code] ?? null,
      label: cpcTitles[code] ? `${code} — ${cpcTitles[code]}` : code,
      freq,
      total: allFreqMap.get(code) ?? 0,
    }));

    // Debug validation: print range vs all-time counts and warn if inconsistent
    try {
      for (const item of topCpcCodes) {
        const ok = item.freq <= (item.total ?? 0);
        // Example: A61K | 118 | 127 | true
        // Use console.log for debug visibility in dev server
        // eslint-disable-next-line no-console
        console.log(`${item.code} | ${item.freq} | ${item.total} | ${ok}`);
        if (!ok) {
          // eslint-disable-next-line no-console
          console.warn(`Data inconsistency: range count exceeds total count for CPC subclass ${item.code} (range=${item.freq} total=${item.total})`);
        }
      }
    } catch (e) {
      // ignore logging errors
    }

    // All Number() casts below are intentional: DuckDB returns BIGINT parquet columns
    // as JS BigInt, which would cause NextResponse.json() to throw if not normalised.
    return NextResponse.json({
      success: true,
      data: {
        clusterId,
        clusterName: String(nameRow?.clusterName ?? `Cluster ${clusterId}`),
        kpi: {
          rangeCount,
          rangeTotalAll,
          sharePct,
          yoy: yoyAbs !== null ? Number(yoyAbs) : null,
          yoyPct: yoyPct !== null ? Number(yoyPct) : null,
          peakYear: peakYear !== null ? Number(peakYear) : null,
          allTimeCount,
          startYear: startYear ?? (yearSeries[0]?.year ?? null),
          endYear: endYear ?? (yearSeries[yearSeries.length - 1]?.year ?? null),
        },
        topTerms,
        topCpcCodes,
        samplePatents: sampleRows.map((r) => ({
          patent_id: String(r.patent_id ?? ''),
          year: Number(r.year),
          title: String(r.title ?? ''),
          abstract: String(r.abstract ?? ''),
          cpc_tokens: String(r.cpc_tokens ?? ''),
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
