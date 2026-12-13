/**
 * @file app/api/phase3/summary/route.ts
 * @description GET /api/phase3/summary
 *
 * Returns the Phase 3 summary: scored leaderboard (top-50) with relative
 * growth likelihood scores derived from Phase 2 model inference.
 *
 * Data-reading strategy:
 *   Default — delegates to lib/phase3-service which tries live CSV/Parquet
 *   files via DuckDB, then falls back to phase3_summary.json.
 *   Returns PHASE3_NOT_READY (503) when no data is available.
 *
 * Phase boundary:
 *   Scoring uses only early-stage features (Years 0–2). No Phase 1 or
 *   Phase 2 training labels are exposed through this route.
 *
 * @inputs  Delegated to lib/phase3-service
 * @outputs ApiResponse<Phase3Summary>
 */

import { NextResponse } from 'next/server';

import { getPhase3Summary } from '@/lib/phase3-service';
import type { ApiResponse, Phase3Summary } from '@/types';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse<ApiResponse<Phase3Summary>>> {
  const result = await getPhase3Summary();

  if (!result.success) {
    const status =
      result.error.code === 'TAXONOMY_MISMATCH'
        ? 409
        : result.error.code === 'PHASE3_NOT_READY' || result.error.code === 'PHASE3_RUN_UNAVAILABLE'
          ? 503
          : 500;
    return NextResponse.json(result, { status });
  }

  return NextResponse.json(result, { status: 200 });
}
