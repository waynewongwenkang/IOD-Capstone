/**
 * @file phase1-service.ts
 * @description Phase 1 summary service.
 *
 * Data-reading strategy (in priority order):
 *   1. DuckDB (primary) — opens data/outputs/phase1/phase1.duckdb when the file
 *      exists and the duckdb Node module is available.  Views are registered by
 *      tools/init_phase1_duckdb.py.  Falls back to ad-hoc read_parquet() if the
 *      .duckdb file is absent but the raw Parquet files are present.
 *   2. JSON fallback — reads data/outputs/phase1/phase1_summary.json when DuckDB
 *      is unavailable (module missing) or the live query fails.
 *
 * @module lib/phase1-service
 *
 * @inputs  data/outputs/phase1/phase1.duckdb                      (mode 1 – preferred)
 *          data/outputs/phase1/growth_series.parquet               (mode 1 – parquet fallback)
 *          data/outputs/phase1/cluster_assignments.parquet         (mode 1 – parquet fallback)
 *          data/outputs/phase1/top_terms_by_cluster_tfidf.parquet  (mode 1 – top terms)
 *          data/outputs/phase1/phase1_summary.json                 (mode 2 – json fallback)
 * @outputs ApiResponse<Phase1Summary>
 *
 * @assumptions
 * - Run tools/init_phase1_duckdb.py to create/update phase1.duckdb.
 * - Run tools/export_phase1_summary.py to regenerate the JSON fallback.
 *
 * Leakage prevention: no outcome labels, growth classifications, or
 * derived features are included. Phase 1 returns structural outputs only
 * (cluster assignments and growth series counts).
 */

import { readFile, access } from 'fs/promises';
import { existsSync, readFileSync } from 'fs';
import path from 'path';

import { logger } from '@/lib/logger';
import type { ApiResponse, Phase1Summary, ClusterSummary, TechTimeSeriesPoint } from '@/types';

const PHASE1_DIR = path.join(process.cwd(), 'data', 'outputs', 'phase1');
const SUMMARY_PATH = path.join(PHASE1_DIR, 'phase1_summary.json');
const PHASE1_DB_PATH = path.join(PHASE1_DIR, 'phase1.duckdb');
const GROWTH_PARQUET = path.join(PHASE1_DIR, 'growth_series.parquet');
const ASSIGNMENTS_PARQUET = path.join(PHASE1_DIR, 'cluster_assignments.parquet');
const TOP_TERMS_PARQUET = path.join(PHASE1_DIR, 'top_terms_by_cluster_tfidf.parquet');

/**
 * Parses a top_terms value from the Parquet file into a clean list of term strings.
 *
 * The column stores Python list literals such as
 * ``['signal (1895.21)', 'amplifier (1800.76)', ...]``.
 * This helper strips the trailing `` (score)`` suffix from each entry.
 *
 * Leakage prevention: terms are descriptive cluster vocabulary only — no
 * outcome labels, growth classifications, or Phase 2 features.
 *
 * @param raw - Raw string value from the top_terms column
 * @returns Array of clean term strings (empty array on parse failure)
 */
export function parseTopTerms(raw: string): string[] {
  if (!raw) return [];
  try {
    // The column stores Python list literals: ['signal (1895.21)', ...]
    // Strip outer brackets and split by ','
    const inner = raw.trim().replace(/^\[|\]$/g, '');
    // Split on ', ' patterns but handle terms with commas in them safely via regex
    const items = inner.match(/'[^']*'|"[^"]*"/g) ?? [];
    return items
      .map((s) =>
        s
          .replace(/^['"]/,'').replace(/['"]$/,'')
          .replace(/\s*\(\d+\.?\d*\)\s*$/, '')
          .trim()
      )
      .filter(Boolean);
  } catch {
    return [];
  }
}

async function fileExists(p: string): Promise<boolean> {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function tryRequireDuckDB(): any | null {
  try {
    // Prefer CommonJS require — the duckdb package exports CommonJS only
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require('duckdb');
  } catch {
    return null;
  }
}

/**
 * Queries Phase 1 data live from DuckDB.
 *
 * Uses data/outputs/phase1/phase1.duckdb (with pre-registered views) when
 * available; falls back to ad-hoc read_parquet() on the raw Parquet files.
 *
 * Leakage prevention: only structural outputs (cluster assignments + growth
 * series counts) are queried — no outcome labels or derived features.
 */
async function queryPhase1DuckDB(): Promise<Phase1Summary> {
  const duckdb = tryRequireDuckDB();
  if (!duckdb) throw new Error('duckdb-not-installed');

  const useDbFile = await fileExists(PHASE1_DB_PATH);
  const db = useDbFile
    ? new duckdb.Database(PHASE1_DB_PATH, { access_mode: 'READ_ONLY' })
    : new duckdb.Database();
  const conn = db.connect();

  const posixGrowth = GROWTH_PARQUET.replace(/\\/g, '/');
  const posixAssign = ASSIGNMENTS_PARQUET.replace(/\\/g, '/');
  const posixTopTerms = TOP_TERMS_PARQUET.replace(/\\/g, '/');
  const growthSrc = useDbFile ? 'growth_series' : `read_parquet('${posixGrowth}')`;
  const assignmentsSrc = useDbFile ? 'cluster_assignments' : `read_parquet('${posixAssign}')`;
  const topTermsSrc = useDbFile ? 'top_terms_by_cluster_tfidf' : `read_parquet('${posixTopTerms}')`;

  // 1) Top-level totals
  const totalsSql = `
    SELECT
      COUNT(DISTINCT clusterId) AS totalClusters,
      SUM(count)               AS totalPatents,
      MIN(year)                AS yearMin,
      MAX(year)                AS yearMax
    FROM ${growthSrc}`;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const totals = await new Promise<any>((resolve, reject) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    conn.all(totalsSql, (err: Error | null, rows?: any[]) =>
      err ? reject(err) : resolve(rows && rows[0])
    );
  });

  // 2) Cluster names — one per cluster, deduplicated via GROUP BY
  const namesSql = `
    SELECT clusterId, ANY_VALUE(clusterName) AS clusterName
    FROM ${assignmentsSrc}
    GROUP BY clusterId`;
  const namesRows: Array<{ clusterId: number; clusterName: string }> = await new Promise(
    (resolve, reject) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      conn.all(namesSql, (err: Error | null, rows?: any[]) =>
        err ? reject(err) : resolve(rows || [])
      );
    }
  );

  const nameMap = new Map<number, string>();
  for (const r of namesRows) {
    nameMap.set(Number(r.clusterId), r.clusterName ?? `Cluster ${r.clusterId}`);
  }

  // 3) Full growth series ordered by clusterId, year
  const gsSql = `SELECT clusterId, year, count FROM ${growthSrc} ORDER BY clusterId, year`;
  const gsRows: Array<{ clusterId: number; year: number; count: number }> = await new Promise(
    (resolve, reject) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      conn.all(gsSql, (err: Error | null, rows?: any[]) =>
        err ? reject(err) : resolve(rows || [])
      );
    }
  );

  // 4) Top terms per cluster — 'top_terms' column is a Python list literal stored as VARCHAR
  const topTermsSql = `SELECT cluster_id, top_terms FROM ${topTermsSrc}`;
  const topTermsRows: Array<{ cluster_id: number; top_terms: string }> = await new Promise<
    Array<{ cluster_id: number; top_terms: string }>
  >(
    (resolve, reject) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      conn.all(topTermsSql, (err: Error | null, rows?: any[]) =>
        err ? reject(err) : resolve(rows || [])
      );
    }
  ).catch(() => [] as Array<{ cluster_id: number; top_terms: string }>);

  const topTermsMap = new Map<number, string[]>();
  for (const row of topTermsRows) {
    topTermsMap.set(Number(row.cluster_id), parseTopTerms(String(row.top_terms ?? '')));
  }

  // Graceful cleanup
  try { conn.close(); } catch { /* ignore */ }
  try { db.close(); }  catch { /* ignore */ }

  // Assemble ClusterSummary objects keyed by clusterId
  const clustersMap = new Map<number, ClusterSummary & { growthSeries: TechTimeSeriesPoint[] }>();
  for (const row of gsRows) {
    const cid = Number(row.clusterId);
    if (!clustersMap.has(cid)) {
      clustersMap.set(cid, {
        clusterId: cid,
        clusterName: nameMap.get(cid) ?? `Cluster ${cid}`,
        totalPatents: 0,
        startYear: Number(row.year),
        endYear: Number(row.year),
        growthSeries: [],
        topTerms: [],
      });
    }
    const entry = clustersMap.get(cid)!;
    const y = Number(row.year);
    const c = Number(row.count);
    entry.growthSeries.push({ clusterId: cid, year: y, count: c });
    entry.totalPatents += c;
    if (y < entry.startYear) entry.startYear = y;
    if (y > entry.endYear) entry.endYear = y;
  }

  const clusters = Array.from(clustersMap.values())
    .map((c) => ({
      clusterId: c.clusterId,
      clusterName: c.clusterName,
      totalPatents: c.totalPatents,
      startYear: c.startYear,
      endYear: c.endYear,
      growthSeries: c.growthSeries,
      topTerms: topTermsMap.get(c.clusterId) ?? [],
    }))
    .sort((a, b) => b.totalPatents - a.totalPatents);

  return {
    totalClusters: Number(totals?.totalClusters ?? clusters.length),
    totalPatents: Number(
      totals?.totalPatents ?? clusters.reduce((s, c) => s + c.totalPatents, 0)
    ),
    yearRange: {
      start: Number(totals?.yearMin ?? 0),
      end: Number(totals?.yearMax ?? 0),
    },
    clusters,
  };
}

/**
 * Returns the Phase 1 clustering summary.
 *
 * @description
 * Tries DuckDB (phase1.duckdb → ad-hoc Parquet) first for live, accurate
 * data.  Falls back to the pre-generated phase1_summary.json when DuckDB is
 * unavailable or the live query fails.
 *
 * Designed for use in Next.js Server Components and API route handlers.
 * Returns a structured ApiResponse — callers should check `success` before
 * accessing `data`.
 *
 * @returns {Promise<ApiResponse<Phase1Summary>>}
 */
/**
 * Enrich a Phase1Summary loaded from phase1_summary.json with authoritative
 * taxonomyTrack and analyticalRunId verified against local manifests/labels.
 * Never invents provenance: returns 'unknown' if no manifest/label match is found.
 */
export function enrichPhase1SummaryProvenance(data: Phase1Summary): Phase1Summary {
  if (data.taxonomyTrack && data.analyticalRunId) return data;

  const cluster68 = data.clusters?.find((c) => c.clusterId === 68);
  const cluster0 = data.clusters?.find((c) => c.clusterId === 0);

  for (const track of ['mpnet', 'tfidf'] as const) {
    const manifestPath = path.join(PHASE1_DIR, track, `phase1_${track}_manifest.json`);
    const labelsPath = path.join(PHASE1_DIR, track, `${track}_gemini_labels.csv`);
    if (!existsSync(manifestPath) || !existsSync(labelsPath)) continue;

    try {
      const labelsText = readFileSync(labelsPath, 'utf8');
      const has68 = cluster68 && labelsText.includes(`68,${cluster68.clusterName}`);
      const has0 = cluster0 && labelsText.includes(`0,${cluster0.clusterName}`);
      if (has68 || has0) {
        const manifest = JSON.parse(readFileSync(manifestPath, 'utf8'));
        const ts = String(manifest?.timestamp ?? '').trim();
        return {
          ...data,
          taxonomyTrack: track,
          analyticalRunId: ts ? `v2-${track}-${ts}` : `v2-${track}`,
        };
      }
    } catch {
      // ignore read errors
    }
  }

  return {
    ...data,
    taxonomyTrack: data.taxonomyTrack ?? 'unknown',
    analyticalRunId: data.analyticalRunId ?? 'unknown',
  };
}

export async function getPhase1Summary(): Promise<ApiResponse<Phase1Summary>> {
  // ── Primary: DuckDB live query ───────────────────────────────────────────
  try {
    const data = await queryPhase1DuckDB();

    logger.info('phase1_summary_retrieved', {
      totalClusters: data.totalClusters,
      totalPatents: data.totalPatents,
      yearRange: `${data.yearRange.start}-${data.yearRange.end}`,
      source: 'duckdb',
    });

    return { success: true, data };
  } catch (duckdbErr) {
    const isDuckdbMissing = (duckdbErr as Error).message === 'duckdb-not-installed';
    if (isDuckdbMissing) {
      logger.warn('phase1_duckdb_not_installed', {
        hint: "Install the 'duckdb' npm package or fall back to JSON.",
      });
    } else {
      logger.warn('phase1_duckdb_query_failed', {
        error: (duckdbErr as Error).message,
        hint: 'Falling back to phase1_summary.json',
      });
    }
  }

  // ── Fallback: pre-generated JSON ─────────────────────────────────────────
  try {
    const raw = await readFile(SUMMARY_PATH, 'utf-8');
    const data = enrichPhase1SummaryProvenance(JSON.parse(raw) as Phase1Summary);

    logger.info('phase1_summary_retrieved', {
      totalClusters: data.totalClusters,
      totalPatents: data.totalPatents,
      yearRange: `${data.yearRange.start}-${data.yearRange.end}`,
      source: 'json_fallback',
    });

    return { success: true, data };
  } catch (jsonErr) {
    const isNotFound = (jsonErr as NodeJS.ErrnoException).code === 'ENOENT';

    if (isNotFound) {
      logger.warn('phase1_summary_not_found', {
        path: SUMMARY_PATH,
        hint: 'Run tools/init_phase1_duckdb.py or tools/export_phase1_summary.py.',
      });
      return {
        success: false,
        error: {
          code: 'PHASE1_NOT_READY',
          message:
            'Phase 1 data not available. Run tools/init_phase1_duckdb.py or tools/export_phase1_summary.py.',
        },
      };
    }

    const message = jsonErr instanceof Error ? jsonErr.message : 'Unknown error';
    logger.error('phase1_summary_read_error', { error: message });
    return {
      success: false,
      error: { code: 'PHASE1_READ_ERROR', message },
    };
  }
}
