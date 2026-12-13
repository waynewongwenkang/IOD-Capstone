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

import { readFile } from 'fs/promises';
import { NextResponse } from 'next/server';
import path from 'path';

import type { ApiResponse, Phase1Summary, ClusterSummary, TechTimeSeriesPoint } from '@/types';
import { getProjectDuckDBProvenance, queryProjectDuckDB } from '@/lib/project-duckdb';
import { enrichPhase1SummaryProvenance } from '@/lib/phase1-service';

const PHASE1_DIR = path.join(process.cwd(), 'data', 'outputs', 'phase1');
const SUMMARY_PATH = path.join(PHASE1_DIR, 'phase1_summary.json');

function stripScore(s: string): string {
  return s.replace(/\s*\(\d+(?:\.\d+)?\)\s*$/, '').trim();
}

function parseTopTerms(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return (raw as unknown[]).map((s) => stripScore(String(s))).filter(Boolean);
  const str = String(raw).trim();
  if (!str) return [];
  if (str.includes('|') && !str.startsWith('[')) {
    return str.split('|').map((s) => stripScore(s)).filter(Boolean);
  }
  try {
    const inner = str.replace(/^\[|\]$/g, '');
    const items = inner.match(/'[^']*'|"[^"]*"/g) ?? [];
    return items.map((s) => stripScore(s.replace(/^['"]/, '').replace(/['"]$/, ''))).filter(Boolean);
  } catch {
    return [];
  }
}

async function queryPhase1Live(): Promise<Phase1Summary> {
  const [prov, totalsRows, namesRows, ttRows, gsRows] = await Promise.all([
    getProjectDuckDBProvenance(),
    queryProjectDuckDB<{ totalClusters: number | bigint; totalPatents: number | bigint; yearMin: number | bigint; yearMax: number | bigint }>(
      `SELECT COUNT(DISTINCT clusterId) AS totalClusters, SUM(count) AS totalPatents, MIN(year) AS yearMin, MAX(year) AS yearMax FROM phase1_growth_series`
    ),
    queryProjectDuckDB<{ clusterId: number | bigint; clusterName: string }>(
      `SELECT clusterId, ANY_VALUE(clusterName) AS clusterName FROM phase1_cluster_assignments GROUP BY clusterId`
    ),
    queryProjectDuckDB<{ clusterId: number | bigint; top_terms: string }>(
      `SELECT clusterId, top_terms FROM phase1_top_terms`
    ),
    queryProjectDuckDB<{ clusterId: number | bigint; year: number | bigint; count: number | bigint }>(
      `SELECT clusterId, year, count FROM phase1_growth_series ORDER BY clusterId, year`
    ),
  ]);

  const totals = totalsRows[0];
  const nameMap = new Map<number, string>();
  for (const r of namesRows) nameMap.set(Number(r.clusterId), r.clusterName ?? `Cluster ${r.clusterId}`);

  const termsMap = new Map<number, string[]>();
  for (const r of ttRows) termsMap.set(Number(r.clusterId), parseTopTerms(r.top_terms));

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
        topTerms: termsMap.get(cid) ?? [],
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
      topTerms: c.topTerms ?? [],
    }))
    .sort((a, b) => b.totalPatents - a.totalPatents);

  return {
    totalClusters: Number(totals?.totalClusters ?? clusters.length),
    totalPatents: Number(totals?.totalPatents ?? clusters.reduce((s, c) => s + c.totalPatents, 0)),
    yearRange: { start: Number(totals?.yearMin ?? 0), end: Number(totals?.yearMax ?? 0) },
    clusters,
    taxonomyTrack: prov.taxonomyTrack,
    analyticalRunId: prov.analyticalRunId,
  };
}

export async function GET(request: Request): Promise<NextResponse<ApiResponse<Phase1Summary>>> {
  const { searchParams } = new URL(request.url);
  const live = searchParams.get('live') === '1' || searchParams.get('live') === 'true';

  // If not live, prefer precomputed JSON for performance
  if (!live) {
    try {
      const raw = await readFile(SUMMARY_PATH, 'utf-8');
      const data = enrichPhase1SummaryProvenance(JSON.parse(raw) as Phase1Summary);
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
