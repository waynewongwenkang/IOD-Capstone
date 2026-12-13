/**
 * @file app/api/phase1/cluster/[id]/drilldown/route.ts
 * @description GET /api/phase1/cluster/:id/drilldown[?year=YYYY]
 *
 * Returns enriched cluster details used by the ChartPair drilldown panel:
 *   - clusterName
 *   - topTerms (from phase1_top_terms)
 *   - topCpcTokens: top-10 CPC tokens with freq (from phase1_patent_cpc)
 *   - samplePatents: up to 10 patents with title + cpc_tokens (from phase1_cluster_assignments + phase1_patent_lookup + phase1_patent_cpc)
 *
 * Query params:
 *   ?year=YYYY  — when present, restricts topCpcTokens and samplePatents to that year only.
 *
 * Data source: data/projectDuckDB.duckdb (READ_ONLY)
 *
 * @module api/phase1/cluster/drilldown
 */

import { NextResponse } from 'next/server';
import { checkTaxonomyCompatibility, queryProjectDuckDB } from '@/lib/project-duckdb';

/** Strip trailing TF-IDF score from term strings: "term (1234.5)" → "term" */
function stripScore(s: string): string {
  return s.replace(/\s*\(\d+(?:\.\d+)?\)\s*$/, '').trim();
}

/** Parse Python list-of-string or JS array into clean term strings. */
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
  const yearParam = searchParams.get('year');
  const expectedName = searchParams.get('expectedName');
  const expectedTrack = searchParams.get('expectedTrack');
  const expectedRunId = searchParams.get('expectedRunId');
  const standalone = searchParams.get('standalone') === '1' || searchParams.get('standalone') === 'true';
  const yearNum = yearParam !== null ? Number(yearParam) : null;
  if (yearParam !== null && (Number.isNaN(yearNum) || !Number.isInteger(yearNum))) {
    return NextResponse.json(
      { success: false, error: { code: 'INVALID_YEAR', message: 'year must be an integer' } },
      { status: 400 }
    );
  }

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

    // 1) Cluster name
    const clusterName = compat.actualName ?? `Cluster ${clusterId}`;

    // 2) Top terms
    const ttRows = await queryProjectDuckDB<{ top_terms: string }>(
      `SELECT top_terms FROM phase1_top_terms WHERE clusterId = ? LIMIT 1`,
      [clusterId]
    );
    const topTerms = parseTopTerms(ttRows[0]?.top_terms ?? null);

    // 3) Sample patents (up to 10)
    const sampleSql = yearNum !== null
      ? `
        SELECT
          ca.patent_id,
          COALESCE(pl.year, ca.year) AS year,
          COALESCE(pl.title, ca.title) AS title,
          COALESCE(STRING_AGG(DISTINCT cpc.cpc_code, ' '), '') AS cpc_tokens
        FROM phase1_cluster_assignments ca
        LEFT JOIN phase1_patent_lookup pl ON pl.patent_id = ca.patent_id
        LEFT JOIN phase1_patent_cpc cpc ON cpc.patent_id = ca.patent_id
        WHERE ca.clusterId = ? AND ca.year = ?
        GROUP BY ca.patent_id, COALESCE(pl.year, ca.year), COALESCE(pl.title, ca.title)
        LIMIT 10`
      : `
        SELECT
          ca.patent_id,
          COALESCE(pl.year, ca.year) AS year,
          COALESCE(pl.title, ca.title) AS title,
          COALESCE(STRING_AGG(DISTINCT cpc.cpc_code, ' '), '') AS cpc_tokens
        FROM phase1_cluster_assignments ca
        LEFT JOIN phase1_patent_lookup pl ON pl.patent_id = ca.patent_id
        LEFT JOIN phase1_patent_cpc cpc ON cpc.patent_id = ca.patent_id
        WHERE ca.clusterId = ?
        GROUP BY ca.patent_id, COALESCE(pl.year, ca.year), COALESCE(pl.title, ca.title)
        LIMIT 10`;

    const sampleParams = yearNum !== null ? [clusterId, yearNum] : [clusterId];
    const sampleRows = await queryProjectDuckDB<{
      patent_id: string;
      year: number | bigint;
      title: string;
      cpc_tokens: string;
    }>(sampleSql, sampleParams);

    // 4) Top-10 CPC tokens with freq
    const cpcSql = yearNum !== null
      ? `
        SELECT cpc.cpc_code AS token, COUNT(*) AS freq
        FROM phase1_cluster_assignments ca
        INNER JOIN phase1_patent_cpc cpc ON cpc.patent_id = ca.patent_id
        WHERE ca.clusterId = ? AND ca.year = ?
        GROUP BY cpc.cpc_code
        ORDER BY freq DESC
        LIMIT 10`
      : `
        SELECT cpc.cpc_code AS token, COUNT(*) AS freq
        FROM phase1_cluster_assignments ca
        INNER JOIN phase1_patent_cpc cpc ON cpc.patent_id = ca.patent_id
        WHERE ca.clusterId = ?
        GROUP BY cpc.cpc_code
        ORDER BY freq DESC
        LIMIT 10`;

    const cpcParams = yearNum !== null ? [clusterId, yearNum] : [clusterId];
    const cpcRows = await queryProjectDuckDB<{ token: string; freq: number | bigint }>(cpcSql, cpcParams);

    const topCpcTokens = cpcRows.map((r) => ({
      token: String(r.token),
      freq: Number(r.freq),
    }));

    return NextResponse.json({
      success: true,
      data: {
        clusterId,
        clusterName,
        taxonomyTrack: compat.dbTrack,
        analyticalRunId: compat.analyticalRunId,
        topTerms,
        topCpcTokens,
        samplePatents: sampleRows.map((r) => ({
          patent_id: String(r.patent_id ?? ''),
          year: Number(r.year),
          title: String(r.title ?? ''),
          abstract: '',
          cpc_tokens: String(r.cpc_tokens ?? ''),
        })),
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
