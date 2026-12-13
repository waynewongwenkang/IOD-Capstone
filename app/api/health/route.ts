/**
 * @file health/route.ts
 * @description GET /api/health — pipeline readiness health check.
 *
 * Reports the presence of pre-computed phase output files.
 * No database connection is required.
 *
 * @outputs
 * { status, timestamp, version, pipeline: { phase1, phase2, phase3 } }
 */

import { NextResponse } from 'next/server';
import { outputExists } from '@/lib/db';
import { resolveActivePhase2Run } from '@/lib/phase2-run';
import { resolveActivePhase3Run } from '@/lib/phase3-run';

export const dynamic = 'force-dynamic';

/**
 * GET /api/health
 *
 * Returns system health and phase readiness based on the presence of
 * pre-computed JSON summary files in data/outputs/.
 */
export async function GET(): Promise<NextResponse> {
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

  const allReady = phase1Ready && phase2Ready && phase3Ready;

  return NextResponse.json(
    {
      status: allReady ? 'healthy' : 'degraded',
      timestamp: new Date().toISOString(),
      version: '3.0.0',
      pipeline: {
        phase1: phase1Ready ? 'ready' : 'not_ready',
        phase2: phase2Ready ? 'ready' : 'not_ready',
        phase3: phase3Ready ? 'ready' : 'not_ready',
      },
    },
    { status: allReady ? 200 : 206 }
  );
}
