/**
 * @file metrics/route.ts
 * @description GET /api/metrics — pipeline phase metrics.
 *
 * Reports readiness and basic statistics for each pipeline phase.
 * Reads pre-computed JSON summary files from data/outputs/.
 * No database or authentication required.
 *
 * @outputs
 * { success, data: { timestamp, phases: { phase1, phase2, phase3 } } }
 */

import { NextResponse } from 'next/server';
import { readOutputJson, outputExists } from '@/lib/db';
import { logger } from '@/lib/logger';
import { resolveActivePhase2Run } from '@/lib/phase2-run';
import { resolveActivePhase3Run } from '@/lib/phase3-run';

export const dynamic = 'force-dynamic';

interface Phase1Summary {
  totalClusters: number;
  totalPatents: number;
  yearRange: { start: number; end: number };
}

/**
 * GET /api/metrics
 *
 * Returns phase readiness and Phase 1 statistics derived from pre-computed
 * summary files. Phase 2 and Phase 3 are work-in-progress.
 */
export async function GET(): Promise<NextResponse> {
  try {
    const phase1Ready = outputExists('phase1/phase1_summary.json');
    let phase2Ready = false;
    try {
      resolveActivePhase2Run();
      phase2Ready = true;
    } catch {
      phase2Ready = false;
    }
    let phase3Ready = false;
    try {
      resolveActivePhase3Run();
      phase3Ready = true;
    } catch {
      phase3Ready = false;
    }

    const phase1Summary = phase1Ready
      ? readOutputJson<Phase1Summary>('phase1/phase1_summary.json')
      : null;

    logger.info('metrics_retrieved', {
      phase1Ready,
      phase2Ready,
      phase3Ready,
    });

    return NextResponse.json({
      success: true,
      data: {
        timestamp: new Date().toISOString(),
        phases: {
          phase1: {
            status: phase1Ready ? 'ready' : 'not_ready',
            totalClusters: phase1Summary?.totalClusters ?? null,
            totalPatents: phase1Summary?.totalPatents ?? null,
            yearRange: phase1Summary?.yearRange ?? null,
          },
          phase2: {
            status: phase2Ready ? 'ready' : 'not_ready',
          },
          phase3: {
            status: phase3Ready ? 'ready' : 'not_ready',
          },
        },
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    logger.warn('metrics_retrieval_failed', { error: message });
    return NextResponse.json(
      {
        success: false,
        error: { code: 'METRICS_ERROR', message },
      },
      { status: 500 }
    );
  }
}
