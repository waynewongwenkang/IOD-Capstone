/**
 * @file phase1-service.ts
 * @description Phase 1 summary service.
 *
 * Reads the pre-generated phase1_summary.json produced by
 * tools/export_phase1_summary.py from the Phase 1 Parquet outputs.
 * No Parquet parsing is performed at request time.
 *
 * @module lib/phase1-service
 *
 * @inputs  data/outputs/phase1/phase1_summary.json
 * @outputs ApiResponse<Phase1Summary>
 *
 * @assumptions
 * - phase1_summary.json exists and matches the Phase1Summary shape.
 * - Run tools/export_phase1_summary.py whenever Phase 1 Parquet files change.
 *
 * Leakage prevention: no outcome labels, growth classifications, or
 * derived features are included. Phase 1 returns structural outputs only
 * (cluster assignments and growth series counts).
 */

import { readFile } from 'fs/promises';
import path from 'path';

import { logger } from '@/lib/logger';
import type { ApiResponse, Phase1Summary } from '@/types';

const SUMMARY_PATH = path.join(
  process.cwd(),
  'data',
  'outputs',
  'phase1',
  'phase1_summary.json'
);

/**
 * Reads and returns the Phase 1 clustering summary from the pre-generated
 * phase1_summary.json file.
 *
 * @description
 * Designed for use in Next.js Server Components and API route handlers.
 * Returns a structured ApiResponse — callers should check `success` before
 * accessing `data`.
 *
 * @returns {Promise<ApiResponse<Phase1Summary>>}
 */
export async function getPhase1Summary(): Promise<ApiResponse<Phase1Summary>> {
  try {
    const raw = await readFile(SUMMARY_PATH, 'utf-8');
    const data = JSON.parse(raw) as Phase1Summary;

    logger.info('phase1_summary_retrieved', {
      totalClusters: data.totalClusters,
      totalPatents: data.totalPatents,
      yearRange: `${data.yearRange.start}-${data.yearRange.end}`,
    });

    return { success: true, data };
  } catch (error) {
    const isNotFound = (error as NodeJS.ErrnoException).code === 'ENOENT';

    if (isNotFound) {
      logger.warn('phase1_summary_not_found', {
        path: SUMMARY_PATH,
        hint: 'Run tools/export_phase1_summary.py to generate it.',
      });
      return {
        success: false,
        error: {
          code: 'PHASE1_NOT_READY',
          message:
            'Phase 1 summary not found. Run tools/export_phase1_summary.py to generate it.',
        },
      };
    }

    const message = error instanceof Error ? error.message : 'Unknown error';
    logger.error('phase1_summary_read_error', { error: message });
    return {
      success: false,
      error: { code: 'PHASE1_READ_ERROR', message },
    };
  }
}
