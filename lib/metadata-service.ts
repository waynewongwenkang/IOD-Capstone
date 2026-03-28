/**
 * @file metadata-service.ts
 * @description Metadata service for dataset introduction.
 *
 * Returns static metadata describing the PatentView/USPTO source dataset.
 * No database connection required — metadata is derived from confirmed
 * Phase 1 Parquet outputs and project constants.
 *
 * @module lib/metadata-service
 *
 * @inputs  None
 * @outputs ApiResponse<DatasetMetadata>
 */

import type { ApiResponse, DatasetMetadata } from '@/types/index';
import { logger } from '@/lib/logger';
import { DATASET_START_YEAR } from '@/constants/analysis';

/**
 * Static dataset metadata derived from confirmed Phase 1 Parquet outputs.
 * Source: PatentView / USPTO (https://patentsview.org)
 * Time coverage: 1976–2025 (confirmed from cluster_assignments.parquet)
 * Record count: 9,361,444 patents (confirmed from Phase 1 pipeline)
 */
const DATASET_METADATA: DatasetMetadata = {
  source: 'PatentView',
  provenance: 'United States Patent and Trademark Office (USPTO)',
  timeCoverage: { start: DATASET_START_YEAR, end: 2024 },
  fieldsUsed: ['title', 'abstract', 'publicationYear'],
  recordCount: 9_361_444,
};

/**
 * Returns static dataset metadata for the PatentView/USPTO source.
 *
 * @description
 * No database connection required. Metadata is derived from the confirmed
 * Phase 1 Parquet outputs (cluster_assignments.parquet, growth_series.parquet).
 *
 * Leakage prevention: only time coverage and structural properties are
 * returned. No outcome labels, growth classifications, or derived features
 * are included.
 *
 * Returns synchronously — `await` is still supported by callers.
 *
 * @returns ApiResponse<DatasetMetadata>
 */
export function getDatasetMetadata(): ApiResponse<DatasetMetadata> {
  try {
    logger.info('metadata_retrieved', {
      source: DATASET_METADATA.source,
      timeSpan: `${DATASET_METADATA.timeCoverage.start}-${DATASET_METADATA.timeCoverage.end}`,
      recordCount: DATASET_METADATA.recordCount,
    });
    return { success: true, data: DATASET_METADATA };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Unknown error';
    logger.warn('metadata_retrieval_failed', { error: message });
    return {
      success: false,
      error: { code: 'METADATA_ERROR', message },
    };
  }
}
