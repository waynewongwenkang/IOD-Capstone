/**
 * @file route.ts
 * @description Metadata API for dataset introduction (Phase 1)
 * @module api/data/metadata
 * @created 2026-02-07
 *
 * @outputs
 * - ApiResponse<DatasetMetadata>
 */

import { NextResponse } from 'next/server';
import { logger } from '@/lib/logger';
import { getDatasetMetadata } from '@/lib/metadata-service';

/**
 * GET /api/data/metadata
 *
 * @description
 * Retrieves dataset metadata for Phase 1 (Technology Identification) workflow.
 * Returns provenance information, time coverage, and fields used in analysis.
 *
 * @returns 200 - Success response with DatasetMetadata
 * @returns 400 - Validation error with structured error response
 * @returns 500 - Internal server error with structured error response
 */
export async function GET() {
  const startTime = performance.now();
  try {
    const result = await getDatasetMetadata();
    const latencyMs = Math.round(performance.now() - startTime);
    if (result.success) {
      logger.info('metadata_api_success', { latencyMs });
      return NextResponse.json(result);
    } else {
      logger.warn('metadata_api_validation_failed', { latencyMs, error: result.error });
      return NextResponse.json(result, { status: 400 });
    }
  } catch (err) {
    const latencyMs = Math.round(performance.now() - startTime);
    const errorMessage = err instanceof Error ? err.message : 'Unknown error';
    logger.error('metadata_api_error', {
      error: errorMessage,
      latencyMs,
      stack: err instanceof Error ? err.stack : undefined,
    });
    return NextResponse.json(
      {
        success: false,
        error: {
          code: 'METADATA_API_ERROR',
          message: 'Internal server error while retrieving metadata',
        },
      },
      { status: 500 }
    );
  }
}
