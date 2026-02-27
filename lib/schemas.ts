import { z } from 'zod';

/**
 * Schema for a single patent record in the ingestion payload
 */
export const PatentRecordSchema = z.object({
  patent_id: z
    .string()
    .min(1, 'patent_id is required')
    .max(255, 'patent_id must be less than 255 characters'),
  title: z
    .string()
    .min(1, 'title is required')
    .max(2000, 'title must be less than 2000 characters'),
  abstract: z
    .string()
    .min(1, 'abstract is required')
    .max(10000, 'abstract must be less than 10000 characters'),
  publication_year: z
    .number()
    .int('publication_year must be an integer')
    .min(1790, 'publication_year must be 1790 or later')
    .max(new Date().getFullYear() + 1, 'publication_year cannot be in the future'),
  assignees: z.array(z.string()).optional().default([]),
  inventors: z.array(z.string()).optional().default([]),
});

export type PatentRecord = z.infer<typeof PatentRecordSchema>;

/**
 * Schema for the complete ingest request payload
 */
export const IngestRequestSchema = z.object({
  request_id: z
    .string()
    .min(1, 'request_id is required')
    .uuid('request_id must be a valid UUID'),
  source: z
    .string()
    .min(1, 'source is required')
    .max(255, 'source must be less than 255 characters'),
  patents: z
    .array(PatentRecordSchema)
    .min(1, 'At least one patent record is required')
    .max(1000, 'Maximum 1000 patents per request'),
  upsert: z.boolean().optional().default(false),
});

export type IngestRequest = z.infer<typeof IngestRequestSchema>;

/**
 * Validation error response schema
 */
export const ValidationErrorSchema = z.object({
  patent_id: z.string().optional(),
  error_code: z.string(),
  message: z.string(),
  path: z.array(z.string()).optional(),
});

export type ValidationError = z.infer<typeof ValidationErrorSchema>;

/**
 * Partial success response schema
 */
export const IngestResponseSchema = z.object({
  success: z.boolean(),
  request_id: z.string(),
  ingested: z.number(),
  failed: z.number(),
  errors: z.array(ValidationErrorSchema),
  timestamp: z.string().datetime(),
});

export type IngestResponse = z.infer<typeof IngestResponseSchema>;
/**
 * Schema for dataset metadata (Story 01 - Phase 1)
 * Validates provenance, time coverage, and fields used.
 */
export const DatasetMetadataSchema = z.object({
  source: z
    .string()
    .min(1, 'source is required')
    .max(255, 'source must be less than 255 characters'),
  provenance: z
    .string()
    .max(255, 'provenance must be less than 255 characters')
    .optional(),
  timeCoverage: z.object(
    {
      start: z
        .number()
        .int('start year must be an integer')
        .min(1790, 'start year must be 1790 or later'),
      end: z
        .number()
        .int('end year must be an integer')
        .min(1790, 'end year must be 1790 or later'),
    },
    { description: 'Time range covered by dataset' }
  ),
  fieldsUsed: z
    .array(z.string())
    .min(1, 'At least one field must be used')
    .max(10, 'Maximum 10 fields allowed'),
  recordCount: z
    .number()
    .int('recordCount must be an integer')
    .nonnegative('recordCount must be non-negative')
    .optional(),
});

export type DatasetMetadata = z.infer<typeof DatasetMetadataSchema>;