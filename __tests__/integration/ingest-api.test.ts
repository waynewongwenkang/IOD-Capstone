/**
 * @file ingest-api.test.ts
 * @description Tests for POST /api/ingest/patents stub (501 Not Implemented).
 *
 * The ingest route is stubbed — patent ingestion is handled by the Python pipeline.
 */

jest.mock('next/server', () => ({
  NextResponse: {
    json: jest.fn((body: unknown, init?: { status?: number }) => ({
      status: init?.status ?? 200,
      json: async () => body,
    })),
  },
}));

import { POST } from '@/app/api/ingest/patents/route';

describe('POST /api/ingest/patents — Stub (501 Not Implemented)', () => {
  it('should return 501', async () => {
    const response = await POST();
    expect(response.status).toBe(501);
  });

  it('should return NOT_IMPLEMENTED error body', async () => {
    const response = await POST();
    const body = await response.json();

    expect(body.success).toBe(false);
    expect(body.error.code).toBe('NOT_IMPLEMENTED');
    expect(typeof body.error.message).toBe('string');
    expect(body.error.message.toLowerCase()).toMatch(/python pipeline/i);
  });

  it('should return the same stub on every call', async () => {
    const r1 = await POST();
    const r2 = await POST();

    expect(r1.status).toBe(r2.status);

    const b1 = await r1.json();
    const b2 = await r2.json();
    expect(b1).toEqual(b2);
  });
});
