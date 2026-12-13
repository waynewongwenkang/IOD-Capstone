/**
 * @file app/api/phase1/cluster/[id]/range-drilldown/route.ts
 * @description GET /api/phase1/cluster/:id/range-drilldown?startYear=YYYY&endYear=YYYY
 *
 * Range-aware drilldown for the Phase 1 interactive analysis page.
 * Returns all data needed for the three-row layout's Row 2 and Row 3.
 *
 * Data source: data/projectDuckDB.duckdb (READ_ONLY)
 *   - phase1_growth_series
 *   - phase1_cluster_assignments
 *   - phase1_top_terms
 *   - phase1_patent_cpc
 *   - phase1_patent_lookup
 *   - cpc_lookup
 *
 * @module api/phase1/cluster/range-drilldown
 */

import { NextResponse } from 'next/server';
import { checkTaxonomyCompatibility, queryProjectDuckDB } from '@/lib/project-duckdb';

/** Strip trailing TF-IDF score from term strings: "term (1234.5)" → "term" */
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
  const startYearParam = searchParams.get('startYear');
  const endYearParam   = searchParams.get('endYear');
  const expectedName   = searchParams.get('expectedName');
  const expectedTrack  = searchParams.get('expectedTrack');
  const expectedRunId  = searchParams.get('expectedRunId');
  const standalone     = searchParams.get('standalone') === '1' || searchParams.get('standalone') === 'true';

  const startYear = startYearParam !== null ? Number(startYearParam) : null;
  const endYear   = endYearParam   !== null ? Number(endYearParam)   : null;

  if ((startYear !== null && Number.isNaN(startYear)) || (endYear !== null && Number.isNaN(endYear))) {
    return NextResponse.json(
      { success: false, error: { code: 'INVALID_RANGE', message: 'startYear and endYear must be integers' } },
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
    const clusterName = String(compat.actualName ?? `Cluster ${clusterId}`);

    // 2) Growth series for this cluster
    const gsRows = await queryProjectDuckDB<{ year: number | bigint; count: number | bigint }>(
      `SELECT year, count FROM phase1_growth_series WHERE clusterId = ? ORDER BY year ASC`,
      [clusterId]
    );
    const yearSeries = gsRows.map((r) => ({ year: Number(r.year), count: Number(r.count) }));
    const allTimeCount = yearSeries.reduce((s, r) => s + r.count, 0);

    const effStart = startYear ?? (yearSeries[0]?.year ?? 1976);
    const effEnd   = endYear   ?? (yearSeries[yearSeries.length - 1]?.year ?? 2025);

    const rangeSeries = yearSeries.filter((r) => r.year >= effStart && r.year <= effEnd);
    const rangeCount  = rangeSeries.reduce((s, r) => s + r.count, 0);

    // Peak year within range
    let peakYear: number | null = null;
    let peakVal = -1;
    for (const r of rangeSeries) {
      if (r.count > peakVal) {
        peakVal = r.count;
        peakYear = r.year;
      }
    }

    // YoY: compare endYear vs (endYear - 1)
    const endRow  = yearSeries.find((r) => r.year === effEnd);
    const prevRow = yearSeries.find((r) => r.year === effEnd - 1);
    const yoyAbs  = endRow && prevRow ? endRow.count - prevRow.count : null;
    const yoyPct  = endRow && prevRow && prevRow.count > 0
      ? Math.round(((endRow.count - prevRow.count) / prevRow.count) * 1000) / 10
      : null;

    // 3) Total patents across ALL clusters in [effStart, effEnd] for sharePct
    const totRows = await queryProjectDuckDB<{ total: number | bigint }>(
      `SELECT COALESCE(SUM(count), 0) AS total FROM phase1_growth_series WHERE year >= ? AND year <= ?`,
      [effStart, effEnd]
    );
    const rangeTotalAll = Number(totRows[0]?.total ?? 0);
    const sharePct = rangeTotalAll > 0
      ? Math.round((rangeCount / rangeTotalAll) * 10000) / 100
      : 0;

    // 4) Top terms
    const ttRows = await queryProjectDuckDB<{ top_terms: string }>(
      `SELECT top_terms FROM phase1_top_terms WHERE clusterId = ? LIMIT 1`,
      [clusterId]
    );
    const topTerms = parseTopTerms(ttRows[0]?.top_terms ?? null);

    // 5) Top-10 CPC subclass codes in range + all-time total + cpc_lookup title
    const cpcRangeRows = await queryProjectDuckDB<{
      code: string;
      freq: number | bigint;
      title: string | null;
    }>(
      `
      SELECT
        UPPER(SUBSTR(cpc.cpc_code, 1, 4)) AS code,
        COUNT(*) AS freq,
        MAX(cl.cpc_title) AS title
      FROM phase1_cluster_assignments ca
      INNER JOIN phase1_patent_cpc cpc ON cpc.patent_id = ca.patent_id
      LEFT JOIN cpc_lookup cl ON cl.cpc_code = UPPER(SUBSTR(cpc.cpc_code, 1, 4))
      WHERE ca.clusterId = ?
        AND ca.year >= ?
        AND ca.year <= ?
        AND LENGTH(cpc.cpc_code) >= 4
      GROUP BY UPPER(SUBSTR(cpc.cpc_code, 1, 4))
      ORDER BY freq DESC
      LIMIT 10`,
      [clusterId, effStart, effEnd]
    );

    const topCodes = cpcRangeRows.map((r) => String(r.code));
    const allTimeMap = new Map<string, number>();

    if (topCodes.length > 0) {
      const placeholders = topCodes.map(() => '?').join(', ');
      const cpcAllRows = await queryProjectDuckDB<{ code: string; total: number | bigint }>(
        `
        SELECT
          UPPER(SUBSTR(cpc.cpc_code, 1, 4)) AS code,
          COUNT(*) AS total
        FROM phase1_cluster_assignments ca
        INNER JOIN phase1_patent_cpc cpc ON cpc.patent_id = ca.patent_id
        WHERE ca.clusterId = ?
          AND UPPER(SUBSTR(cpc.cpc_code, 1, 4)) IN (${placeholders})
        GROUP BY UPPER(SUBSTR(cpc.cpc_code, 1, 4))`,
        [clusterId, ...topCodes]
      );
      for (const r of cpcAllRows) {
        allTimeMap.set(String(r.code), Number(r.total));
      }
    }

    const topCpcCodes = cpcRangeRows.map((r) => {
      const code = String(r.code);
      const title = r.title ? String(r.title) : null;
      return {
        code,
        title,
        label: title ? `${code} — ${title}` : code,
        freq: Number(r.freq),
        total: allTimeMap.get(code) ?? Number(r.freq),
      };
    });

    // 6) Sample patents (up to 10) within range
    const sampleRows = await queryProjectDuckDB<{
      patent_id: string;
      year: number | bigint;
      title: string;
      cpc_tokens: string;
    }>(
      `
      SELECT
        ca.patent_id,
        COALESCE(pl.year, ca.year) AS year,
        COALESCE(pl.title, ca.title) AS title,
        COALESCE(STRING_AGG(DISTINCT cpc.cpc_code, ' '), '') AS cpc_tokens
      FROM phase1_cluster_assignments ca
      LEFT JOIN phase1_patent_lookup pl ON pl.patent_id = ca.patent_id
      LEFT JOIN phase1_patent_cpc cpc ON cpc.patent_id = ca.patent_id
      WHERE ca.clusterId = ?
        AND ca.year >= ?
        AND ca.year <= ?
      GROUP BY ca.patent_id, COALESCE(pl.year, ca.year), COALESCE(pl.title, ca.title)
      LIMIT 10`,
      [clusterId, effStart, effEnd]
    );

    return NextResponse.json({
      success: true,
      data: {
        clusterId,
        clusterName,
        taxonomyTrack: compat.dbTrack,
        analyticalRunId: compat.analyticalRunId,
        kpi: {
          rangeCount,
          rangeTotalAll,
          sharePct,
          yoy: yoyAbs !== null ? Number(yoyAbs) : null,
          yoyPct: yoyPct !== null ? Number(yoyPct) : null,
          peakYear: peakYear !== null ? Number(peakYear) : null,
          allTimeCount,
          startYear: effStart,
          endYear: effEnd,
        },
        topTerms,
        topCpcCodes,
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
