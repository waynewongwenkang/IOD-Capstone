/**
 * @file app/api/phase2/findings/route.ts
 * @description GET /api/phase2/findings
 *
 * Returns grouped Phase 2 findings evidence for the Findings page.
 * Reads the raw coefficients, standardized coefficients, and support-layer
 * performance exports through DuckDB (or CSV fallback when DuckDB is unavailable).
 *
 * @outputs ApiResponse<FindingsData>
 */

import { NextResponse } from 'next/server';

import { getFindingsData } from '@/lib/phase2-findings-service';
import type { FindingsData } from '@/lib/phase2-findings-service';
import type { ApiResponse } from '@/types';

export async function GET(): Promise<NextResponse<ApiResponse<FindingsData>>> {
  try {
    const data = await getFindingsData();
    return NextResponse.json({ success: true, data }, { status: 200 });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Unknown error';
    return NextResponse.json(
      { success: false, error: { code: 'FINDINGS_LOAD_FAILED', message } },
      { status: 500 },
    );
  }
}
