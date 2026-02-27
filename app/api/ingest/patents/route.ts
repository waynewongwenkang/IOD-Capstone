/**
 * @file ingest/patents/route.ts
 * @description POST /api/ingest/patents — stub (not implemented).
 *
 * Patent ingestion is handled by the Python pipeline (notebooks/phase1/).
 * This route is retained for structural completeness but returns 501 Not Implemented.
 *
 * See: docs/implementation-plans/01-introduce-patent-dataset.md
 */

import { NextResponse } from 'next/server';

/**
 * POST /api/ingest/patents
 *
 * Not implemented. Patent data is ingested via the Python pipeline
 * and stored as Parquet files in data/outputs/phase1/.
 */
export async function POST(): Promise<NextResponse> {
  return NextResponse.json(
    {
      success: false,
      error: {
        code: 'NOT_IMPLEMENTED',
        message:
          'Patent ingestion is handled by the Python pipeline. See notebooks/phase1/ for details.',
      },
    },
    { status: 501 }
  );
}
