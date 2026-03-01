/**
 * @file phase2-service.ts
 * @description Phase 2 summary service — Drivers of Sustained Growth.
 *
 * Data-reading strategy (in priority order):
 *   1. Live mode (DuckDB + CSV) — reads:
 *        data/outputs/phase2/phase2_features_complete.parquet  (via DuckDB read_parquet)
 *        data/outputs/phase2/phase2_model_coefficients.csv     (direct file read)
 *        data/outputs/phase2/phase2_model_performance.csv      (direct file read)
 *        data/outputs/phase2/phase2_hypothesis_tests.csv       (direct file read)
 *   2. JSON fallback — reads data/outputs/phase2/phase2_summary.json when live
 *      mode is unavailable or fails.
 *
 * @module lib/phase2-service
 *
 * @inputs  data/outputs/phase2/phase2_features_complete.parquet  (mode 1)
 *          data/outputs/phase2/phase2_model_coefficients.csv      (mode 1)
 *          data/outputs/phase2/phase2_model_performance.csv       (mode 1)
 *          data/outputs/phase2/phase2_hypothesis_tests.csv        (mode 1)
 *          data/outputs/phase2/phase2_summary.json                (mode 2)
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
} from '@/types';

// ── File paths ────────────────────────────────────────────────────────────────

const PHASE2_DIR = path.join(process.cwd(), 'data', 'outputs', 'phase2');
const SUMMARY_JSON = path.join(PHASE2_DIR, 'phase2_summary.json');
const FEATURES_PARQUET = path.join(PHASE2_DIR, 'phase2_features_complete.parquet');
const COEFFICIENTS_CSV = path.join(PHASE2_DIR, 'phase2_model_coefficients.csv');
const PERFORMANCE_CSV = path.join(PHASE2_DIR, 'phase2_model_performance.csv');
const HYPOTHESIS_CSV = path.join(PHASE2_DIR, 'phase2_hypothesis_tests.csv');

// ── File helpers ──────────────────────────────────────────────────────────────

async function fileExists(p: string): Promise<boolean> {
  try {
    await access(p);
    return true;
  } catch {
    return false;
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
  if (!(await fileExists(FEATURES_PARQUET))) throw new Error('features-parquet-missing');

  const posixPath = FEATURES_PARQUET.replace(/\\/g, '/');
  const db = new duckdb.Database();
  const conn = db.connect();

  const sql = `
    SELECT
      CAST(cluster_label          AS INTEGER) AS cluster_label,
      CAST(early_scale            AS DOUBLE)  AS early_scale,
      CAST(early_growth_slope     AS DOUBLE)  AS early_growth_slope,
      CAST(early_acceleration     AS DOUBLE)  AS early_acceleration,
      CAST(early_volatility       AS DOUBLE)  AS early_volatility,
      CAST(early_quality_z        AS DOUBLE)  AS early_quality_z,
      CAST(sustained_growth       AS INTEGER) AS sustained_growth,
      CAST(total_cluster_citations AS DOUBLE) AS total_cluster_citations,
      CAST(Y_avg_quality          AS DOUBLE)  AS Y_avg_quality
    FROM read_parquet('${posixPath}')
    ORDER BY cluster_label`;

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
    total_cluster_citations: Number(r.total_cluster_citations),
    Y_total_impact: Number(r.Y_total_impact ?? 0),
    Y_avg_quality: Number(r.Y_avg_quality),
  }));
}

// ── CSV readers ───────────────────────────────────────────────────────────────

async function readCoefficients(): Promise<Phase2ModelCoefficient[]> {
  if (!(await fileExists(COEFFICIENTS_CSV))) return [];
  const raw = await readFile(COEFFICIENTS_CSV, 'utf-8');
  const rows = parseCsv(raw);
  return rows
    .map((r) => {
      // Source column for the feature name may be 'Unnamed: 0', '' (empty first header),
      // 'Feature', or 'feature' depending on how the CSV was exported
      const feature =
        r['Unnamed: 0'] ?? r[''] ?? r['Feature'] ?? r['feature'] ?? '';
      const survival = parseFloat(
        r['Survival (Sustained Growth)'] ?? r['survival'] ?? '0'
      );
      const empire = parseFloat(r['Empire (Total Impact)'] ?? r['empire'] ?? '0');
      const diamond = parseFloat(r['Diamond (Future Quality)'] ?? r['diamond'] ?? '0');
      return { feature: feature.trim(), survival, empire, diamond };
    })
    .filter((r) => r.feature !== '');
}

async function readPerformance(): Promise<Phase2ModelPerformance[]> {
  if (!(await fileExists(PERFORMANCE_CSV))) return [];
  const raw = await readFile(PERFORMANCE_CSV, 'utf-8');
  const rows = parseCsv(raw);
  return rows
    .map((r) => ({
      model: (r['Model'] ?? r['model'] ?? '').trim(),
      metric: (r['Metric'] ?? r['metric'] ?? '').trim(),
      value: parseFloat(r['Value'] ?? r['value'] ?? '0'),
      description: (r['Description'] ?? r['description'] ?? '').trim(),
    }))
    .filter((r) => r.model !== '');
}

async function readHypotheses(): Promise<Phase2HypothesisTest[]> {
  if (!(await fileExists(HYPOTHESIS_CSV))) return [];
  const raw = await readFile(HYPOTHESIS_CSV, 'utf-8');
  const rows = parseCsv(raw);
  return rows
    .map((r) => ({
      feature: (r['Feature'] ?? r['feature'] ?? '').trim(),
      coefficient: parseFloat(r['Coefficient'] ?? r['coefficient'] ?? '0'),
      pValue: parseFloat(r['P-Value'] ?? r['p_value'] ?? r['pvalue'] ?? '1'),
      significance: (r['Significance'] ?? r['significance'] ?? 'ns').trim(),
      evidence: (r['Evidence'] ?? r['evidence'] ?? '').trim(),
    }))
    .filter((r) => r.feature !== '');
}

// ── Assemble summary ──────────────────────────────────────────────────────────

async function buildLiveSummary(): Promise<Phase2Summary> {
  const [features, modelCoefficients, modelPerformance, hypothesisTests] = await Promise.all([
    queryFeaturesParquet().catch((err) => {
      logger.warn('phase2_duckdb_features_failed', { error: (err as Error).message });
      return [] as Phase2ClusterFeature[];
    }),
    readCoefficients(),
    readPerformance(),
    readHypotheses(),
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
  const hasParquet = await fileExists(FEATURES_PARQUET);
  const hasCoeff = await fileExists(COEFFICIENTS_CSV);
  const hasPerf = await fileExists(PERFORMANCE_CSV);
  const hasHyp = await fileExists(HYPOTHESIS_CSV);
  const anyLiveFile = hasParquet || hasCoeff || hasPerf || hasHyp;

  if (anyLiveFile) {
    try {
      const data = await buildLiveSummary();

      logger.info('phase2_summary_retrieved', {
        totalClusters: data.totalClusters,
        sustainedCount: data.sustainedCount,
        coefficients: data.modelCoefficients.length,
        source: 'live',
      });

      return { success: true, data };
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

    return { success: true, data };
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
