/**
 * @file app/api/phase3/cluster/[id]/route.ts
 * @description GET /api/phase3/cluster/:id
 *
 * Returns a cluster profile for use in the Phase 3 leaderboard drawer.
 *
 * @inputs (Parquet artefacts — do not alias or rename)
 * - data/outputs/phase3/phase3_scored_clusters.parquet
 *   → scoring fields: growth_potential_score, growth_potential_rank,
 *     survival_pct_rank, impact_pct_rank, quality_pct_rank, summary_band
 *
 * - data/outputs/phase1/top_terms_by_cluster_tfidf.parquet
 *   → top_terms (15 terms with TF-IDF scores)
 *   → join on cluster_id = :id
 *
 * - data/outputs/phase1/cluster_assignments.parquet
 *   → representative patents: patent_id, year, title
 *   → filter: clusterId = :id AND year BETWEEN 2021 AND 2023
 *   → LIMIT 3
 *
 * @field-mapping
 * - cluster_name          ← phase3_scored_clusters.cluster_name
 * - growthPotentialScore  ← phase3_scored_clusters.growth_potential_score (0–1)
 * - growthPotentialRank   ← phase3_scored_clusters.growth_potential_rank
 * - survivalPctRank       ← phase3_scored_clusters.survival_pct_rank (0–1)
 * - impactPctRank         ← phase3_scored_clusters.impact_pct_rank (0–1)
 * - qualityPctRank        ← phase3_scored_clusters.quality_pct_rank (0–1)
 * - summaryBand           ← phase3_scored_clusters.summary_band
 * - topTerms              ← top_terms_by_cluster_tfidf.top_terms (TF-IDF scores stripped)
 * - representativePatents ← cluster_assignments.{patent_id, year, title} (2021–2023, max 3)
 * - titlesSource          ← always 'phase1_cluster_assignments'
 *
 * @outputs ApiResponse<Phase3ClusterDetail>
 *
 * @assumptions
 * - cluster_label (Phase 3) == clusterId (Phase 1) — 200/200 overlap confirmed
 * - cluster_assignments.parquet contains 'title' but NOT 'abstract'
 * - No abstracts rendered — section omitted by design
 *
 * @module lib/phase3-cluster-detail
 */

import { NextResponse } from 'next/server';
import path from 'path';
import { access } from 'fs/promises';

import type { ApiResponse, Phase3ClusterDetail } from '@/types';

// ── Paths ─────────────────────────────────────────────────────────────────────

const PHASE3_DIR  = path.join(process.cwd(), 'data', 'outputs', 'phase3');
const PHASE1_DIR  = path.join(process.cwd(), 'data', 'outputs', 'phase1');

const SCORED_PARQUET     = path.join(PHASE3_DIR, 'phase3_scored_clusters.parquet');
const TOP_TERMS_PARQUET  = path.join(PHASE1_DIR, 'top_terms_by_cluster_tfidf.parquet');
const ASSIGNMENTS_PARQUET = path.join(PHASE1_DIR, 'cluster_assignments.parquet');

// ── Helpers ───────────────────────────────────────────────────────────────────

async function fileExists(p: string): Promise<boolean> {
  try { await access(p); return true; } catch { return false; }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function tryRequireDuckDB(): any | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('duckdb');
  } catch { return null; }
}

/**
 * Strips TF-IDF score from a term string.
 * "signal (1895.21)" → "signal"
 */
function stripScore(s: string): string {
  return String(s).replace(/\s*\(\d+(?:\.\d+)?\)\s*$/, '').trim();
}

function parseTopTerms(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return (raw as unknown[]).map((t) => stripScore(String(t))).filter(Boolean);
  const s = String(raw);
  const matches = s.match(/'([^']+)'/g);
  if (matches) return matches.map((m) => stripScore(m.replace(/'/g, ''))).filter(Boolean);
  return [];
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function promiseQuery<T>(conn: any, sql: string): Promise<T[]> {
  return new Promise<T[]>((resolve, reject) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    conn.all(sql, (err: Error | null, rows?: T[]) =>
      err ? reject(err) : resolve(rows ?? []),
    );
  });
}

// ── Handler ───────────────────────────────────────────────────────────────────

export async function GET(
  _request: Request,
  { params }: { params: { id: string } },
) {
  const clusterId = Number(params?.id);
  if (!Number.isFinite(clusterId) || clusterId < 0) {
    return NextResponse.json<ApiResponse<Phase3ClusterDetail>>(
      { success: false, error: { code: 'INVALID_ID', message: 'Cluster id must be a non-negative integer' } },
      { status: 400 },
    );
  }

  const duckdb = tryRequireDuckDB();
  if (!duckdb) {
    return NextResponse.json<ApiResponse<Phase3ClusterDetail>>(
      { success: false, error: { code: 'DUCKDB_NOT_AVAILABLE', message: 'DuckDB module not installed' } },
      { status: 503 },
    );
  }

  const [hasScored, hasTopTerms, hasAssignments] = await Promise.all([
    fileExists(SCORED_PARQUET),
    fileExists(TOP_TERMS_PARQUET),
    fileExists(ASSIGNMENTS_PARQUET),
  ]);

  if (!hasScored) {
    return NextResponse.json<ApiResponse<Phase3ClusterDetail>>(
      { success: false, error: { code: 'DATA_NOT_READY', message: 'phase3_scored_clusters.parquet not found' } },
      { status: 503 },
    );
  }

  const scoredPath      = SCORED_PARQUET.replace(/\\/g, '/');
  const topTermsPath    = TOP_TERMS_PARQUET.replace(/\\/g, '/');
  const assignmentsPath = ASSIGNMENTS_PARQUET.replace(/\\/g, '/');

  const db   = new duckdb.Database(':memory:');
  const conn = db.connect();

  try {
    // ── 1. Scoring fields from phase3_scored_clusters.parquet ─────────────
    const scoreSql = `
      SELECT
        cluster_name,
        CAST(growth_potential_score AS DOUBLE) AS growth_potential_score,
        CAST(growth_potential_rank  AS DOUBLE) AS growth_potential_rank,
        CAST(survival_pct_rank      AS DOUBLE) AS survival_pct_rank,
        CAST(impact_pct_rank        AS DOUBLE) AS impact_pct_rank,
        CAST(quality_pct_rank       AS DOUBLE) AS quality_pct_rank,
        summary_band
      FROM read_parquet('${scoredPath}')
      WHERE CAST(cluster_label AS BIGINT) = ${clusterId}
      LIMIT 1`;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const scoreRows = await promiseQuery<Record<string, any>>(conn, scoreSql);
    if (!scoreRows.length) {
      return NextResponse.json<ApiResponse<Phase3ClusterDetail>>(
        { success: false, error: { code: 'NOT_FOUND', message: `Cluster ${clusterId} not found in Phase 3 data` } },
        { status: 404 },
      );
    }
    const sc = scoreRows[0];

    // ── 2. Full top terms from Phase 1 top_terms_by_cluster_tfidf.parquet ─
    let topTerms: string[] = [];
    if (hasTopTerms) {
      const ttSql = `
        SELECT top_terms
        FROM read_parquet('${topTermsPath}')
        WHERE CAST(cluster_id AS BIGINT) = ${clusterId}
        LIMIT 1`;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const ttRows = await promiseQuery<Record<string, any>>(conn, ttSql).catch(() => []);
      topTerms = parseTopTerms(ttRows[0]?.top_terms ?? null);
    }

    // ── 3. Representative patents: Phase 1 cluster_assignments, 2021–2023 ─
    // Titles come directly from cluster_assignments.parquet — no fabrication.
    // Abstract is NOT present in this file; section is omitted by design.
    //
    // Deduplication rule:
    //   1. Filter to clusterId and year 2021–2023, exclude null/empty titles.
    //   2. Compute a normalised title key: LOWER(TRIM(title)).
    //   3. Deduplicate: keep one row per normalised key (MIN patent_id as
    //      a stable tiebreaker within the same normalised title).
    //   4. De-prioritise reissue patents (patent_id starting with 'RE') so
    //      they are only shown when no other distinct titles are available.
    //      This is done by sorting: non-RE rows first (is_reissue = 0),
    //      then by year DESC within each group.
    //   5. Select up to 3 rows after deduplication and prioritisation.
    const repPatents: Phase3ClusterDetail['representativePatents'] = [];
    if (hasAssignments) {
      const patSql = `
        WITH base AS (
          SELECT
            patent_id,
            CAST(year AS BIGINT) AS year,
            title,
            LOWER(TRIM(title)) AS norm_title,
            CASE WHEN UPPER(TRIM(patent_id)) LIKE 'RE%' THEN 1 ELSE 0 END AS is_reissue
          FROM read_parquet('${assignmentsPath}')
          WHERE CAST(clusterId AS BIGINT) = ${clusterId}
            AND year BETWEEN 2021 AND 2023
            AND title IS NOT NULL
            AND TRIM(title) <> ''
        ),
        deduped AS (
          -- One representative row per normalised title
          -- MIN(patent_id) gives a stable non-RE preference when there are
          -- multiple IDs for the same title wording.
          SELECT
            MIN(patent_id)  AS patent_id,
            MAX(year)       AS year,
            ANY_VALUE(title) AS title,
            norm_title,
            MIN(is_reissue) AS is_reissue
          FROM base
          GROUP BY norm_title
        )
        SELECT patent_id, year, title
        FROM deduped
        ORDER BY is_reissue ASC, year DESC
        LIMIT 3`;
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const patRows = await promiseQuery<Record<string, any>>(conn, patSql).catch(() => []);
      for (const r of patRows) {
        repPatents.push({
          patent_id: String(r.patent_id ?? ''),
          year:      Number(r.year ?? 0),
          title:     String(r.title ?? ''),
        });
      }
    }

    try { conn.close(); } catch { /* ignore */ }
    try { db.close();   } catch { /* ignore */ }

    const detail: Phase3ClusterDetail = {
      clusterId,
      clusterName:          String(sc.cluster_name ?? ''),
      growthPotentialScore: Number(sc.growth_potential_score ?? 0),
      growthPotentialRank:  Number(sc.growth_potential_rank  ?? 0),
      survivalPctRank:      Number(sc.survival_pct_rank      ?? 0),
      impactPctRank:        Number(sc.impact_pct_rank        ?? 0),
      qualityPctRank:       Number(sc.quality_pct_rank       ?? 0),
      summaryBand:          String(sc.summary_band           ?? ''),
      topTerms,
      representativePatents: repPatents,
      titlesSource:          'phase1_cluster_assignments',
    };

    return NextResponse.json<ApiResponse<Phase3ClusterDetail>>(
      { success: true, data: detail },
      { status: 200 },
    );

  } catch (err) {
    console.error('[api/phase3/cluster/details] query failed', err);
    try { conn.close(); } catch { /* ignore */ }
    try { db.close();   } catch { /* ignore */ }
    return NextResponse.json<ApiResponse<Phase3ClusterDetail>>(
      { success: false, error: { code: 'QUERY_FAILED', message: String(err) } },
      { status: 500 },
    );
  }
}
