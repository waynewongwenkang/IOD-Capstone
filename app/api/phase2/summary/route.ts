/**
 * @file app/api/phase2/summary/route.ts
 * @description GET /api/phase2/summary
 *
 * Returns the Phase 2 summary combining features, model coefficients,
 * model performance, and hypothesis tests.
 *
 * Data-reading strategy:
 *   Default — delegates to lib/phase2-service which tries live files then JSON.
 *   Returns PHASE2_NOT_READY (503) when no data is available yet.
 *
 * @inputs  Delegated to lib/phase2-service
 * @outputs ApiResponse<Phase2Summary>
 */

import { NextResponse } from 'next/server';

import { getPhase2Summary } from '@/lib/phase2-service';
import type { ApiResponse, Phase2Summary } from '@/types';

export const dynamic = 'force-dynamic';

export async function GET(): Promise<NextResponse<ApiResponse<Phase2Summary>>> {
  const result = await getPhase2Summary();

  if (!result.success) {
    const status =
      result.error.code === 'TAXONOMY_MISMATCH'
        ? 409
        : result.error.code === 'PHASE2_NOT_READY' || result.error.code === 'PHASE2_RUN_UNAVAILABLE'
          ? 503
          : 500;
    return NextResponse.json(result, { status });
  }

  return NextResponse.json(result, { status: 200 });
}
