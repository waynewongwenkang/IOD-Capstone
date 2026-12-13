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
import {
  resolveActivePhase2Run,
  Phase2RunUnavailableError,
  type ActivePhase2Run,
} from '@/lib/phase2-run';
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

const PHASE1_DUCKDB_PATH = path.join(process.cwd(), 'data', 'projectDuckDB.duckdb');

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

async function queryFeaturesParquet(run: ActivePhase2Run): Promise<Phase2ClusterFeature[]> {
  const duckdb = tryRequireDuckDB();
  if (!duckdb) throw new Error('duckdb-not-installed');

  const featuresResolved = await chooseFile('features_parquet', run.files.featuresParquet);
  if (!featuresResolved) throw new Error('features-parquet-missing');

  const posixPath = featuresResolved.resolvedPath.replace(/\\/g, '/');
  const db = (() => {
    try {
      return new duckdb.Database();
    } catch {
      return new duckdb.Database(':memory:');
    }
  })();
  const conn = db.connect();

  let clusterNamesMap = new Map<number, string>();
  if (await fileExists(PHASE1_DUCKDB_PATH)) {
    try {
      const p1Db = new duckdb.Database(PHASE1_DUCKDB_PATH, { access_mode: 'READ_ONLY' });
      const p1Conn = p1Db.connect();
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const nameRows: any[] = await new Promise((resolve, reject) => {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        p1Conn.all(
          `SELECT CAST(clusterId AS INTEGER) AS id, MIN(clusterName) AS name FROM phase1_cluster_assignments GROUP BY clusterId`,
          (err: Error | null, r?: any[]) => (err ? reject(err) : resolve(r || []))
        );
      });
      for (const nr of nameRows) {
        if (nr.name) clusterNamesMap.set(Number(nr.id), String(nr.name));
      }
      try { p1Conn.close(); } catch { /* ignore */ }
      try { p1Db.close(); } catch { /* ignore */ }
    } catch {
      // non-fatal: fall back to null names
    }
  }

  const sql = `
    SELECT
      CAST(cluster_label          AS INTEGER) AS cluster_label,
      CAST(early_scale            AS DOUBLE)  AS early_scale,
      CAST(early_growth_slope     AS DOUBLE)  AS early_growth_slope,
      CAST(early_acceleration     AS DOUBLE)  AS early_acceleration,
      CAST(early_volatility       AS DOUBLE)  AS early_volatility,
      CAST(early_quality_z        AS DOUBLE)  AS early_quality_z,
      CAST(sustained_growth       AS INTEGER) AS sustained_growth,
      CAST(Y_total_impact         AS DOUBLE)  AS Y_total_impact,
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

  return rows.map((r) => {
    const cid = Number(r.cluster_label);
    return {
      cluster_label: cid,
      early_scale: Number(r.early_scale),
      early_growth_slope: Number(r.early_growth_slope),
      early_acceleration: Number(r.early_acceleration),
      early_volatility: Number(r.early_volatility),
      early_quality_z: Number(r.early_quality_z),
      early_quality_percentile: 0,
      sustained_growth: Number(r.sustained_growth) as 0 | 1,
      avg_citations_per_patent: 0,
      total_cluster_citations: 0,
      Y_total_impact: Number(r.Y_total_impact ?? 0),
      Y_avg_quality: Number(r.Y_avg_quality ?? 0),
      cluster_name: clusterNamesMap.get(cid) ?? null,
    };
  });
}

/**
 * Optional: read per-cluster model outputs if present. This is deliberately
 * non-fatal — the file may not exist in current exports and callers should
 * treat the result as optional.
 */
// (Legacy unused readModelOutputsParquet removed in V1.1)

// ── CSV readers ───────────────────────────────────────────────────────────────

async function readCoefficients(run: ActivePhase2Run): Promise<Phase2ModelCoefficient[]> {
  const resolved = await chooseFile('coefficients', run.files.coefficientsCsv);
  if (!resolved) return [];
  const raw = await readFile(resolved.resolvedPath, 'utf-8');
  const rows = parseCsv(raw);
  return rows
    .map((r) => {
      const feature = pickField(r, ['Feature', 'feature', 'Unnamed: 0', '']);
      const survival = parseFloat(pickField(r, ['Survival_Logit_Beta_Std', 'Survival_Logit_Beta', 'survival'], '0'));
      const empire = parseFloat(pickField(r, ['Impact_OLS_Beta_Std', 'Impact_OLS_Beta', 'empire'], '0'));
      const diamond = parseFloat(pickField(r, ['Quality_OLS_Beta_Std', 'Quality_OLS_Beta', 'diamond'], '0'));
      return { feature: feature.trim(), survival, empire, diamond };
    })
    .filter((r) => r.feature !== '');
}

async function readPerformance(run: ActivePhase2Run): Promise<Phase2ModelPerformance[]> {
  const resolved = await chooseFile('performance', run.files.performanceCsv);
  if (!resolved) return [];
  const raw = await readFile(resolved.resolvedPath, 'utf-8');
  const rows = parseCsv(raw);
  const targetDescMap: Record<string, string> = {
    survival: '80/20 non-temporal split on 1976 baseline anchor (L2 Logistic)',
    impact: '80/20 non-temporal split on 1976 baseline anchor (Ridge regression)',
    quality: '80/20 non-temporal split on 1976 baseline anchor (Ridge regression)',
  };
  return rows
    .map((r) => {
      const target = pickField(r, ['Target', 'target']).trim();
      const rawModel = pickField(r, ['Model', 'model']).trim();
      const metric = pickField(r, ['Metric', 'metric']).trim();
      const value = parseFloat(pickField(r, ['Value', 'value', 'Score', 'score'], '0'));
      const model = target ? `${target} (${rawModel})` : rawModel;
      const description =
        pickField(r, ['Description', 'description']).trim() ||
        targetDescMap[target.toLowerCase()] ||
        target;
      return { model, metric, value, description };
    })
    .filter((r) => r.model !== '');
}

async function readHypotheses(run: ActivePhase2Run): Promise<Phase2HypothesisTest[]> {
  if (!(await fileExists(run.files.focalInferenceCsv))) return [];
  const raw = await readFile(run.files.focalInferenceCsv, 'utf-8');
  const rows = parseCsv(raw);
  return rows
    .map((r) => {
      const feature = pickField(r, ['predictor', 'Feature', 'feature']).trim();
      const coefficient = parseFloat(pickField(r, ['coefficient_raw', 'Coefficient', 'coefficient'], '0'));
      const pValue = parseFloat(pickField(r, ['p_value_two_sided', 'P-Value', 'p_value'], '1'));
      const significance = pValue < 0.01 ? '***' : pValue < 0.05 ? '**' : pValue < 0.1 ? '*' : 'ns';
      const evidence = pValue < 0.05 ? 'Reject H0 (associated)' : 'Fail to Reject H0';
      return { feature, coefficient, pValue, significance, evidence };
    })
    .filter((r) => r.feature !== '');
}

async function readHypothesisSummary(run: ActivePhase2Run): Promise<Phase2HypothesisSummaryRow[]> {
  const resolved = await chooseFile(
    'hypothesis_summary',
    run.files.signalSummaryCsv,
    run.files.hypothesisSummaryCsv,
  );
  if (!resolved) return [];
  const raw = await readFile(resolved.resolvedPath, 'utf-8');
  const rows = parseCsv(raw);
  return rows
    .map((r): Phase2HypothesisSummaryRow => {
      const coef = parseFloat(pickField(r, ['coefficient', 'Coefficient', 'coef', 'beta'], '0'));
      const snrRaw = pickField(r, ['snr', 'SNR'], '');
      const snr = snrRaw !== '' && !Number.isNaN(parseFloat(snrRaw)) ? parseFloat(snrRaw) : undefined;
      return {
        predictor: pickField(r, ['predictor', 'Predictor', 'Feature', 'feature']).trim(),
        target: pickField(r, ['target', 'Target']).trim(),
        coefficient: coef,
        sign: pickField(r, ['sign', 'Sign', 'direction', 'Direction']).trim() || (coef >= 0 ? 'positive' : 'negative'),
        snr,
        classification: pickField(r, ['classification', 'Classification', 'significance', 'Significance']).trim(),
        hypothesis: pickField(r, ['hypothesis', 'Hypothesis']) || undefined,
      };
    })
    .filter((r) => r.predictor !== '');
}

async function readAnchorResults(run: ActivePhase2Run): Promise<Phase2AnchorResult[]> {
  const resolved = await chooseFile('anchor_results', run.files.anchorResultsCsv);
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

async function buildLiveSummary(run: ActivePhase2Run): Promise<Phase2Summary> {
  const [
    features,
    modelCoefficients,
    modelPerformance,
    hypothesisTests,
    hypothesisSummary,
    anchorResults,
  ] = await Promise.all([
    queryFeaturesParquet(run).catch((err) => {
      logger.warn('phase2_duckdb_features_failed', { error: (err as Error).message });
      return [] as Phase2ClusterFeature[];
    }),
    readCoefficients(run),
    readPerformance(run),
    readHypotheses(run),
    readHypothesisSummary(run),
    readAnchorResults(run),
  ]);

  if (features.length === 0) {
    throw new Error('duckdb-features-empty: falling back to active run json');
  }

  const sustainedCount = features.filter((f) => f.sustained_growth === 1).length;
  const notSustainedCount = features.filter((f) => f.sustained_growth === 0).length;

  const h1Supported = hypothesisTests.some(
    (t) => t.feature === 'early_growth_slope' && t.evidence.toLowerCase().startsWith('reject'),
  );
  const h2Supported = hypothesisTests.some(
    (t) => t.feature === 'early_scale' && t.evidence.toLowerCase().startsWith('reject'),
  );

  return {
    windowYears: 3,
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
    taxonomyTrack: run.taxonomyTrack,
    phase1RunId: run.phase1RunId,
    phase2RunId: run.phase2RunId,
    methodologyPath: run.methodologyPath,
    methodologyLabel: run.methodologyLabel,
    inSampleTrainingSurvivalAucRoc: run.inSampleSurvivalAucRoc,
    anchorFailures: run.anchorFailures,
  };
}

export async function getPhase2Summary(): Promise<ApiResponse<Phase2Summary>> {
  let run: ActivePhase2Run;
  try {
    run = resolveActivePhase2Run();
  } catch (err) {
    const code = err instanceof Phase2RunUnavailableError ? err.code : 'PHASE2_RUN_UNAVAILABLE';
    const message = err instanceof Error ? err.message : 'Phase 2 active run unavailable';
    logger.error('phase2_active_run_unavailable', { code, error: message });
    return { success: false, error: { code, message } };
  }

  const hasParquet = await fileExists(run.files.featuresParquet);
  const hasCoeff = await fileExists(run.files.coefficientsCsv);
  const hasPerf = await fileExists(run.files.performanceCsv);
  const hasHyp = (await fileExists(run.files.signalSummaryCsv)) || (await fileExists(run.files.hypothesisSummaryCsv));
  const hasAnchor = await fileExists(run.files.anchorResultsCsv);

  if (hasParquet || hasCoeff || hasPerf || hasHyp || hasAnchor) {
    try {
      const data = await buildLiveSummary(run);

      logger.info('phase2_summary_retrieved', {
        phase2RunId: run.phase2RunId,
        totalClusters: data.totalClusters,
        sustainedCount: data.sustainedCount,
        coefficients: data.modelCoefficients.length,
        hypothesisSummaryRows: data.hypothesisSummary?.length ?? 0,
        anchorResultRows: data.anchorResults?.length ?? 0,
        source: 'live',
      });

      return {
        success: true,
        data: { ...(data as unknown as Record<string, unknown>), source: 'live' } as unknown as typeof data,
      };
    } catch (liveErr) {
      logger.warn('phase2_live_read_failed', {
        phase2RunId: run.phase2RunId,
        error: (liveErr as Error).message,
        hint: 'Falling back to active run phase2_summary.json',
      });
    }
  }

  try {
    const raw = await readFile(run.files.summaryJson, 'utf-8');
    const parsed = JSON.parse(raw) as Phase2Summary;
    const data: Phase2Summary = {
      ...parsed,
      taxonomyTrack: parsed.taxonomyTrack ?? run.taxonomyTrack,
      phase1RunId: parsed.phase1RunId ?? run.phase1RunId,
      phase2RunId: parsed.phase2RunId ?? run.phase2RunId,
      methodologyPath: parsed.methodologyPath ?? run.methodologyPath,
      methodologyLabel: parsed.methodologyLabel ?? run.methodologyLabel,
      inSampleTrainingSurvivalAucRoc: parsed.inSampleTrainingSurvivalAucRoc ?? run.inSampleSurvivalAucRoc,
      anchorFailures: parsed.anchorFailures ?? run.anchorFailures,
    };

    return {
      success: true,
      data: { ...(data as unknown as Record<string, unknown>), source: 'json_fallback' } as unknown as typeof data,
    };
  } catch (jsonErr) {
    const message = jsonErr instanceof Error ? jsonErr.message : 'Unknown error';
    logger.error('phase2_read_error', { phase2RunId: run.phase2RunId, error: message });
    return {
      success: false,
      error: { code: 'PHASE2_RUN_UNAVAILABLE', message },
    };
  }
}
