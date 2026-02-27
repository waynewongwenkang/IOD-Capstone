/**
 * @file ingest-service.ts
 * @description Patent validation utilities retained for backward compatibility.
 *
 * NOTE: The Python pipeline handles all data ingestion via Parquet files.
 * The `batchInsertPatents` function is stubbed — no database writes occur.
 * `validateBatch` is fully functional and used in unit tests.
 *
 * @module lib/ingest-service
 */

import { ZodError } from 'zod';
import { PatentRecordSchema, ValidationError } from '@/lib/schemas';
import type { PatentRecord } from '@/lib/schemas';
import { logger, logValidationError } from '@/lib/logger';
import type { IngestResult, IngestStats } from '@/types';

/**
 * Validates a single patent record against schema
 * Returns validation errors if any
 */
function validatePatentRecord(
  record: unknown,
  index: number
): PatentRecord | null {
  try {
    return PatentRecordSchema.parse(record);
  } catch (error) {
    if (error instanceof ZodError) {
      error.errors.forEach((err) => {
        const patentId = (record as any)?.patent_id || 'unknown';
        logValidationError(
          'validation',
          patentId,
          `VALIDATION_${err.code.toUpperCase()}`,
          `Record ${index}: ${err.message}`
        );
      });
    }
    return null;
  }
}

/**
 * Validates all patent records in the batch
 * Separates valid and invalid records
 */
export function validateBatch(records: unknown[]): {
  valid: (PatentRecord & { _index: number })[];
  invalid: ValidationError[];
} {
  const valid: (PatentRecord & { _index: number })[] = [];
  const invalid: ValidationError[] = [];

  records.forEach((record, index) => {
    const validated = validatePatentRecord(record, index);
    if (validated) {
      valid.push({ ...validated, _index: index });
    } else {
      invalid.push({
        patent_id: (record as any)?.patent_id,
        error_code: 'VALIDATION_ERROR',
        message: 'Record failed schema validation',
      });
    }
  });

  return { valid, invalid };
}

/**
 * Stub — batch insertion is handled by the Python pipeline.
 * Returns a not-implemented error for all records.
 *
 * @deprecated Use the Python pipeline (notebooks/phase1/) for ingestion.
 */
export async function batchInsertPatents(
  patents: (PatentRecord & { _index: number })[],
  source: string,
  requestId: string,
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  _upsert: boolean = false
): Promise<{
  results: IngestResult[];
  stats: IngestStats;
  errors: ValidationError[];
}> {
  logger.warn('batchInsertPatents_not_implemented', { source, requestId });

  const errors: ValidationError[] = patents.map((p) => ({
    patent_id: p.patent_id,
    error_code: 'NOT_IMPLEMENTED',
    message: 'Ingestion is handled by the Python pipeline.',
  }));

  return {
    results: patents.map((p) => ({
      patent_id: p.patent_id,
      success: false,
      error: { code: 'NOT_IMPLEMENTED', message: 'Use the Python pipeline for ingestion.' },
    })),
    stats: {
      total: patents.length,
      success: 0,
      failed: patents.length,
      duplicates: 0,
      latencyMs: 0,
    },
    errors,
  };
}
