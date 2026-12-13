/**
 * @file app/api/phase1/cluster/[id]/route.ts
 * @description GET /api/phase1/cluster/:id
 *
 * Returns a single sample patent (patent_id, title, year) for the given clusterId
 * from data/projectDuckDB.duckdb (READ_ONLY), with explicit taxonomy compatibility check.
 */

import { NextResponse } from 'next/server';
import { checkTaxonomyCompatibility, queryProjectDuckDB } from '@/lib/project-duckdb';

export async function GET(
  request: Request,
  { params }: { params: { id: string } }
) {
  const idStr = params?.id ?? null;
  const clusterId = idStr ? Number(idStr) : NaN;
  if (Number.isNaN(clusterId)) {
    return NextResponse.json(
      { success: false, error: { code: 'INVALID_ID', message: 'Cluster id must be a number' } },
      { status: 400 }
    );
  }

  const { searchParams } = new URL(request.url);
  const expectedName = searchParams.get('expectedName');
  const expectedTrack = searchParams.get('expectedTrack');
  const expectedRunId = searchParams.get('expectedRunId');
  const standalone = searchParams.get('standalone') === '1' || searchParams.get('standalone') === 'true';

  try {
    const compat = await checkTaxonomyCompatibility(clusterId, {
      expectedName,
      expectedTrack,
      expectedRunId,
      standalone,
    });
    if (!compat.ok) {
      return NextResponse.json(
        {
          success: false,
          error: {
            code: compat.code,
            message: compat.message,
            details: compat.details,
          },
        },
        { status: compat.status }
      );
    }

    const rows = await queryProjectDuckDB<{ patent_id: string; title: string; year: number | bigint }>(
      `
      SELECT
        ca.patent_id,
        COALESCE(pl.title, ca.title) AS title,
        COALESCE(pl.year, ca.year) AS year
      FROM phase1_cluster_assignments ca
      LEFT JOIN phase1_patent_lookup pl ON pl.patent_id = ca.patent_id
      WHERE ca.clusterId = ?
      LIMIT 1`,
      [clusterId]
    );

    if (!rows.length) {
      return NextResponse.json(
        { success: false, error: { code: 'NOT_FOUND', message: 'No patents found for cluster' } },
        { status: 404 }
      );
    }

    const r = rows[0];
    return NextResponse.json({
      success: true,
      data: {
        patent_id: String(r.patent_id ?? ''),
        title: String(r.title ?? ''),
        year: Number(r.year),
        taxonomyTrack: compat.dbTrack,
        analyticalRunId: compat.analyticalRunId,
      },
    });
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : 'Query failed';
    return NextResponse.json(
      { success: false, error: { code: 'QUERY_FAILED', message: msg } },
      { status: 500 }
    );
  }
}
