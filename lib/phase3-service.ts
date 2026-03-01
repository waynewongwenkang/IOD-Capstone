/**
 * @file phase3-service.ts
 * @description Phase 3 data service — Assessment of Emerging Technologies.
 *
 * Reads the Phase 3 scored leaderboard and produces a Phase3Summary.
 *
 * @inputs
 * - data/outputs/phase3/phase3_leaderboard.csv        (top-50 ranked candidates)
 * - data/outputs/phase3/phase3_scored_candidates.parquet (all 200 candidates)
 * - data/outputs/phase3/phase3_summary.json           (precomputed JSON — default path)
 *
 * @outputs
 * - ApiResponse<Phase3Summary>
 *
 * @strategy
 * 1. Primary: try DuckDB live query on CSV + Parquet files (always attempted when files exist)
 * 2. Fallback: read precomputed `phase3_summary.json`
 * 3. Not-ready: return PHASE3_NOT_READY when neither source is available
 *
 * @assumptions
 * - Leaderboard is pre-sorted by `emerging_score` descending (produced by notebook)
 * - `pred_survival_prob` is the 0–1 display score; `emerging_score` is raw empire magnitude
 * - `confidence_flag` actual values: "High Confidence" | "Low Confidence: Small Team"
 * - `column0` in leaderboard CSV = original pandas index (used as leaderboardRank proxy)
 *
 * @module lib/phase3-service
 */

import { readFile, access } from 'fs/promises';
import path from 'path';

import { logger } from './logger';
import type { ApiResponse, Phase3Summary, TechScore } from '@/types';

// ── File paths ────────────────────────────────────────────────────────────────

const DATA_DIR = path.join(process.cwd(), 'data', 'outputs', 'phase3');

const LEADERBOARD_CSV  = path.join(DATA_DIR, 'phase3_leaderboard.csv');
const SCORED_PARQUET   = path.join(DATA_DIR, 'phase3_scored_candidates.parquet');
const SUMMARY_JSON     = path.join(DATA_DIR, 'phase3_summary.json');

// ── windowYears — must match Phase 2 feature extraction (Years 0–2 = 3 years) ─

const PHASE3_WINDOW_YEARS = 3;

// ── Helpers ───────────────────────────────────────────────────────────────────

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

/** Safe require() guard for the native duckdb module */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
function tryRequireDuckDB(): any | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require('duckdb');
  } catch {
    return null;
  }
}

// ── CSV parser (minimal RFC-4180) ─────────────────────────────────────────────

function parseCsv(raw: string): Record<string, string>[] {
  const lines = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').split('\n').filter(Boolean);
  if (lines.length < 2) return [];

  const parseRow = (line: string): string[] => {
    const fields: string[] = [];
    let current = '';
    let inQuotes = false;
    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') { current += '"'; i++; }
        else { inQuotes = !inQuotes; }
      } else if (ch === ',' && !inQuotes) {
        fields.push(current); current = '';
      } else {
        current += ch;
      }
    }
    fields.push(current);
    return fields;
  };

  const headers = parseRow(lines[0]);
  return lines.slice(1).map((line) => {
    const values = parseRow(line);
    const obj: Record<string, string> = {};
    headers.forEach((h, i) => { obj[h.trim()] = (values[i] ?? '').trim(); });
    return obj;
  });
}

// ── Row mapper ────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toTechScore(r: Record<string, any>, rank: number): TechScore {
  return {
    leaderboardRank:      rank,
    feature_funding_y0_2: Number(r['feature_funding_y0_2'] ?? 0),
    feature_team_size:    Number(r['feature_team_size']    ?? 0),
    feature_patent_count: Number(r['feature_patent_count'] ?? 0),
    feature_market_growth:Number(r['feature_market_growth']?? 0),
    pred_survival_prob:   Number(r['pred_survival_prob']   ?? 0),
    pred_empire_value:    Number(r['pred_empire_value']    ?? 0),
    pred_diamond_rating:  Number(r['pred_diamond_rating']  ?? 0),
    emerging_score:       Number(r['emerging_score']       ?? 0),
    confidence_flag:      String(r['confidence_flag']      ?? ''),
  };
}

// ── DuckDB live query ─────────────────────────────────────────────────────────

async function queryLeaderboardDuckDB(): Promise<TechScore[]> {
  const duckdb = tryRequireDuckDB();
  if (!duckdb) throw new Error('duckdb-not-installed');
  if (!(await fileExists(LEADERBOARD_CSV))) throw new Error('leaderboard-csv-missing');

  const posixPath = LEADERBOARD_CSV.replace(/\\/g, '/');
  const db = new duckdb.Database();
  const conn = db.connect();

  const sql = `
    SELECT
      CAST("column0"              AS INTEGER) AS leaderboard_idx,
      CAST(feature_funding_y0_2   AS DOUBLE)  AS feature_funding_y0_2,
      CAST(feature_team_size      AS INTEGER) AS feature_team_size,
      CAST(feature_patent_count   AS INTEGER) AS feature_patent_count,
      CAST(feature_market_growth  AS DOUBLE)  AS feature_market_growth,
      CAST(pred_survival_prob     AS DOUBLE)  AS pred_survival_prob,
      CAST(pred_empire_value      AS DOUBLE)  AS pred_empire_value,
      CAST(pred_diamond_rating    AS DOUBLE)  AS pred_diamond_rating,
      CAST(emerging_score         AS DOUBLE)  AS emerging_score,
      confidence_flag
    FROM read_csv_auto('${posixPath}')
    ORDER BY emerging_score DESC`;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows: any[] = await new Promise((resolve, reject) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    conn.all(sql, (err: Error | null, r?: any[]) => (err ? reject(err) : resolve(r || [])));
  });

  try { conn.close(); } catch { /* ignore */ }
  try { db.close(); }  catch { /* ignore */ }

  return rows.map((r, i) => toTechScore(r, i + 1));
}

// ── CSV fallback reader ───────────────────────────────────────────────────────

async function readLeaderboardCsv(): Promise<TechScore[]> {
  if (!(await fileExists(LEADERBOARD_CSV))) return [];
  const raw = await readFile(LEADERBOARD_CSV, 'utf-8');
  const rows = parseCsv(raw);
  // Leaderboard CSV is already ordered by emerging_score DESC by the notebook
  return rows.map((r, i) => toTechScore(r, i + 1));
}

// ── Count scored candidates from Parquet ─────────────────────────────────────

async function countScoredParquet(): Promise<number> {
  const duckdb = tryRequireDuckDB();
  if (!duckdb) return 0;
  if (!(await fileExists(SCORED_PARQUET))) return 0;

  const posixPath = SCORED_PARQUET.replace(/\\/g, '/');
  const db = new duckdb.Database();
  const conn = db.connect();
  const result: number = await new Promise((resolve, reject) => {
    conn.all(
      `SELECT COUNT(*) AS n FROM read_parquet('${posixPath}')`,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (err: Error | null, r?: any[]) => (err ? reject(err) : resolve(Number(r?.[0]?.n ?? 0))),
    );
  });
  try { conn.close(); } catch { /* ignore */ }
  try { db.close(); }  catch { /* ignore */ }
  return result;
}

// ── Build live summary ────────────────────────────────────────────────────────

async function buildLiveSummary(): Promise<Phase3Summary> {
  // Try DuckDB for leaderboard; fall back to plain CSV parse
  let leaderboard: TechScore[];
  try {
    leaderboard = await queryLeaderboardDuckDB();
  } catch (duckErr) {
    logger.warn('phase3_duckdb_leaderboard_failed', { error: (duckErr as Error).message });
    leaderboard = await readLeaderboardCsv();
  }

  if (leaderboard.length === 0) {
    throw new Error('leaderboard-empty: falling back to json');
  }

  // Total scored = Parquet row count (DuckDB) or leaderboard length as floor
  let totalScored = await countScoredParquet().catch(() => 0);
  if (totalScored === 0) totalScored = leaderboard.length;  // graceful fallback

  // Confidence tier breakdown from leaderboard
  const confidenceCounts: Record<string, number> = {};
  for (const row of leaderboard) {
    confidenceCounts[row.confidence_flag] = (confidenceCounts[row.confidence_flag] ?? 0) + 1;
  }

  return {
    windowYears: PHASE3_WINDOW_YEARS,
    totalScored,
    confidenceCounts,
    leaderboard,
  };
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Returns the Phase 3 summary containing the scored leaderboard.
 *
 * @description
 * Attempts live data (DuckDB CSV query + Parquet count).
 * Falls back to precomputed `phase3_summary.json`.
 * Returns `PHASE3_NOT_READY` when neither source is available.
 *
 * @returns {Promise<ApiResponse<Phase3Summary>>}
 */
export async function getPhase3Summary(): Promise<ApiResponse<Phase3Summary>> {
  // ── Primary: live reads ──────────────────────────────────────────────────
  const hasCsv     = await fileExists(LEADERBOARD_CSV);
  const hasParquet = await fileExists(SCORED_PARQUET);

  if (hasCsv || hasParquet) {
    try {
      const data = await buildLiveSummary();

      logger.info('phase3_summary_retrieved', {
        totalScored: data.totalScored,
        leaderboardSize: data.leaderboard.length,
        source: 'live',
      });

      return { success: true, data };
    } catch (liveErr) {
      logger.warn('phase3_live_read_failed', {
        error: (liveErr as Error).message,
        hint: 'Falling back to phase3_summary.json',
      });
    }
  }

  // ── Fallback: precomputed JSON ────────────────────────────────────────────
  try {
    const raw  = await readFile(SUMMARY_JSON, 'utf-8');
    const data = JSON.parse(raw) as Phase3Summary;

    logger.info('phase3_summary_retrieved', {
      totalScored: data.totalScored,
      source: 'json_fallback',
    });

    return { success: true, data };
  } catch (jsonErr) {
    const isNotFound = (jsonErr as NodeJS.ErrnoException).code === 'ENOENT';

    if (isNotFound) {
      logger.warn('phase3_not_ready', {
        hint: 'Run tools/export_phase3_summary.py after completing the Phase 3 notebook.',
      });
      return {
        success: false,
        error: {
          code: 'PHASE3_NOT_READY',
          message:
            'Phase 3 data not yet available. Complete the Phase 3 notebook and run export_phase3_summary.py.',
        },
      };
    }

    const message = jsonErr instanceof Error ? jsonErr.message : 'Unknown error';
    logger.error('phase3_read_error', { error: message });
    return {
      success: false,
      error: { code: 'PHASE3_READ_ERROR', message },
    };
  }
}
