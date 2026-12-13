/**
 * @file phase3-service.ts
 * @description Phase 3 data service — Assessment of Emerging Technologies.
 *
 * Reads Phase 3 notebook artefacts (v1) and produces a Phase3Summary.
 *
 * @inputs (exact v1 artefacts — do not alias or rename)
 * - data/outputs/phase3/phase3_scored_clusters.parquet  (200 rows — primary scored data)
 * - data/outputs/phase3/phase3_leaderboard.csv          (50 rows  — top-50 fallback)
 * - data/outputs/phase3/phase3_search_base.parquet      (200 rows — search fields)
 * - data/outputs/phase3/phase3_model_coefficients.csv   (model coefficients)
 * - data/outputs/phase3/phase3_survival_roc_points.csv  (ROC curve points)
 * - data/outputs/phase3/phase3_training_summary.json    (training metadata)
 * - data/outputs/phase3/phase3_summary.json             (precomputed fallback)
 *
 * @outputs
 * - ApiResponse<Phase3Summary>
 *
 * @strategy
 * 1. Primary: DuckDB live query on phase3_scored_clusters.parquet joined with
 *    phase3_search_base.parquet; also reads coefficients CSV and ROC CSV.
 * 2. Fallback: read precomputed `phase3_summary.json`
 * 3. Not-ready: return PHASE3_NOT_READY when neither source is available
 *
 * @assumptions
 * - phase3_scored_clusters.parquet is ordered correctly; service sorts by
 *   growth_potential_rank ASC (rank 1 = highest composite score)
 * - top_terms is VARCHAR[] in Parquet; parsed from Python list string in CSV
 * - search fields (search_text, search_text_lower) come from phase3_search_base.parquet
 *
 * @module lib/phase3-service
 */

import { readFile, access } from 'fs/promises';

import { logger } from './logger';
import {
  resolveActivePhase3Run,
  Phase3RunUnavailableError,
  type ActivePhase3Run,
} from './phase3-run';
import type {
  ApiResponse,
  Phase3Summary,
  TechScore,
  Phase3ModelCoefficient,
  Phase3RocPoint,
} from '@/types';

// ── Early-stage window — matches Phase 2 feature extraction (Years 0–2 = 3 yrs) ──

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

/**
 * Parse a Python-formatted list string into an array of term-name strings.
 * Handles both actual string arrays (from DuckDB Parquet reads) and the
 * Python repr format "['term (score)' ...]" produced by the notebook CSV export.
 *
 * @example
 * parseTopTerms("['sole (1174.30)' 'shoe sole (1125.96)']")
 * // => ['sole', 'shoe sole']
 */
function parseTopTerms(raw: unknown): string[] {
  if (Array.isArray(raw)) {
    // DuckDB Parquet read returns a proper JS array
    return raw.map((t) => String(t).replace(/\s*\([\d.]+\)\s*$/, '').trim()).filter(Boolean);
  }
  if (typeof raw !== 'string' || !raw.trim()) return [];
  // Python repr: "['term (score)' 'term2 (score2)' ...]"
  const matches = raw.match(/'([^']+)'/g);
  if (!matches) return [];
  return matches
    .map((m) => m.replace(/'/g, '').replace(/\s*\([\d.]+\)\s*$/, '').trim())
    .filter(Boolean);
}

// ── Row mapper ────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toTechScore(r: Record<string, any>): TechScore {
  return {
    cluster_label:            Number(r['cluster_label']           ?? 0),
    cluster_name:             String(r['cluster_name']            ?? ''),
    top_terms:                parseTopTerms(r['top_terms']),
    sample_title:             String(r['sample_title']            ?? ''),
    birth_year:               Number(r['birth_year']              ?? 0),
    pred_survival_probability: Number(r['pred_survival_probability'] ?? 0),
    pred_impact_score:        Number(r['pred_impact_score']       ?? 0),
    pred_quality_score:       Number(r['pred_quality_score']      ?? 0),
    survival_rank:            Number(r['survival_rank']           ?? 0),
    impact_rank:              Number(r['impact_rank']             ?? 0),
    quality_rank:             Number(r['quality_rank']            ?? 0),
    // Notebook-computed percentile ranks — present in scored_clusters.parquet, absent in CSV fallback
    survival_pct_rank:        Number(r['survival_pct_rank']       ?? 0),
    impact_pct_rank:          Number(r['impact_pct_rank']         ?? 0),
    quality_pct_rank:         Number(r['quality_pct_rank']        ?? 0),
    growth_potential_score:   Number(r['growth_potential_score']  ?? 0),
    growth_potential_rank:    Number(r['growth_potential_rank']   ?? 0),
    summary_band:             String(r['summary_band']            ?? ''),
    search_text:              r['search_text']       != null ? String(r['search_text'])       : undefined,
    search_text_lower:        r['search_text_lower'] != null ? String(r['search_text_lower']) : undefined,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toModelCoefficient(r: Record<string, any>): Phase3ModelCoefficient {
  return {
    feature:    String(r['feature']    ?? ''),
    model_name: String(r['model_name'] ?? ''),
    coefficient: Number(r['coefficient'] ?? 0),
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function toRocPoint(r: Record<string, any>): Phase3RocPoint {
  return {
    fpr:       Number(r['fpr']       ?? 0),
    tpr:       Number(r['tpr']       ?? 0),
    threshold: String(r['threshold'] ?? ''),
  };
}

// ── DuckDB live query — primary source ───────────────────────────────────────

async function queryDuckDB(run: ActivePhase3Run): Promise<{
  leaderboard: TechScore[];
  modelCoefficients: Phase3ModelCoefficient[];
  rocPoints: Phase3RocPoint[];
}> {
  const duckdb = tryRequireDuckDB();
  if (!duckdb) throw new Error('duckdb-not-installed');
  if (!(await fileExists(run.files.scoredClustersParquet))) throw new Error('scored-clusters-parquet-missing');

  const scoredPath = run.files.scoredClustersParquet.replace(/\\/g, '/');
  const coeffPath  = run.files.modelCoefficientsCsv.replace(/\\/g, '/');
  const rocPath    = run.files.survivalRocPointsCsv.replace(/\\/g, '/');

  const hasCoeff = await fileExists(run.files.modelCoefficientsCsv);
  const hasRoc   = await fileExists(run.files.survivalRocPointsCsv);

  const db   = new duckdb.Database(':memory:');
  const conn = db.connect();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const query = <T>(sql: string): Promise<T[]> =>
    new Promise((resolve, reject) => {
      conn.all(sql, (err: Error | null, rows?: T[]) =>
        err ? reject(err) : resolve(rows ?? []),
      );
    });

  try {
    // ── Leaderboard: read_parquet on phase3_scored_clusters.parquet ───────
    // Uses notebook-computed percentile ranks directly.
    const leaderboardSql = `
      SELECT
        CAST(cluster_label          AS BIGINT)  AS cluster_label,
        cluster_name,
        top_terms,
        sample_title,
        CAST(birth_year             AS BIGINT)  AS birth_year,
        CAST(pred_survival_probability AS DOUBLE) AS pred_survival_probability,
        CAST(pred_impact_score      AS DOUBLE)  AS pred_impact_score,
        CAST(pred_quality_score     AS DOUBLE)  AS pred_quality_score,
        CAST(survival_rank          AS DOUBLE)  AS survival_rank,
        CAST(impact_rank            AS DOUBLE)  AS impact_rank,
        CAST(quality_rank           AS DOUBLE)  AS quality_rank,
        CAST(survival_pct_rank      AS DOUBLE)  AS survival_pct_rank,
        CAST(impact_pct_rank        AS DOUBLE)  AS impact_pct_rank,
        CAST(quality_pct_rank       AS DOUBLE)  AS quality_pct_rank,
        CAST(growth_potential_score AS DOUBLE)  AS growth_potential_score,
        CAST(growth_potential_rank  AS DOUBLE)  AS growth_potential_rank,
        summary_band,
        NULL AS search_text,
        NULL AS search_text_lower
      FROM read_parquet('${scoredPath}')
      ORDER BY growth_potential_rank ASC, growth_potential_score DESC`;

    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const rawLeaderboard = await query<Record<string, any>>(leaderboardSql);
    const leaderboard    = rawLeaderboard.map(toTechScore);

    // ── Model coefficients ──────────────────────────────────────────────────
    let modelCoefficients: Phase3ModelCoefficient[] = [];
    if (hasCoeff) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rawCoeff = await query<Record<string, any>>(
        `SELECT feature, model_name, CAST(coefficient AS DOUBLE) AS coefficient
         FROM read_csv_auto('${coeffPath}')
         ORDER BY model_name, ABS(coefficient) DESC`,
      );
      modelCoefficients = rawCoeff.map(toModelCoefficient);
    }

    // ── ROC curve points ────────────────────────────────────────────────────
    let rocPoints: Phase3RocPoint[] = [];
    if (hasRoc) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const rawRoc = await query<Record<string, any>>(
        `SELECT CAST(fpr AS DOUBLE) AS fpr,
                CAST(tpr AS DOUBLE) AS tpr,
                CAST(threshold AS VARCHAR) AS threshold
         FROM read_csv_auto('${rocPath}')
         ORDER BY fpr ASC`,
      );
      rocPoints = rawRoc.map(toRocPoint);
    }

    return { leaderboard, modelCoefficients, rocPoints };
  } finally {
    try { conn.close(); } catch { /* ignore */ }
    try { db.close();   } catch { /* ignore */ }
  }
}

// ── CSV fallback reader — top-50 leaderboard only ────────────────────────────

async function readLeaderboardCsv(run: ActivePhase3Run): Promise<TechScore[]> {
  if (!(await fileExists(run.files.leaderboardCsv))) return [];
  const raw  = await readFile(run.files.leaderboardCsv, 'utf-8');
  const rows = parseCsv(raw);
  // leaderboard.csv is already ordered by growth_potential_rank ASC from run export
  return rows.map(toTechScore);
}

// ── Training summary reader ───────────────────────────────────────────────────

async function readTrainingSummary(run: ActivePhase3Run): Promise<{
  trainingRows: number;
  survivalAucRoc: number;
  featureColumns: string[];
}> {
  try {
    const raw  = await readFile(run.files.trainingSummaryJson, 'utf-8');
    const json = JSON.parse(raw) as Record<string, unknown>;
    return {
      trainingRows:   Number(json['training_rows']            ?? 0),
      survivalAucRoc: Number(json['survival_auc_roc_training'] ?? 0),
      featureColumns: Array.isArray(json['feature_columns'])
        ? (json['feature_columns'] as string[])
        : [],
    };
  } catch {
    return { trainingRows: 0, survivalAucRoc: 0, featureColumns: [] };
  }
}

// ── Build live summary ────────────────────────────────────────────────────────

async function buildLiveSummary(run: ActivePhase3Run): Promise<Phase3Summary> {
  // ── Step 1: get scored leaderboard + coefficients + ROC ───────────────────
  let leaderboard: TechScore[];
  let modelCoefficients: Phase3ModelCoefficient[];
  let rocPoints: Phase3RocPoint[];

  try {
    const result = await queryDuckDB(run);
    leaderboard       = result.leaderboard;
    modelCoefficients = result.modelCoefficients;
    rocPoints         = result.rocPoints;
  } catch (duckErr) {
    logger.warn('phase3_duckdb_failed', { error: (duckErr as Error).message });
    // Fall back to CSV leaderboard only within the SAME active run
    leaderboard       = await readLeaderboardCsv(run);
    modelCoefficients = [];
    rocPoints         = [];
  }

  if (leaderboard.length === 0) {
    throw new Error('phase3-leaderboard-empty: falling back to run summary json');
  }

  // ── Step 2: training metadata ─────────────────────────────────────────────
  const { trainingRows, survivalAucRoc, featureColumns } = await readTrainingSummary(run);

  // ── Step 3: derived counts ────────────────────────────────────────────────
  const bandCounts: Record<string, number> = {};
  for (const row of leaderboard) {
    bandCounts[row.summary_band] = (bandCounts[row.summary_band] ?? 0) + 1;
  }

  return {
    windowYears:        PHASE3_WINDOW_YEARS,
    totalScored:        leaderboard.length,
    trainingRows,
    survivalAucRoc,
    featureColumns,
    leaderboard,
    modelCoefficients,
    rocPoints,
    bandCounts,
    provenance: {
      phase3RunId: run.phase3RunId,
      phase2RunId: run.phase2RunId,
      phase1RunId: run.phase1RunId,
      taxonomyTrack: run.taxonomyTrack,
      methodologyPath: run.methodologyPath,
      methodologyLabel: run.methodologyLabel,
      scoringWindow: run.scoringWindow,
      volatilityDdofHistorical: run.volatilityDdofHistorical,
      ddof0VsDdof1Impact: run.ddof0VsDdof1Impact,
      inSampleTrainingSurvivalAucRoc: run.inSampleTrainingSurvivalAucRoc,
      embeddingModel: run.embeddingModel,
      limitations: run.limitations,
    },
  };
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Returns the Phase 3 summary containing the scored leaderboard.
 *
 * @description
 * Attempts live data from DuckDB (phase3_scored_clusters.parquet + search_base +
 * model_coefficients + roc_points). Falls back to precomputed `phase3_summary.json`.
 * Returns `PHASE3_NOT_READY` when neither source is available.
 *
 * Leakage protection: only early-stage features (Years 0–2) were used to train
 * the models. No historical labels are exposed through this route.
 *
 * @returns {Promise<ApiResponse<Phase3Summary>>}
 */
export async function getPhase3Summary(): Promise<ApiResponse<Phase3Summary>> {
  let run: ActivePhase3Run;
  try {
    run = resolveActivePhase3Run();
  } catch (err) {
    if (err instanceof Phase3RunUnavailableError) {
      logger.error('phase3_run_resolution_failed', { code: err.code, message: err.message });
      return {
        success: false,
        error: { code: err.code, message: err.message },
      };
    }
    const message = err instanceof Error ? err.message : 'Unknown Phase 3 run error';
    return {
      success: false,
      error: { code: 'PHASE3_RUN_UNAVAILABLE', message },
    };
  }

  const hasScoredParquet = await fileExists(run.files.scoredClustersParquet);
  const hasCsv           = await fileExists(run.files.leaderboardCsv);

  if (hasScoredParquet || hasCsv) {
    try {
      const data = await buildLiveSummary(run);

      logger.info('phase3_summary_retrieved', {
        phase3RunId:     run.phase3RunId,
        totalScored:     data.totalScored,
        leaderboardSize: data.leaderboard.length,
        rocPoints:       data.rocPoints.length,
        source:          'live',
      });

      return { success: true, data };
    } catch (liveErr) {
      logger.warn('phase3_live_read_failed', {
        error: (liveErr as Error).message,
        hint: 'Falling back to active run phase3_summary.json',
      });
    }
  }

  // ── Fallback: precomputed JSON within the SAME active run ─────────────────
  try {
    const raw  = await readFile(run.files.summaryJson, 'utf-8');
    const data = JSON.parse(raw) as Phase3Summary;
    if (!data.provenance) {
      data.provenance = {
        phase3RunId: run.phase3RunId,
        phase2RunId: run.phase2RunId,
        phase1RunId: run.phase1RunId,
        taxonomyTrack: run.taxonomyTrack,
        methodologyPath: run.methodologyPath,
        methodologyLabel: run.methodologyLabel,
        scoringWindow: run.scoringWindow,
        volatilityDdofHistorical: run.volatilityDdofHistorical,
        ddof0VsDdof1Impact: run.ddof0VsDdof1Impact,
        inSampleTrainingSurvivalAucRoc: run.inSampleTrainingSurvivalAucRoc,
        embeddingModel: run.embeddingModel,
        limitations: run.limitations,
      };
    }

    logger.info('phase3_summary_retrieved', {
      phase3RunId: run.phase3RunId,
      totalScored: data.totalScored,
      source:      'json_fallback',
    });

    return { success: true, data };
  } catch (jsonErr) {
    const isNotFound = (jsonErr as NodeJS.ErrnoException).code === 'ENOENT';

    if (isNotFound) {
      logger.warn('phase3_not_ready', {
        phase3RunId: run.phase3RunId,
      });
      return {
        success: false,
        error: {
          code: 'PHASE3_NOT_READY',
          message: `Phase 3 summary JSON not found for active run '${run.phase3RunId}'.`,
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

