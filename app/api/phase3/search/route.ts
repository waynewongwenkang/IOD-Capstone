/**
 * @file app/api/phase3/search/route.ts
 * @description GET /api/phase3/search?q=<query>&limit=<n>
 *
 * Semantic cluster search powered by DuckDB VSS (vector similarity search).
 *
 * The user query is embedded at request time using all-MiniLM-L6-v2 via
 * @xenova/transformers.  The resulting 384-dimensional vector is passed to
 * DuckDB which computes cosine distance against pre-built cluster embeddings
 * (phase3_cluster_embeddings.parquet) and returns nearest neighbours.
 *
 * This is TRUE embedding-based semantic search, not keyword matching.
 * Similarity scores are cosine similarity values, not field-weight scores.
 *
 * @scoring-method
 *   1. Query text → all-MiniLM-L6-v2 → normalised FLOAT[384] vector
 *   2. DuckDB: array_cosine_distance(cluster_embedding, query_vec) ORDER BY ASC
 *   3. semantic_similarity = ROUND((1 − cosine_distance) × 100)
 *
 * @inputs (artefacts — do not rename)
 *   data/outputs/phase3/phase3_cluster_embeddings.parquet
 *     → cluster_label BIGINT, cluster_name VARCHAR, top_terms VARCHAR[],
 *       embedding_text VARCHAR, embedding DOUBLE[]  (dim=384)
 *
 *   data/outputs/phase3/phase3_leaderboard.csv
 *     → cluster_label, growth_potential_score (0–1), growth_potential_rank
 *
 *   data/outputs/phase3/phase3_search_base.parquet  (representative metadata)
 *     → cluster_label, sample_title, summary_band
 *
 * @outputs ApiResponse<{ results: Phase3SemanticResult[]; query: string }>
 *
 * @leakage-note
 *   Search operates exclusively on Phase 3 early-stage outputs.
 *   No Phase 2 labels or future outcome data are returned.
 *
 * @module app/api/phase3/search
 */

import { NextResponse } from 'next/server';
import { access } from 'fs/promises';

import type { ApiResponse, Phase3SemanticResult } from '@/types';
import { embedText, vecToSqlLiteral } from '@/lib/embedder';
import {
  resolveActivePhase3Run,
  Phase3RunUnavailableError,
  type ActivePhase3Run,
} from '@/lib/phase3-run';

// ── Constants ─────────────────────────────────────────────────────────────────

const DEFAULT_LIMIT = 8;
const MAX_LIMIT     = 20;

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

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function promiseExec(conn: any, sql: string): Promise<void> {
  return new Promise<void>((resolve, reject) => {
    conn.exec(sql, (err: Error | null) =>
      err ? reject(err) : resolve(),
    );
  });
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

/**
 * Strips TF-IDF score suffix from a term string.
 * "sole (1174.30)" → "sole"
 */
function stripScore(s: string): string {
  return String(s).replace(/\s*\(\d+(?:\.\d+)?\)\s*$/, '').trim();
}

function parseTopTerms(raw: unknown): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) {
    return (raw as unknown[]).map((t) => stripScore(String(t))).filter(Boolean);
  }
  const s = String(raw);
  const matches = s.match(/'([^']+)'/g);
  if (matches) return matches.map((m) => stripScore(m.replace(/'/g, ''))).filter(Boolean);
  return [];
}

// ── Handler ───────────────────────────────────────────────────────────────────

export async function GET(request: Request) {
  const url    = new URL(request.url);
  const rawQ   = (url.searchParams.get('q') ?? '').slice(0, 200).trim();
  const rawLim = parseInt(url.searchParams.get('limit') ?? String(DEFAULT_LIMIT), 10);
  const limit  = Math.min(Math.max(1, isNaN(rawLim) ? DEFAULT_LIMIT : rawLim), MAX_LIMIT);

  // Return empty results for whitespace-only queries
  if (!rawQ) {
    return NextResponse.json<ApiResponse<{ results: Phase3SemanticResult[]; query: string }>>({
      success: true,
      data: { results: [], query: '' },
    });
  }

  let run: ActivePhase3Run;
  try {
    run = resolveActivePhase3Run();
  } catch (err) {
    if (err instanceof Phase3RunUnavailableError) {
      return NextResponse.json<ApiResponse<{ results: Phase3SemanticResult[]; query: string }>>(
        { success: false, error: { code: err.code, message: err.message } },
        { status: err.code === 'TAXONOMY_MISMATCH' ? 409 : 503 },
      );
    }
    return NextResponse.json<ApiResponse<{ results: Phase3SemanticResult[]; query: string }>>(
      { success: false, error: { code: 'PHASE3_RUN_UNAVAILABLE', message: String(err) } },
      { status: 503 },
    );
  }

  // ── Embed query ────────────────────────────────────────────────────────────
  let queryVecLiteral: string;
  try {
    const vec = await embedText(rawQ);
    queryVecLiteral = vecToSqlLiteral(vec);
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Embedding failed';
    console.error('[phase3/search] Embed error:', err);
    return NextResponse.json<ApiResponse<{ results: Phase3SemanticResult[]; query: string }>>(
      { success: false, error: { code: 'EMBED_ERROR', message: msg } },
      { status: 503 },
    );
  }

  // ── DuckDB ─────────────────────────────────────────────────────────────────
  const duckdb = tryRequireDuckDB();
  if (!duckdb) {
    return NextResponse.json<ApiResponse<{ results: Phase3SemanticResult[]; query: string }>>(
      { success: false, error: { code: 'DUCKDB_NOT_AVAILABLE', message: 'DuckDB module not installed' } },
      { status: 503 },
    );
  }

  const hasEmbed = await fileExists(run.files.clusterEmbeddingsParquet);
  if (!hasEmbed) {
    return NextResponse.json<ApiResponse<{ results: Phase3SemanticResult[]; query: string }>>(
      { success: false, error: { code: 'DATA_NOT_READY', message: 'phase3_cluster_embeddings.parquet not found for active run' } },
      { status: 503 },
    );
  }

  const [hasLeaderboard, hasBase] = await Promise.all([
    fileExists(run.files.leaderboardCsv),
    fileExists(run.files.searchBaseParquet),
  ]);

  const embedPath  = run.files.clusterEmbeddingsParquet.replace(/\\/g, '/');
  const leaderPath = run.files.leaderboardCsv.replace(/\\/g, '/');
  const basePath   = run.files.searchBaseParquet.replace(/\\/g, '/');

  // ── Build SQL ──────────────────────────────────────────────────────────────
  // VSS extension provides array_cosine_distance / array_cosine_similarity.
  // The embedding column is DOUBLE[] — must cast to FLOAT[384] for vss functions.
  // With 200 rows sequential scan is fast; no HNSW index needed.

  const lJoin = hasLeaderboard
    ? `LEFT JOIN read_csv('${leaderPath}') l ON e.cluster_label = l.cluster_label`
    : '';
  const sbJoin = hasBase
    ? `LEFT JOIN read_parquet('${basePath}') sb ON e.cluster_label = sb.cluster_label`
    : '';

  const gpsCast      = hasLeaderboard ? 'ROUND(COALESCE(l.growth_potential_score, 0) * 100)' : '0';
  const rankCast     = hasLeaderboard ? 'COALESCE(l.growth_potential_rank, 9999)'              : '9999';
  const titleCast    = hasBase        ? "COALESCE(sb.sample_title, '')"                        : "''";
  const bandCast     = hasBase        ? "COALESCE(sb.summary_band, '')"                        : "''";
  const survivalCast = hasLeaderboard
    // Percentile derived from rank: rank 1 = 100th pct, rank 200 = 0th pct.
    // Matches the GPS composition formula proven against growth_potential_score.
    ? 'ROUND(COALESCE(200.0 - l.survival_rank, 0.0) / 199.0 * 100)'
    : '0';
  const impactCast   = hasLeaderboard
    ? 'ROUND(COALESCE(200.0 - l.impact_rank,   0.0) / 199.0 * 100)'
    : '0';
  const qualityCast  = hasLeaderboard
    ? 'ROUND(COALESCE(200.0 - l.quality_rank,  0.0) / 199.0 * 100)'
    : '0';
  const sRankCast    = hasLeaderboard ? 'COALESCE(l.survival_rank, 9999)'                        : '9999';
  const iRankCast    = hasLeaderboard ? 'COALESCE(l.impact_rank,   9999)'                        : '9999';
  const qRankCast    = hasLeaderboard ? 'COALESCE(l.quality_rank,  9999)'                        : '9999';
  const sql = `
    WITH q AS (
      SELECT ${queryVecLiteral} AS query_vec
    )
    SELECT
      CAST(e.cluster_label AS BIGINT)                                                            AS cluster_label,
      e.cluster_name,
      e.top_terms,
      e.embedding_text,
      CAST(ROUND((1.0 - array_cosine_distance(CAST(e.embedding AS FLOAT[384]), q.query_vec)::DOUBLE) * 100) AS DOUBLE)
                                                                                                 AS semantic_similarity,
      array_cosine_distance(CAST(e.embedding AS FLOAT[384]), q.query_vec)::DOUBLE                AS semantic_distance,
      CAST(${gpsCast}      AS DOUBLE)                                                                AS gps,
      CAST(${rankCast}     AS DOUBLE)                                                                AS gps_rank,
      ${titleCast}                                                                                   AS sample_title,
      ${bandCast}                                                                                    AS summary_band,
      CAST(${survivalCast} AS DOUBLE)                                                                AS survival_score,
      CAST(${impactCast}   AS DOUBLE)                                                                AS impact_score,
      CAST(${qualityCast}  AS DOUBLE)                                                                AS quality_score,
      CAST(${sRankCast}    AS DOUBLE)                                                                AS survival_rank,
      CAST(${iRankCast}    AS DOUBLE)                                                                AS impact_rank,
      CAST(${qRankCast}    AS DOUBLE)                                                                AS quality_rank
    FROM read_parquet('${embedPath}') e
    CROSS JOIN q
    ${lJoin}
    ${sbJoin}
    ORDER BY semantic_distance ASC
    LIMIT ${limit}
  `;

  const db   = new duckdb.Database(':memory:');
  const conn = db.connect();

  try {
    // Load vss extension — each statement must be a separate exec call.
    // INSTALL downloads once; subsequent calls are no-ops if already cached.
    await promiseExec(conn, 'INSTALL vss');
    await promiseExec(conn, 'LOAD vss');

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rows = await promiseQuery<Record<string, any>>(conn, sql);

    const results: Phase3SemanticResult[] = rows.map((row) => ({
      clusterLabel:         Number(row.cluster_label),
      clusterName:          String(row.cluster_name ?? ''),
      topTerms:             parseTopTerms(row.top_terms),
      embeddingText:        String(row.embedding_text ?? ''),
      semanticSimilarity:   Number(row.semantic_similarity ?? 0),
      semanticDistance:     Number(row.semantic_distance ?? 1),
      growthPotentialScore: Number(row.gps ?? 0),
      growthPotentialRank:  Number(row.gps_rank ?? 9999),
      sampleTitle:          String(row.sample_title ?? ''),
      summaryBand:          String(row.summary_band ?? ''),
      survivalScore:        Number(row.survival_score ?? 0),
      impactScore:          Number(row.impact_score ?? 0),
      qualityScore:         Number(row.quality_score ?? 0),
      survivalRank:         Number(row.survival_rank ?? 9999),
      impactRank:           Number(row.impact_rank ?? 9999),
      qualityRank:          Number(row.quality_rank ?? 9999),
    }));

    return NextResponse.json<ApiResponse<{ results: Phase3SemanticResult[]; query: string }>>({
      success: true,
      data: { results, query: rawQ },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'DuckDB query failed';
    console.error('[phase3/search] DuckDB error:', err);
    return NextResponse.json<ApiResponse<{ results: Phase3SemanticResult[]; query: string }>>(
      { success: false, error: { code: 'SEARCH_ERROR', message } },
      { status: 500 },
    );
  } finally {
    try { conn.close(); } catch { /* ignore */ }
    try { db.close(); } catch { /* ignore */ }
  }
}
