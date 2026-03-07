/**
 * @file app/api/phase1/year-totals/route.ts
 * @description GET /api/phase1/year-totals
 *
 * Returns the total patent count across ALL clusters for every year.
 * Used by the ChartPair client to enrich the growth-series tooltip with:
 *   - total patents that year (all clusters)
 *   - selected-cluster share = cluster_count / total_all
 *
 * Falls back to computing the totals from phase1_summary.json when DuckDB
 * is unavailable (e.g. build-time rendering, missing native module).
 *
 * @module api/phase1/year-totals
 *
 * @outputs ApiResponse<{ year: number; total_all: number }[]>
 *
 * Leakage prevention: this route returns structural counts only —
 * no growth labels, citation features, or Phase 2 outcomes.
 */

import { NextResponse } from 'next/server';
import path from 'path';
import { access, readFile } from 'fs/promises';

const PHASE1_DIR = path.join(process.cwd(), 'data', 'outputs', 'phase1');
const GROWTH_PARQUET = path.join(PHASE1_DIR, 'growth_series.parquet');
const SUMMARY_PATH = path.join(PHASE1_DIR, 'phase1_summary.json');

async function fileExists(p: string): Promise<boolean> {
  try { await access(p); return true; } catch { return false; }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function tryRequireDuckDB(): any | null {
  try { return require('duckdb'); } catch { return null; }
}

export async function GET() {
  const duckdb = tryRequireDuckDB();

  if (duckdb && await fileExists(GROWTH_PARQUET)) {
    const db = new duckdb.Database(':memory:');
    const conn = db.connect();
    const growthSrc = `read_parquet('${GROWTH_PARQUET.replace(/\\/g, '/')}')`;

    try {
      const sql = `
        SELECT year, SUM(count) AS total_all
        FROM ${growthSrc}
        GROUP BY year
        ORDER BY year
      `;
      const rows: Array<{ year: number; total_all: number }> = await new Promise((resolve, reject) =>
        conn.all(sql, (err: Error | null, res?: any[]) =>
          err ? reject(err) : resolve(res || [])
        )
      );

      try { conn.close(); } catch { /* ignore */ }
      try { db.close(); }  catch { /* ignore */ }

      return NextResponse.json({
        success: true,
        data: rows.map((r) => ({ year: Number(r.year), total_all: Number(r.total_all) })),
      });
    } catch (err: unknown) {
      try { conn.close(); } catch { /* ignore */ }
      try { db.close(); }  catch { /* ignore */ }
      // fall through to JSON fallback
    }
  }

  // ── JSON fallback ──────────────────────────────────────────────────────────
  // Aggregate year totals from the precomputed phase1_summary.json by summing
  // each cluster's growthSeries entries.
  try {
    const raw = await readFile(SUMMARY_PATH, 'utf-8');
    const json = JSON.parse(raw) as { clusters?: Array<{ growthSeries?: Array<{ year: number; count: number }> }> };
    const yearMap = new Map<number, number>();
    for (const cluster of json?.clusters ?? []) {
      for (const point of cluster.growthSeries ?? []) {
        yearMap.set(point.year, (yearMap.get(point.year) ?? 0) + (Number(point.count) || 0));
      }
    }
    const data = Array.from(yearMap.entries())
      .sort(([a], [b]) => a - b)
      .map(([year, total_all]) => ({ year, total_all }));
    return NextResponse.json({ success: true, data });
  } catch {
    return NextResponse.json(
      { success: false, error: { code: 'UNAVAILABLE', message: 'Could not compute year totals' } },
      { status: 500 }
    );
  }
}
