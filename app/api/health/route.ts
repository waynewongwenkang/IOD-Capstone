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

/**
 * GET /api/health
 *
 * Returns system health and phase readiness based on the presence of
 * pre-computed JSON summary files in data/outputs/.
 */
export async function GET(): Promise<NextResponse> {
  const phase1Ready = outputExists('phase1/phase1_summary.json');
  const phase2Ready = outputExists('phase2/phase2_summary.json');
  const phase3Ready = outputExists('phase3/phase3_summary.json');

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
