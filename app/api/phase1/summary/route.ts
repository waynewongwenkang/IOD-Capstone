/**
 * @file app/api/phase1/summary/route.ts
 * @description GET /api/phase1/summary
 *
 * Data-reading strategy (in priority order):
 *   1. Default — reads precomputed data/outputs/phase1/phase1_summary.json (fast, zero-dep)
 *   2. Live DB  — opens data/outputs/phase1/phase1.duckdb when ?live=1 or JSON is absent
 *                 (requires duckdb Node module; views created by tools/init_phase1_duckdb.py)
 *   3. Live raw — queries individual Parquet files via read_parquet() as a fallback to 2
 *
 * @inputs  data/outputs/phase1/phase1_summary.json  (mode 1)
 *          data/outputs/phase1/phase1.duckdb         (mode 2 — preferred DuckDB source)
 *          data/outputs/phase1/growth_series.parquet  (mode 3 fallback)
 *          data/outputs/phase1/cluster_assignments.parquet  (mode 3 fallback)
 * @outputs ApiResponse<Phase1Summary>
 *
 * @assumptions
 * - Run tools/export_phase1_summary.py to regenerate phase1_summary.json.
 * - Run tools/init_phase1_duckdb.py to create/update phase1.duckdb.
 */

import { readFile, access } from 'fs/promises';
import { NextResponse } from 'next/server';
import path from 'path';

import type { ApiResponse, Phase1Summary, ClusterSummary, TechTimeSeriesPoint } from '@/types';

const PHASE1_DIR = path.join(process.cwd(), 'data', 'outputs', 'phase1');
const SUMMARY_PATH = path.join(PHASE1_DIR, 'phase1_summary.json');
const PHASE1_DB_PATH = path.join(PHASE1_DIR, 'phase1.duckdb');
const GROWTH_PARQUET = path.join(PHASE1_DIR, 'growth_series.parquet');
const ASSIGNMENTS_PARQUET = path.join(PHASE1_DIR, 'cluster_assignments.parquet');

async function fileExists(p: string): Promise<boolean> {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

function tryRequireDuckDB(): any | null {
  try {
    // prefer CommonJS require because duckdb package exports CommonJS
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require('duckdb');
  } catch (err) {
    return null;
  }
}

async function queryPhase1Live(): Promise<Phase1Summary> {
  const duckdb = tryRequireDuckDB();
  if (!duckdb) throw new Error('duckdb-not-installed');

  // Prefer persistent .duckdb (views registered by init_phase1_duckdb.py)
  // so DuckDB can use its own metadata cache. Fall back to read_parquet().
  const useDbFile = await fileExists(PHASE1_DB_PATH);
  const db = useDbFile
    ? new duckdb.Database(PHASE1_DB_PATH, { access_mode: 'READ_ONLY' })
    : new duckdb.Database();
  const conn = db.connect();

  // Source expressions depend on whether we have a persistent DB with views
  const growthSrc = useDbFile
    ? 'growth_series'
    : `read_parquet('${GROWTH_PARQUET.replace(/\\/g, '/')}')`;
  const assignmentsSrc = useDbFile
    ? 'cluster_assignments'
    : `read_parquet('${ASSIGNMENTS_PARQUET.replace(/\\/g, '/')}')`;

  // 1) Top-level totals
  const totalsSql = `SELECT COUNT(DISTINCT clusterId) AS totalClusters, SUM(count) AS totalPatents, MIN(year) AS yearMin, MAX(year) AS yearMax FROM ${growthSrc}`;

  const totals = await new Promise<any>((resolve, reject) => {
    conn.all(totalsSql, (err: Error | null, rows?: any[]) => (err ? reject(err) : resolve(rows && rows[0])));
  });

  // 2) Cluster names (one per cluster) — dedupe via GROUP BY
  const namesSql = `SELECT clusterId, ANY_VALUE(clusterName) as clusterName FROM ${assignmentsSrc} GROUP BY clusterId`;
  const namesRows: Array<{ clusterId: number; clusterName: string }> = await new Promise((resolve, reject) => {
    conn.all(namesSql, (err: Error | null, rows?: any[]) => (err ? reject(err) : resolve(rows || [])));
  });

  const nameMap = new Map<number, string>();
  for (const r of namesRows) nameMap.set(Number(r.clusterId), r.clusterName ?? `Cluster ${r.clusterId}`);

  // 3) Read growth series ordered by clusterId, year
  const gsSql = `SELECT clusterId, year, count FROM ${growthSrc} ORDER BY clusterId, year`;
  const gsRows: Array<{ clusterId: number; year: number; count: number }> = await new Promise((resolve, reject) => {
    conn.all(gsSql, (err: Error | null, rows?: any[]) => (err ? reject(err) : resolve(rows || [])));
  });

  // Assemble clusters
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

  // Close connection
  try { conn.close(); } catch (e) { /* ignore */ }
  try { db.close(); }  catch (e) { /* ignore */ }

  // Convert to array and sort by totalPatents desc
  const clusters = Array.from(clustersMap.values())
    .map((c) => ({
      clusterId: c.clusterId,
      clusterName: c.clusterName,
      totalPatents: c.totalPatents,
      startYear: c.startYear,
      endYear: c.endYear,
      growthSeries: c.growthSeries,
      topTerms: c.topTerms ?? [],
    }))
    .sort((a, b) => b.totalPatents - a.totalPatents);

  const summary: Phase1Summary = {
    totalClusters: Number(totals?.totalClusters ?? clusters.length),
    totalPatents: Number(totals?.totalPatents ?? clusters.reduce((s, c) => s + c.totalPatents, 0)),
    yearRange: { start: Number(totals?.yearMin ?? 0), end: Number(totals?.yearMax ?? 0) },
    clusters,
  };

  return summary;
}

export async function GET(request: Request): Promise<NextResponse<ApiResponse<Phase1Summary>>> {
  const { searchParams } = new URL(request.url);
  const live = searchParams.get('live') === '1' || searchParams.get('live') === 'true';

  // If not live, prefer precomputed JSON for performance
  if (!live) {
    try {
      const raw = await readFile(SUMMARY_PATH, 'utf-8');
      const data = JSON.parse(raw) as Phase1Summary;
      return NextResponse.json({ success: true, data }, { status: 200 });
    } catch (error) {
      // fall through to live mode if JSON missing
    }
  }

  // Live mode: read Parquet with DuckDB
  try {
    const data = await queryPhase1Live();
    return NextResponse.json({ success: true, data }, { status: 200 });
  } catch (err) {
    if ((err as Error).message === 'duckdb-not-installed') {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: 'DUCKDB_NOT_INSTALLED',
            message:
              "DuckDB Node module not found. Install 'duckdb' dependency or generate phase1_summary.json with tools/export_phase1_summary.py.",
          },
        },
        { status: 500 }
      );
    }

    console.error('[phase1/summary] Live DuckDB query failed:', err);
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'PHASE1_LIVE_QUERY_FAILED',
          message: 'Failed to query Phase 1 Parquet files live via DuckDB.',
          details: String(err),
        },
      },
      { status: 500 }
    );
  }
}
