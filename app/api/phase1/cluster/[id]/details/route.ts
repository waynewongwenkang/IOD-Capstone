/**
 * @file app/api/phase1/cluster/[id]/details/route.ts
 * @description GET /api/phase1/cluster/:id/details
 *
 * Returns cluster summary details (clusterName, totalPatents, startYear, endYear,
 * topTerms, samplePatent) from data/projectDuckDB.duckdb (READ_ONLY) with explicit
 * taxonomy compatibility verification.
 */

import { NextResponse } from 'next/server';
import { checkTaxonomyCompatibility, queryProjectDuckDB } from '@/lib/project-duckdb';

function stripScore(s: string): string {
  return s.replace(/\s*\(\d+(?:\.\d+)?\)\s*$/, '').trim();
}

function parseTopTerms(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return (raw as unknown[]).map((s) => stripScore(String(s))).filter(Boolean);
  const str = String(raw).trim();
  if (!str) return [];
  if (str.includes('|') && !str.startsWith('[')) {
    return str.split('|').map((s) => stripScore(s)).filter(Boolean);
  }
  try {
    const inner = str.replace(/^\[|\]$/g, '');
    const items = inner.match(/'[^']*'|"[^"]*"/g) ?? [];
    return items.map((s) => stripScore(s.replace(/^['"]/, '').replace(/['"]$/, ''))).filter(Boolean);
  } catch {
    return [];
  }
}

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

    const [gsRows, ttRows, sampleRows] = await Promise.all([
      queryProjectDuckDB<{ total: number | bigint; min_y: number | bigint; max_y: number | bigint }>(
        `SELECT COALESCE(SUM(count), 0) AS total, MIN(year) AS min_y, MAX(year) AS max_y FROM phase1_growth_series WHERE clusterId = ?`,
        [clusterId]
      ),
      queryProjectDuckDB<{ top_terms: string }>(
        `SELECT top_terms FROM phase1_top_terms WHERE clusterId = ? LIMIT 1`,
        [clusterId]
      ),
      queryProjectDuckDB<{ patent_id: string; title: string; year: number | bigint }>(
        `SELECT ca.patent_id, COALESCE(pl.title, ca.title) AS title, COALESCE(pl.year, ca.year) AS year
         FROM phase1_cluster_assignments ca
         LEFT JOIN phase1_patent_lookup pl ON pl.patent_id = ca.patent_id
         WHERE ca.clusterId = ?
         LIMIT 1`,
        [clusterId]
      ),
    ]);

    const gs = gsRows[0];
    if (!gs || Number(gs.total) === 0) {
      return NextResponse.json(
        { success: false, error: { code: 'NOT_FOUND', message: 'Cluster not found' } },
        { status: 404 }
      );
    }

    const sp = sampleRows[0];
    return NextResponse.json({
      success: true,
      data: {
        clusterId,
        clusterName: compat.actualName ?? `Cluster ${clusterId}`,
        taxonomyTrack: compat.dbTrack,
        analyticalRunId: compat.analyticalRunId,
        totalPatents: Number(gs.total),
        startYear: Number(gs.min_y),
        endYear: Number(gs.max_y),
        topTerms: parseTopTerms(ttRows[0]?.top_terms ?? null),
        samplePatent: sp
          ? { patent_id: String(sp.patent_id ?? ''), title: String(sp.title ?? ''), year: Number(sp.year) }
          : null,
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
