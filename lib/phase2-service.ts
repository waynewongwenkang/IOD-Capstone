/**
 * @file phase2-service.ts
 * @description Phase 2 summary service — Drivers of Sustained Growth.
 *
 * Data-reading strategy (in priority order):
 *   1. Live mode (DuckDB + CSV) — contract-first, with legacy fallbacks:
 *        data/outputs/phase2/phase2_features_complete.parquet  (preferred; contract
 *                                                               phase2_features.parquet
 *                                                               lacks 3 cols until
 *                                                               notebook is harmonised)
 *        data/outputs/phase2/phase2_coefficients.csv           (contract)
 *          | phase2_model_coefficients.csv                      (legacy alias)
 *        data/outputs/phase2/phase2_performance.csv            (contract)
 *          | phase2_model_performance.csv                       (legacy alias)
 *        data/outputs/phase2/phase2_hypothesis_summary.csv     (contract)
 *          | phase2_hypothesis_tests.csv                        (legacy alias)
 *        data/outputs/phase2/phase2_anchor_results.csv         (contract; no alias)
 *   2. JSON fallback — reads data/outputs/phase2/phase2_summary.json when live
 *      mode is unavailable or fails.
 *
 * @module lib/phase2-service
 *
 * @inputs  data/outputs/phase2/phase2_features_complete.parquet  (primary; contract: phase2_features.parquet)
 *          data/outputs/phase2/phase2_coefficients.csv            (contract) | phase2_model_coefficients.csv (alias)
 *          data/outputs/phase2/phase2_performance.csv             (contract) | phase2_model_performance.csv  (alias)
 *          data/outputs/phase2/phase2_hypothesis_summary.csv      (contract) | phase2_hypothesis_tests.csv   (alias)
 *          data/outputs/phase2/phase2_anchor_results.csv          (contract; no legacy alias)
 *          data/outputs/phase2/phase2_summary.json                (mode 2 fallback)
 * @outputs ApiResponse<Phase2Summary>
 *
 * @assumptions
 * - Run tools/export_phase2_summary.py after the Phase 2 notebook finishes to
 *   produce both the CSV outputs and the JSON fallback.
 * - Phase 2 data files are absent until the notebook has been executed.
 *
 * Leakage prevention: early_* features use only the first EARLY_WINDOW_YEARS
 * of each cluster's history. Target columns (sustained_growth,
 * total_cluster_citations, Y_avg_quality) are post hoc labels and are NOT
 * exposed to Phase 1 or Phase 3 feature inputs via this service.
 */

import { readFile, access } from 'fs/promises';
import path from 'path';

import { logger } from '@/lib/logger';
import type {
  ApiResponse,
  Phase2Summary,
  Phase2ClusterFeature,
  Phase2ModelCoefficient,
  Phase2ModelPerformance,
  Phase2HypothesisTest,
  Phase2HypothesisSummaryRow,
  Phase2AnchorResult,
} from '@/types';

// ── File paths ────────────────────────────────────────────────────────────────

const PHASE2_DIR = path.join(process.cwd(), 'data', 'outputs', 'phase2');
const PHASE2_DB_PATH = path.join(PHASE2_DIR, 'phase2.duckdb');
const SUMMARY_JSON = path.join(PHASE2_DIR, 'phase2_summary.json');
const FEATURES_PARQUET = path.join(PHASE2_DIR, 'phase2_features_complete.parquet');
// Phase 1 outputs (for cluster names)
const PHASE1_DIR = path.join(process.cwd(), 'data', 'outputs', 'phase1');
const PHASE1_NAMES_PARQUET = path.join(PHASE1_DIR, 'cluster_names_v2_tfidf.parquet');
const PHASE1_ASSIGNMENTS_PARQUET = path.join(PHASE1_DIR, 'cluster_assignments.parquet');
const COEFFICIENTS_CSV = path.join(PHASE2_DIR, 'phase2_model_coefficients.csv');
const PERFORMANCE_CSV = path.join(PHASE2_DIR, 'phase2_model_performance.csv');
const HYPOTHESIS_CSV = path.join(PHASE2_DIR, 'phase2_hypothesis_tests.csv');
const MODEL_OUTPUTS_PARQUET = path.join(PHASE2_DIR, 'model_outputs.parquet');

// ── Contract-first file paths (Phase 2 Output Data Contract, March 2026) ─────
// For each dataset the service tries the contract filename first, then falls
// back to the legacy notebook-export alias. `chooseFile()` (below) handles
// resolution and logs which path was actually loaded.
//
// NOTE to notebook author — please harmonise in the next export run:
//   (a) phase2_features.parquet   — add early_quality_percentile,
//       total_cluster_citations, avg_citations_per_patent (currently only in
//       phase2_features_complete.parquet). Until resolved the service preserves
//       the _complete variant as primary for features.
//   (b) phase2_performance.csv    — rename Target→target, Model→model,
//       Metric→metric, Score→value to match the contract schema.
//   (c) predictor_vif.csv         — rename Predictor→feature.
const CONTRACT_FEATURES_PARQUET  = path.join(PHASE2_DIR, 'phase2_features.parquet');
const CONTRACT_COEFFICIENTS_CSV  = path.join(PHASE2_DIR, 'phase2_coefficients.csv');
const CONTRACT_PERFORMANCE_CSV   = path.join(PHASE2_DIR, 'phase2_performance.csv');
const CONTRACT_HYPOTHESIS_SUMMARY = path.join(PHASE2_DIR, 'phase2_hypothesis_summary.csv');
const CONTRACT_ANCHOR_RESULTS    = path.join(PHASE2_DIR, 'phase2_anchor_results.csv');

// ── File helpers ──────────────────────────────────────────────────────────────

async function fileExists(p: string): Promise<boolean> {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

// ── Contract-first file resolver ─────────────────────────────────────────────

interface FileResolution {
  /** Absolute path to the file that was found on disk */
  resolvedPath: string;
  /** Bare filename that was actually loaded */
  resolvedFilename: string;
  /** True when the canonical contract filename was used */
  isContract: boolean;
  /** True when a legacy alias was used instead of the contract name */
  usedAlias: boolean;
}

/**
 * Resolve the best available file for a given dataset.
 * Tries contractPath first; walks through legacyPaths in order.
 * Returns null if no candidate exists on disk.
 * Always logs which path was resolved so ingestion is traceable.
 */
async function chooseFile(
  label: string,
  contractPath: string,
  ...legacyPaths: string[]
): Promise<FileResolution | null> {
  if (await fileExists(contractPath)) {
    const r: FileResolution = {
      resolvedPath: contractPath,
      resolvedFilename: path.basename(contractPath),
      isContract: true,
      usedAlias: false,
    };
    logger.info('phase2_file_resolved', { label, ...r });
    return r;
  }
  for (const legacy of legacyPaths) {
    if (await fileExists(legacy)) {
      const r: FileResolution = {
        resolvedPath: legacy,
        resolvedFilename: path.basename(legacy),
        isContract: false,
        usedAlias: true,
      };
      logger.warn('phase2_file_alias_used', {
        label,
        contractFile: path.basename(contractPath),
        aliasUsed: r.resolvedFilename,
        hint: `Notebook export should produce '${path.basename(contractPath)}'`,
      });
      return r;
    }
  }
  logger.warn('phase2_file_missing', { label, contractFile: path.basename(contractPath) });
  return null;
}

// ── Column normalisation helpers ──────────────────────────────────────────────

/**
 * Tolerant field lookup across multiple candidate column names.
 * Tries each candidate in order (case-insensitive, trimmed).
 * Use wherever the notebook may have exported slightly different column names
 * across versions (e.g. "Feature" vs "predictor", "Coefficient" vs "coef").
 */
function pickField(
  row: Record<string, string>,
  candidates: readonly string[],
  fallback = '',
): string {
  const normalized: Record<string, string> = {};
  for (const [k, v] of Object.entries(row)) {
    normalized[k.toLowerCase().trim()] = v;
  }
  for (const c of candidates) {
    const v = normalized[c.toLowerCase().trim()];
    if (v !== undefined && v !== null) return v;
  }
  return fallback;
}

/**
 * Log a warning listing any expected columns absent from the loaded CSV.
 * Non-fatal — column normalisation continues with available data.
 */
function warnMissingColumns(
  resolvedFilename: string,
  rows: Record<string, string>[],
  expected: readonly string[],
): void {
  if (rows.length === 0) return;
  const actual = Object.keys(rows[0]).map((k) => k.toLowerCase().trim());
  const missing = expected.filter((e) => !actual.includes(e.toLowerCase().trim()));
  if (missing.length > 0) {
    logger.warn('phase2_csv_column_mismatch', {
      file: resolvedFilename,
      detectedColumns: actual,
      missingExpected: missing,
      hint: 'Column normalisation applied — ingestion proceeds with available data.',
    });
  }
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function tryRequireDuckDB(): any | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require('duckdb');
  } catch {
    return null;
  }
}

// ── CSV parser ────────────────────────────────────────────────────────────────

/**
 * Minimal RFC-4180 CSV parser.
 * Handles quoted fields and commas within quotes.
 * Returns an array of objects keyed by the header row.
 */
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
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === ',' && !inQuotes) {
        fields.push(current);
        current = '';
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
    headers.forEach((h, i) => {
      obj[h.trim()] = (values[i] ?? '').trim();
    });
    return obj;
  });
}

// ── DuckDB Parquet query ──────────────────────────────────────────────────────

async function queryFeaturesParquet(): Promise<Phase2ClusterFeature[]> {
  const duckdb = tryRequireDuckDB();
  if (!duckdb) throw new Error('duckdb-not-installed');

  // Prefer the contract file (phase2_features.parquet) — all 12 columns confirmed
  // present after the notebook was updated (March 2026 harmonisation).
  // Falls back to phase2_features_complete.parquet for older exports.
  const featuresResolved = await chooseFile(
    'features_parquet',
    CONTRACT_FEATURES_PARQUET,
    FEATURES_PARQUET,
  );
  if (!featuresResolved) throw new Error('features-parquet-missing');

  const posixPath = featuresResolved.resolvedPath.replace(/\\/g, '/');
  const posixPhase1Names = PHASE1_NAMES_PARQUET.replace(/\\/g, '/');
  const posixPhase1Assign = PHASE1_ASSIGNMENTS_PARQUET.replace(/\\/g, '/');
  // Prefer a pre-initialized DuckDB file (tools/init_phase2_duckdb.py).
  // Fall back to an in-memory DB if the no-arg constructor is not usable
  // in the runtime environment (some duckdb Node builds expect an explicit
  // location). This mirrors the robust pattern used in `phase1-service`.
  const useDbFile = await fileExists(PHASE2_DB_PATH);
  const db = useDbFile
    ? new duckdb.Database(PHASE2_DB_PATH, { access_mode: 'READ_ONLY' })
    : (() => {
        try {
          return new duckdb.Database();
        } catch {
          return new duckdb.Database(':memory:');
        }
      })();
  const conn = db.connect();

  // Attempt to LEFT JOIN human-readable cluster titles from Phase 1 outputs
  // Prefer `cluster_names_v2_tfidf.parquet` if present; otherwise aggregate
  // `cluster_assignments.parquet` to derive one name per cluster.
  let sql: string;
  if (await fileExists(PHASE1_NAMES_PARQUET)) {
    sql = `
      SELECT
        CAST(f.cluster_label            AS INTEGER) AS cluster_label,
        CAST(f.early_scale              AS DOUBLE)  AS early_scale,
        CAST(f.early_growth_slope       AS DOUBLE)  AS early_growth_slope,
        CAST(f.early_acceleration       AS DOUBLE)  AS early_acceleration,
        CAST(f.early_volatility         AS DOUBLE)  AS early_volatility,
        CAST(f.early_quality_z          AS DOUBLE)  AS early_quality_z,
        CAST(f.early_quality_percentile AS DOUBLE) AS early_quality_percentile,
        CAST(f.sustained_growth         AS INTEGER) AS sustained_growth,
        CAST(f.total_cluster_citations  AS DOUBLE)  AS total_cluster_citations,
        CAST(f.avg_citations_per_patent AS DOUBLE)  AS avg_citations_per_patent,
        CAST(f.Y_total_impact           AS DOUBLE)  AS Y_total_impact,
        CAST(f.Y_avg_quality            AS DOUBLE)  AS Y_avg_quality,
        n.cluster_name_v2               AS cluster_name
      FROM read_parquet('${posixPath}') AS f
      LEFT JOIN read_parquet('${posixPhase1Names}') AS n
        ON CAST(f.cluster_label AS INTEGER) = CAST(n.cluster_label AS INTEGER)
      ORDER BY cluster_label`;
  } else if (await fileExists(PHASE1_ASSIGNMENTS_PARQUET)) {
    // Aggregate assignment names to one per cluster
    sql = `
      SELECT
        CAST(f.cluster_label            AS INTEGER) AS cluster_label,
        CAST(f.early_scale              AS DOUBLE)  AS early_scale,
        CAST(f.early_growth_slope       AS DOUBLE)  AS early_growth_slope,
        CAST(f.early_acceleration       AS DOUBLE)  AS early_acceleration,
        CAST(f.early_volatility         AS DOUBLE)  AS early_volatility,
        CAST(f.early_quality_z          AS DOUBLE)  AS early_quality_z,
        CAST(f.early_quality_percentile AS DOUBLE) AS early_quality_percentile,
        CAST(f.sustained_growth         AS INTEGER) AS sustained_growth,
        CAST(f.total_cluster_citations  AS DOUBLE)  AS total_cluster_citations,
        CAST(f.avg_citations_per_patent AS DOUBLE)  AS avg_citations_per_patent,
        CAST(f.Y_total_impact           AS DOUBLE)  AS Y_total_impact,
        CAST(f.Y_avg_quality            AS DOUBLE)  AS Y_avg_quality,
        names.cluster_name              AS cluster_name
      FROM read_parquet('${posixPath}') AS f
      LEFT JOIN (
        SELECT CAST(clusterId AS INTEGER) AS cluster_label, ANY_VALUE(clusterName) AS cluster_name
        FROM read_parquet('${posixPhase1Assign}')
        GROUP BY clusterId
      ) AS names
        ON CAST(f.cluster_label AS INTEGER) = names.cluster_label
      ORDER BY cluster_label`;
  } else {
    sql = `
      SELECT
        CAST(cluster_label          AS INTEGER) AS cluster_label,
        CAST(early_scale            AS DOUBLE)  AS early_scale,
        CAST(early_growth_slope     AS DOUBLE)  AS early_growth_slope,
        CAST(early_acceleration     AS DOUBLE)  AS early_acceleration,
        CAST(early_volatility       AS DOUBLE)  AS early_volatility,
        CAST(early_quality_z        AS DOUBLE)  AS early_quality_z,
        CAST(early_quality_percentile AS DOUBLE) AS early_quality_percentile,
        CAST(sustained_growth       AS INTEGER) AS sustained_growth,
        CAST(total_cluster_citations AS DOUBLE) AS total_cluster_citations,
        CAST(avg_citations_per_patent AS DOUBLE) AS avg_citations_per_patent,
        CAST(Y_total_impact         AS DOUBLE)  AS Y_total_impact,
        CAST(Y_avg_quality          AS DOUBLE)  AS Y_avg_quality
      FROM read_parquet('${posixPath}')
      ORDER BY cluster_label`;
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows: any[] = await new Promise((resolve, reject) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    conn.all(sql, (err: Error | null, r?: any[]) => (err ? reject(err) : resolve(r || [])));
  });

  try { conn.close(); } catch { /* ignore */ }
  try { db.close(); }  catch { /* ignore */ }

  return rows.map((r) => ({
    cluster_label: Number(r.cluster_label),
    early_scale: Number(r.early_scale),
    early_growth_slope: Number(r.early_growth_slope),
    early_acceleration: Number(r.early_acceleration),
    early_volatility: Number(r.early_volatility),
    early_quality_z: Number(r.early_quality_z),
    early_quality_percentile: Number(r.early_quality_percentile ?? 0),
    sustained_growth: Number(r.sustained_growth) as 0 | 1,
    avg_citations_per_patent: Number(r.avg_citations_per_patent ?? 0),
    total_cluster_citations: Number(r.total_cluster_citations ?? 0),
    Y_total_impact: Number(r.Y_total_impact ?? 0),
    Y_avg_quality: Number(r.Y_avg_quality ?? 0),
    // map any joined title field to `cluster_name` for UI consumption
    cluster_name: (r.cluster_name ?? r.clusterName ?? null) as string | null,
  }));
}

/**
 * Optional: read per-cluster model outputs if present. This is deliberately
 * non-fatal — the file may not exist in current exports and callers should
 * treat the result as optional.
 */
async function readModelOutputsParquet(): Promise<Record<string, unknown>[]> {
  const duckdb = tryRequireDuckDB();
  if (!duckdb) return [];
  if (!(await fileExists(MODEL_OUTPUTS_PARQUET))) return [];

  const posixPath = MODEL_OUTPUTS_PARQUET.replace(/\\/g, '/');
  const useDbFile = await fileExists(PHASE2_DB_PATH);
  const db = useDbFile
    ? new duckdb.Database(PHASE2_DB_PATH, { access_mode: 'READ_ONLY' })
    : (() => {
        try {
          return new duckdb.Database();
        } catch {
          return new duckdb.Database(':memory:');
        }
      })();
  const conn = db.connect();
  const sql = `SELECT * FROM read_parquet('${posixPath}') ORDER BY 1`;

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const rows: any[] = await new Promise((resolve, reject) => {
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    conn.all(sql, (err: Error | null, r?: any[]) => (err ? reject(err) : resolve(r || [])));
  });

  try { conn.close(); } catch {}
  try { db.close(); } catch {}
  return rows as Record<string, unknown>[];
}

// ── CSV readers ───────────────────────────────────────────────────────────────

async function readCoefficients(): Promise<Phase2ModelCoefficient[]> {
  const resolved = await chooseFile('coefficients', CONTRACT_COEFFICIENTS_CSV, COEFFICIENTS_CSV);
  if (!resolved) return [];
  const raw = await readFile(resolved.resolvedPath, 'utf-8');
  const rows = parseCsv(raw);
  warnMissingColumns(resolved.resolvedFilename, rows, [
    'feature', 'survival_logit_beta', 'impact_ols_beta', 'quality_ols_beta',
  ]);
  return rows
    .map((r) => {
      const feature = pickField(r, [
        'Feature', 'feature', 'Unnamed: 0', '',
      ]);
      const survival = parseFloat(pickField(r, [
        'Survival_Logit_Beta', 'Survival_Logit_Beta_Std', 'Survival (Sustained Growth)', 'survival', 'beta_survival',
      ], '0'));
      const empire = parseFloat(pickField(r, [
        'Impact_OLS_Beta', 'Impact_OLS_Beta_Std', 'Empire (Total Impact)', 'empire', 'beta_impact',
      ], '0'));
      const diamond = parseFloat(pickField(r, [
        'Quality_OLS_Beta', 'Quality_OLS_Beta_Std', 'Diamond (Future Quality)', 'diamond', 'beta_quality',
      ], '0'));
      return { feature: feature.trim(), survival, empire, diamond };
    })
    .filter((r) => r.feature !== '');
}

async function readPerformance(): Promise<Phase2ModelPerformance[]> {
  const resolved = await chooseFile('performance', CONTRACT_PERFORMANCE_CSV, PERFORMANCE_CSV);
  if (!resolved) return [];
  const raw = await readFile(resolved.resolvedPath, 'utf-8');
  const rows = parseCsv(raw);
  // Schema note: contract expects target/model/metric/value; actual file uses
  // Target/Model/Metric/Score (capitalised). pickField handles both.
  warnMissingColumns(resolved.resolvedFilename, rows, ['model', 'metric', 'value']);
  return rows
    .map((r) => ({
      model: pickField(r, ['Model', 'model']).trim(),
      metric: pickField(r, ['Metric', 'metric']).trim(),
      value: parseFloat(pickField(r, ['Score', 'Value', 'value', 'score'], '0')),
      description: pickField(r, ['Description', 'description', 'Target', 'target']).trim(),
    }))
    .filter((r) => r.model !== '');
}

async function readHypotheses(): Promise<Phase2HypothesisTest[]> {
  // Targets the legacy phase2_hypothesis_tests.csv schema only.
  // For the richer contract schema (stability classification, SNR, CV),
  // see readHypothesisSummary() below.
  if (!(await fileExists(HYPOTHESIS_CSV))) return [];
  const raw = await readFile(HYPOTHESIS_CSV, 'utf-8');
  const rows = parseCsv(raw);
  return rows
    .map((r) => ({
      feature: pickField(r, ['Feature', 'feature', 'predictor', 'Predictor']).trim(),
      coefficient: parseFloat(pickField(r, ['Coefficient', 'coefficient', 'coef', 'beta'], '0')),
      pValue: parseFloat(pickField(r, ['P-Value', 'p_value', 'pvalue', 'pValue'], '1')),
      significance: pickField(r, ['Significance', 'significance'], 'ns').trim(),
      evidence: pickField(r, ['Evidence', 'evidence'], '').trim(),
    }))
    .filter((r) => r.feature !== '');
}

/**
 * Read phase2_hypothesis_summary.csv (contract filename; preferred).
 * Falls back to phase2_hypothesis_tests.csv when the contract file is absent.
 *
 * Produces Phase2HypothesisSummaryRow[] with stable normalised field names
 * regardless of the source file's column naming or casing.
 */
async function readHypothesisSummary(): Promise<Phase2HypothesisSummaryRow[]> {
  const resolved = await chooseFile(
    'hypothesis_summary',
    CONTRACT_HYPOTHESIS_SUMMARY,
    HYPOTHESIS_CSV,
  );
  if (!resolved) return [];
  const raw = await readFile(resolved.resolvedPath, 'utf-8');
  const rows = parseCsv(raw);
  warnMissingColumns(resolved.resolvedFilename, rows, [
    'predictor', 'target', 'coefficient', 'sign', 'classification',
  ]);
  return rows
    .map((r): Phase2HypothesisSummaryRow => ({
      predictor: pickField(r, ['predictor', 'Predictor', 'Feature', 'feature']).trim(),
      target: pickField(r, ['target', 'Target']).trim(),
      coefficient: parseFloat(
        pickField(r, ['coefficient', 'Coefficient', 'coef', 'beta'], '0'),
      ),
      sign: pickField(r, ['sign', 'Sign', 'direction', 'Direction']).trim(),
      classification: pickField(r, [
        'classification', 'Classification', 'significance', 'Significance',
      ]).trim(),
      hypothesis: pickField(r, ['hypothesis', 'Hypothesis']) || undefined,
    }))
    .filter((r) => r.predictor !== '');
}

/**
 * Read phase2_anchor_results.csv — longitudinal coefficient values for every
 * anchor year (1976–2015). No legacy alias exists for this file.
 *
 * Handles both:
 *   Wide format (new, March 2026): anchor_year, predictor, survival_coef, impact_coef, quality_coef
 *   Long format (legacy): anchor_year, predictor, target, coefficient, sign, rank
 *
 * Produces Phase2AnchorResult[] (long format) regardless of source format.
 */
async function readAnchorResults(): Promise<Phase2AnchorResult[]> {
  const resolved = await chooseFile('anchor_results', CONTRACT_ANCHOR_RESULTS);
  if (!resolved) return [];
  const raw = await readFile(resolved.resolvedPath, 'utf-8');
  const rows = parseCsv(raw);
  if (rows.length === 0) return [];

  // Detect format by inspecting first row columns
  const firstRowKeys = Object.keys(rows[0]).map((k) => k.toLowerCase().trim());
  const isWide = firstRowKeys.includes('survival_coef') || firstRowKeys.includes('impact_coef');

  if (isWide) {
    logger.info('phase2_anchor_results_format', { file: resolved.resolvedFilename, format: 'wide', hint: 'survival_coef/impact_coef/quality_coef columns detected' });
    // Wide → expand each row into three long rows (one per target)
    const TARGET_MAP = [
      { col: 'survival_coef', target: 'sustained_growth' },
      { col: 'impact_coef',   target: 'Y_total_impact' },
      { col: 'quality_coef',  target: 'Y_avg_quality' },
    ] as const;

    // We compute rank per anchor_year per target after expanding
    const expanded: Phase2AnchorResult[] = [];
    // Group rows by anchor_year first
    const byYear = new Map<number, Record<string, string>[]>();
    for (const r of rows) {
      const yr = parseInt(pickField(r, ['anchor_year', 'Anchor_Year'], '0'), 10);
      if (!yr) continue;
      if (!byYear.has(yr)) byYear.set(yr, []);
      byYear.get(yr)!.push(r);
    }
    for (const [yr, yearRows] of byYear.entries()) {
      for (const { col, target } of TARGET_MAP) {
        // Rank by |coef| descending for this year × target
        const withCoef = yearRows
          .map((r) => ({ r, coef: parseFloat(pickField(r, [col], '0')) }))
          .filter(({ coef }) => !isNaN(coef));
        withCoef.sort((a, b) => Math.abs(b.coef) - Math.abs(a.coef));
        withCoef.forEach(({ r, coef }, idx) => {
          expanded.push({
            anchor_year: yr,
            predictor: pickField(r, ['predictor', 'Predictor', 'feature', 'Feature']).trim(),
            target,
            coefficient: coef,
            sign: coef >= 0 ? 'positive' : 'negative',
            rank: idx + 1,
          });
        });
      }
    }
    return expanded.filter((r) => r.predictor !== '' && r.anchor_year > 0);
  }

  // Long format (legacy)
  warnMissingColumns(resolved.resolvedFilename, rows, [
    'anchor_year', 'predictor', 'target', 'coefficient', 'sign', 'rank',
  ]);
  return rows
    .map((r): Phase2AnchorResult => ({
      anchor_year: parseInt(
        pickField(r, ['anchor_year', 'Anchor_Year', 'anchorYear', 'year', 'Year'], '0'),
        10,
      ),
      predictor: pickField(r, ['predictor', 'Predictor', 'feature', 'Feature']).trim(),
      target: pickField(r, ['target', 'Target']).trim(),
      coefficient: parseFloat(
        pickField(r, ['coefficient', 'Coefficient', 'coef', 'beta'], '0'),
      ),
      sign: pickField(r, ['sign', 'Sign', 'direction', 'Direction']).trim(),
      rank: parseInt(pickField(r, ['rank', 'Rank'], '0'), 10),
    }))
    .filter((r) => r.predictor !== '' && r.anchor_year > 0);
}

// ── Assemble summary ──────────────────────────────────────────────────────────

async function buildLiveSummary(): Promise<Phase2Summary> {
  const [
    features,
    modelCoefficients,
    modelPerformance,
    hypothesisTests,
    hypothesisSummary,
    anchorResults,
  ] = await Promise.all([
    queryFeaturesParquet().catch((err) => {
      logger.warn('phase2_duckdb_features_failed', { error: (err as Error).message });
      return [] as Phase2ClusterFeature[];
    }),
    readCoefficients(),
    readPerformance(),
    readHypotheses(),
    readHypothesisSummary(),
    readAnchorResults(),
  ]);

  // If DuckDB returned no features (native module unavailable or query failed),
  // throw so the caller can fall back to the JSON summary which has real data.
  if (features.length === 0) {
    throw new Error('duckdb-features-empty: falling back to json');
  }

  const sustainedCount = features.filter((f) => f.sustained_growth === 1).length;
  const notSustainedCount = features.filter((f) => f.sustained_growth === 0).length;

  // Derive hypothesis support from evidence column
  // H1 — Citation Influence: early_scale feature
  // H2 — Early Signal: early_growth_slope feature
  const h1Supported = hypothesisTests.some(
    (t) => t.feature === 'early_scale' && t.evidence.toLowerCase().startsWith('reject'),
  );
  const h2Supported = hypothesisTests.some(
    (t) => t.feature === 'early_growth_slope' && t.evidence.toLowerCase().startsWith('reject'),
  );

  return {
    windowYears: 3, // features are computed using Years 0–2 (3 years)
    totalClusters: features.length,
    sustainedCount,
    notSustainedCount,
    h1Supported,
    h2Supported,
    features,
    modelCoefficients,
    modelPerformance,
    hypothesisTests,
    hypothesisSummary,
    anchorResults,
  };
}

// ── Public API ────────────────────────────────────────────────────────────────

/**
 * Returns the Phase 2 summary combining all four data sources.
 *
 * @description
 * Attempts to read data live (DuckDB for Parquet + direct file reads for CSVs).
 * Falls back to the pre-generated phase2_summary.json when live mode fails.
 * Returns `PHASE2_NOT_READY` when neither source is available, allowing callers
 * to render a pending state without crashing.
 *
 * @returns {Promise<ApiResponse<Phase2Summary>>}
 */
export async function getPhase2Summary(): Promise<ApiResponse<Phase2Summary>> {
  // ── Primary: live DuckDB + CSV reads ─────────────────────────────────────
  const hasParquet = (await fileExists(FEATURES_PARQUET)) || (await fileExists(CONTRACT_FEATURES_PARQUET));
  const hasCoeff   = (await fileExists(CONTRACT_COEFFICIENTS_CSV)) || (await fileExists(COEFFICIENTS_CSV));
  const hasPerf    = (await fileExists(CONTRACT_PERFORMANCE_CSV))  || (await fileExists(PERFORMANCE_CSV));
  const hasHyp     = (await fileExists(CONTRACT_HYPOTHESIS_SUMMARY)) || (await fileExists(HYPOTHESIS_CSV));
  const hasAnchor  =  await fileExists(CONTRACT_ANCHOR_RESULTS);
  const anyLiveFile = hasParquet || hasCoeff || hasPerf || hasHyp || hasAnchor;

  if (anyLiveFile) {
    try {
      const data = await buildLiveSummary();

      logger.info('phase2_summary_retrieved', {
        totalClusters: data.totalClusters,
        sustainedCount: data.sustainedCount,
        coefficients: data.modelCoefficients.length,
        hypothesisSummaryRows: data.hypothesisSummary?.length ?? 0,
        anchorResultRows: data.anchorResults?.length ?? 0,
        source: 'live',
      });

      // Expose the source inside the returned `data` object so callers can
      // distinguish live vs fallback programmatically without changing any
      // existing field names or behaviour.
      // Keep the Phase2Summary type intact by asserting the augmented shape.
      return {
        success: true,
        data: { ...(data as unknown as Record<string, unknown>), source: 'live' } as unknown as typeof data,
      };
    } catch (liveErr) {
      logger.warn('phase2_live_read_failed', {
        error: (liveErr as Error).message,
        hint: 'Falling back to phase2_summary.json',
      });
    }
  }

  // ── Fallback: pre-generated JSON ──────────────────────────────────────────
  try {
    const raw = await readFile(SUMMARY_JSON, 'utf-8');
    const data = JSON.parse(raw) as Phase2Summary;

    logger.info('phase2_summary_retrieved', {
      totalClusters: data.totalClusters,
      source: 'json_fallback',
    });

    return {
      success: true,
      data: { ...(data as unknown as Record<string, unknown>), source: 'json_fallback' } as unknown as typeof data,
    };
  } catch (jsonErr) {
    const isNotFound = (jsonErr as NodeJS.ErrnoException).code === 'ENOENT';

    if (isNotFound) {
      logger.warn('phase2_not_ready', {
        hint: 'Run tools/export_phase2_summary.py after completing the Phase 2 notebook.',
      });
      return {
        success: false,
        error: {
          code: 'PHASE2_NOT_READY',
          message: 'Phase 2 data not yet available. Complete the Phase 2 notebook and run export_phase2_summary.py.',
        },
      };
    }

    const message = jsonErr instanceof Error ? jsonErr.message : 'Unknown error';
    logger.error('phase2_read_error', { error: message });
    return {
      success: false,
      error: { code: 'PHASE2_READ_ERROR', message },
    };
  }
}
