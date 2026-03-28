/**
 * @file phase2-findings-service.ts
 * @description DuckDB-backed findings service for the Phase 2 Findings table and detail modals.
 * @module lib/phase2-findings-service
 * @created 2026-03-23
 * @modified 2026-03-23
 *
 * @inputs
 * - data/outputs/phase2/phase2.duckdb (preferred when registered views exist)
 * - data/outputs/phase2/phase2_focal_inference.csv
 * - data/outputs/phase2/phase2_coefficients_raw.csv
 * - data/outputs/phase2/phase2_coefficients_standardized.csv
 * - data/outputs/phase2/phase2_performance.csv
 *
 * @outputs
 * - FindingsData: grouped, serializable findings rows with data-driven modal content
 * - Raw artifact/debug helpers for the existing Phase 2 analysis endpoint
 *
 * @assumptions
 * - The persistent DuckDB file may already expose `p2_focal_inference`, `p2_coefficients_raw`,
 *   `p2_coefficients_std`, and `p2_performance` views.
 * - When those views are absent, the same CSV exports can be queried through DuckDB via
 *   `read_csv_auto()` using the Phase 2 outputs folder.
 * - Baseline fit metrics are not materialised in the required exports and are therefore omitted.
 */

import { access, readFile } from 'fs/promises';
import path from 'path';

const PHASE2_DIR = path.join(process.cwd(), 'data', 'outputs', 'phase2');
const PHASE2_DB_PATH = path.join(PHASE2_DIR, 'phase2.duckdb');
const FOCAL_INFERENCE_CSV = path.join(PHASE2_DIR, 'phase2_focal_inference.csv');
const RAW_COEFFICIENTS_CSV = path.join(PHASE2_DIR, 'phase2_coefficients_raw.csv');
const STANDARDIZED_COEFFICIENTS_CSV = path.join(PHASE2_DIR, 'phase2_coefficients_standardized.csv');
const PERFORMANCE_CSV = path.join(PHASE2_DIR, 'phase2_performance.csv');

const READ_WEAK = '#64748b';
const READ_STRONG = '#22c55e';

type TestKey = 'H1' | 'H2' | 'H3';
type BaselineMethod = 'Logit' | 'OLS';
type SupportMethod = 'L2 LogisticRegression' | 'Ridge';
type ReadTone = 'weak' | 'strong';

// Column names as they appear in phase2_coefficients_raw.csv (notebook March 2026):
// OLS models export standardized betas under Beta_Std names; only Logit exports Coef_Raw.
type RawCoefficientColumn =
  | 'Survival_Logit_Coef_Raw'
  | 'Impact_OLS_Beta_Std'    // actual column name in phase2_coefficients_raw.csv
  | 'Quality_OLS_Beta_Std';  // actual column name in phase2_coefficients_raw.csv

type RawPValueColumn =
  | 'Survival_Logit_PValue'
  | 'Impact_OLS_PValue'
  | 'Quality_OLS_PValue';

type StandardizedCoefficientColumn =
  | 'Survival_Logit_Beta_Std'
  | 'Impact_OLS_Beta_Std'
  | 'Quality_OLS_Beta_Std';

export interface FindingsModalBaseline {
  method: BaselineMethod;
  focalSignal: string;
  target: string;
  coefficientRaw: number | null;
  coefficientRawLabel: string;
  stdError: number | null;
  stdErrorLabel: string;
  statistic: number | null;
  statisticLabel: string;
  pValueTwoSided: number | null;
  pValueTwoSidedLabel: string;
  significant95TwoSided: boolean | null;
  significant99TwoSided: boolean | null;
  significanceTag: 'p < 0.01' | 'p < 0.05' | 'ns' | 'n/a';
  significanceRead: string;
  direction: 'Positive' | 'Negative' | 'Uncertain';
  isSignificant: boolean;
  interpretationText: string;
  confidenceExplanation: string;
  confidenceInterval95?: { lower: number | null; upper: number | null; label: string } | null;
  confidenceInterval99?: { lower: number | null; upper: number | null; label: string } | null;
  focalRank: number | null;
  focalMagnitudeLabel: string;
  predictorRows: Array<{
    feature: string;
    coefficient: number | null;
    coefficientLabel: string;
    pValue: number | null;
    pValueLabel: string;
    isFocal: boolean;
    rank: number;
  }>;
  read: string;
  readColor: string;
  interpretation: string;
}

export interface FindingsModalSupport {
  method: SupportMethod;
  coefficientStd: number | null;
  coefficientStdLabel: string;
  focalRank: number | null;
  focalMagnitudeLabel: string;
  predictorRows: Array<{
    feature: string;
    coefficientStd: number | null;
    coefficientStdLabel: string;
    isFocal: boolean;
    rank: number;
  }>;
  performanceMetricName: string;
  performanceMetricValue: number | null;
  performanceMetricValueLabel: string;
  read: string;
  readColor: string;
  interpretation: string;
}

export interface FindingsTestGroup {
  id: TestKey;
  testName: string;
  color: string;
  focalSignal: string;
  target: string;
  baseline: FindingsModalBaseline & {
    tableMethodLabel: BaselineMethod;
  };
  support: FindingsModalSupport & {
    tableMethodLabel: string;
  };
}

export interface FindingsData {
  tests: FindingsTestGroup[];
  loadedAt: string;
  live: boolean;
}

interface RawCoefficientRow {
  Feature: string;
  Survival_Logit_Coef_Raw?: number | null;
  Survival_Logit_PValue?: number | null;
  /** OLS beta (standardized) — column name in notebook output is Impact_OLS_Beta_Std */
  Impact_OLS_Beta_Std?: number | null;
  Impact_OLS_PValue?: number | null;
  /** OLS beta (standardized) — column name in notebook output is Quality_OLS_Beta_Std */
  Quality_OLS_Beta_Std?: number | null;
  Quality_OLS_PValue?: number | null;
}

interface StandardizedCoefficientRow {
  Feature: string;
  Survival_Logit_Beta_Std?: number | null;
  Impact_OLS_Beta_Std?: number | null;
  Quality_OLS_Beta_Std?: number | null;
}

interface PerformanceRow {
  target: string;
  model: string;
  metric: string;
  value: number;
}

interface FocalInferenceRow {
  test_id: TestKey;
  test_name: string;
  predictor: string;
  target: string;
  baseline_method: BaselineMethod;
  coefficient_raw: number | null;
  std_error: number | null;
  statistic: number | null;
  p_value_two_sided: number | null;
  significant_95_two_sided: boolean | null;
  significant_99_two_sided: boolean | null;
  ci95_lower: number | null;
  ci95_upper: number | null;
  ci99_lower: number | null;
  ci99_upper: number | null;
}

type FindingsArtifacts = {
  focalInferenceRows: FocalInferenceRow[];
  rawCoefficientRows: RawCoefficientRow[];
  standardizedCoefficientRows: StandardizedCoefficientRow[];
  performanceRows: PerformanceRow[];
};

type TestConfig = {
  id: TestKey;
  testName: string;
  color: string;
  focalSignal: string;
  target: string;
  baselineMethod: BaselineMethod;
  baselineCoefficientColumn: RawCoefficientColumn;
  baselinePValueColumn: RawPValueColumn;
  supportMethod: SupportMethod;
  supportTableMethodLabel: string;
  supportCoefficientColumn: StandardizedCoefficientColumn;
  performanceTarget: string;
  performanceModel: string;
  performanceMetric: 'ROC-AUC' | 'R2';
};

const TEST_CONFIGS: readonly TestConfig[] = [
  {
    id: 'H1',
    testName: 'Growth vs survival',
    color: '#00E676',
    focalSignal: 'early_growth_slope',
    target: 'sustained_growth',
    baselineMethod: 'Logit',
    baselineCoefficientColumn: 'Survival_Logit_Coef_Raw',
    baselinePValueColumn: 'Survival_Logit_PValue',
    supportMethod: 'L2 LogisticRegression',
    supportTableMethodLabel: 'L2 LogisticRegression + ROC-AUC',
    supportCoefficientColumn: 'Survival_Logit_Beta_Std',
    performanceTarget: 'Survival',
    performanceModel: 'L2_Logistic_Beta',
    performanceMetric: 'ROC-AUC',
  },
  {
    id: 'H2',
    testName: 'Scale vs impact',
    color: '#FFB300',
    focalSignal: 'early_scale',
    target: 'Y_total_impact',
    baselineMethod: 'OLS',
    baselineCoefficientColumn: 'Impact_OLS_Beta_Std',  // actual column name in phase2_coefficients_raw.csv
    baselinePValueColumn: 'Impact_OLS_PValue',
    supportMethod: 'Ridge',
    supportTableMethodLabel: 'Ridge + R²',
    supportCoefficientColumn: 'Impact_OLS_Beta_Std',
    performanceTarget: 'Impact',
    performanceModel: 'Ridge_Beta',
    performanceMetric: 'R2',
  },
  {
    id: 'H3',
    testName: 'Quality vs future quality',
    color: '#29B6F6',
    focalSignal: 'early_quality_z',
    target: 'Y_avg_quality',
    baselineMethod: 'OLS',
    baselineCoefficientColumn: 'Quality_OLS_Beta_Std',  // actual column name in phase2_coefficients_raw.csv
    baselinePValueColumn: 'Quality_OLS_PValue',
    supportMethod: 'Ridge',
    supportTableMethodLabel: 'Ridge + R²',
    supportCoefficientColumn: 'Quality_OLS_Beta_Std',
    performanceTarget: 'Quality',
    performanceModel: 'Ridge_Beta',
    performanceMetric: 'R2',
  },
] as const;

function tryRequireDuckDB(): any | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-var-requires
    return require('duckdb');
  } catch {
    return null;
  }
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await access(filePath);
    return true;
  } catch {
    return false;
  }
}

function normalizeSqlPath(filePath: string): string {
  return filePath.replace(/\\/g, '/').replace(/'/g, "''");
}

function openDuckDBDatabase(duckdb: any, useDbFile: boolean): any {
  if (useDbFile) {
    try {
      return new duckdb.Database(PHASE2_DB_PATH, { access_mode: 'READ_ONLY' });
    } catch {
      // Fall through to in-memory/open default modes.
    }
  }

  try {
    return new duckdb.Database();
  } catch {
    return new duckdb.Database(':memory:');
  }
}

function allRows(conn: any, sql: string): Promise<Record<string, unknown>[]> {
  return new Promise((resolve, reject) => {
    conn.all(sql, (error: Error | null, rows?: Record<string, unknown>[]) => {
      if (error) {
        reject(error);
        return;
      }

      resolve(rows ?? []);
    });
  });
}

async function relationExists(conn: any, relationName: string): Promise<boolean> {
  const escapedName = relationName.replace(/'/g, "''");
  const rows = await allRows(
    conn,
    `SELECT 1 AS present
     FROM information_schema.tables
     WHERE lower(table_name) = lower('${escapedName}')
     LIMIT 1`,
  );

  return rows.length > 0;
}

/**
 * Resolve whether to use a registered DuckDB view or fall back to read_csv_auto.
 *
 * IMPORTANT: The stale-view probe uses a SEPARATE connection (`probeConn`) rather than
 * the shared main `conn`. A Binder Error on a stale view corrupts the connection's
 * internal transaction state in DuckDB's C++ layer — all subsequent queries on that
 * connection return `Invalid Error` / `TransactionContext Error` garbage. By probing
 * on a disposable `probeConn` (and closing it in finally), the main `conn` stays clean
 * and can continue to run the actual data-fetch queries.
 */
async function resolveRelation(
  conn: any,
  db: any,
  relationName: string,
  filePath: string,
): Promise<string> {
  if (await relationExists(conn, relationName)) {
    // Probe using a FRESH, disposable connection to isolate any Binder Error.
    let viewIsUsable = false;
    const probeConn = db.connect();
    try {
      await allRows(probeConn, `SELECT * FROM ${relationName} LIMIT 0`);
      viewIsUsable = true;
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : String(e);
      if (msg.includes('Contents of view were altered') || msg.includes('Binder Error')) {
        console.warn(
          `[phase2-findings] View '${relationName}' schema is stale (${msg.slice(0, 100)}). Falling back to CSV.`,
        );
        // probeConn is now in bad state — it is closed in the finally block below.
        // The main conn is UNAFFECTED because we used probeConn for this probe.
      } else {
        throw e;
      }
    } finally {
      try { probeConn.close(); } catch { /* ignore — probeConn may be in error state */ }
    }
    if (viewIsUsable) return relationName;
  }

  if (await fileExists(filePath)) {
    return `read_csv_auto('${normalizeSqlPath(filePath)}', HEADER=TRUE)`;
  }

  throw new Error(`artifact-missing:${path.basename(filePath)}`);
}

function parseCSV(content: string): Record<string, string>[] {
  const lines = content.trim().split(/\r?\n/);
  if (lines.length < 2) {
    return [];
  }

  const headers = lines[0].split(',').map((header) => header.trim());

  return lines.slice(1).map((line) => {
    const values = line.split(',');
    return Object.fromEntries(headers.map((header, index) => [header, (values[index] ?? '').trim()]));
  });
}

async function readCsvRows(filePath: string): Promise<Record<string, string>[]> {
  const content = await readFile(filePath, 'utf-8');
  return parseCSV(content);
}

function toNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  const parsed = typeof value === 'number' ? value : Number.parseFloat(String(value));
  return Number.isFinite(parsed) ? parsed : null;
}

function toBoolean(value: unknown): boolean | null {
  if (value === null || value === undefined || value === '') {
    return null;
  }

  if (typeof value === 'boolean') {
    return value;
  }

  const normalized = String(value).trim().toLowerCase();
  if (normalized === 'true') return true;
  if (normalized === 'false') return false;
  return null;
}

function formatNumber(value: number | null, digits = 3): string {
  if (value === null) {
    return 'n/a';
  }

  const absolute = Math.abs(value);
  if (absolute !== 0 && (absolute >= 1000 || absolute < 0.001)) {
    return value.toExponential(2);
  }

  return value.toFixed(digits);
}

function formatPValue(value: number | null): string {
  if (value === null) {
    return 'n/a';
  }

  if (value < 0.001) {
    return value.toExponential(2);
  }

  return value.toFixed(3);
}

function metricLabel(metric: string): string {
  return metric === 'R2' ? 'R²' : metric;
}

function significanceTag(pValue: number | null): 'p < 0.01' | 'p < 0.05' | 'ns' | 'n/a' {
  if (pValue === null) {
    return 'n/a';
  }

  if (pValue < 0.01) {
    return 'p < 0.01';
  }

  if (pValue < 0.05) {
    return 'p < 0.05';
  }

  return 'ns';
}

function buildSignificanceRead(focalRow: FocalInferenceRow | undefined): string {
  if (!focalRow) {
    return 'Focal inference is not available from the exported baseline artifact.';
  }

  const twoSided = formatPValue(focalRow.p_value_two_sided);
  const twoSidedLevel = focalRow.significant_99_two_sided
    ? 'significant at both the 95% and 99% levels'
    : focalRow.significant_95_two_sided
      ? 'significant at the 95% level but not the 99% level'
      : 'not significant at the 95% level';

  const parts = [
    `Two-sided p = ${twoSided}.`,
    `The estimate is ${twoSidedLevel}.`,
  ];

  return parts.join(' ');
}

function computeDirection(
  ci95Lower: number | null,
  ci95Upper: number | null,
): 'Positive' | 'Negative' | 'Uncertain' {
  if (ci95Lower !== null && ci95Lower > 0) return 'Positive';
  if (ci95Upper !== null && ci95Upper < 0) return 'Negative';
  return 'Uncertain';
}

function buildInterpretationText(
  testName: string,
  focalRow: FocalInferenceRow | undefined,
  direction: 'Positive' | 'Negative' | 'Uncertain',
  isSignificant: boolean,
): string {
  if (!focalRow) {
    return 'Statistical evidence is not available from the exported baseline artifact.';
  }

  const descriptions: Record<string, string> = {
    'Growth vs survival': 'early growth rate and its association with long-term cluster survival',
    'Scale vs impact': 'early cluster size and its association with total long-term citation impact',
    'Quality vs future quality': 'early patent quality and its association with future average citation quality',
  };
  const desc = descriptions[testName] ?? `the ${testName.toLowerCase()} relationship`;

  const dirText =
    direction === 'Positive'
      ? 'Evidence suggests a positive relationship'
      : direction === 'Negative'
        ? 'Evidence suggests a negative relationship'
        : 'The direction of this relationship is uncertain';

  const sigText = isSignificant
    ? 'a statistically significant association (p < 0.05)'
    : 'an association that does not reach statistical significance (p ≥ 0.05)';

  return `${dirText} between ${desc}, with ${sigText}.`;
}

function buildConfidenceExplanation(ci95Lower: number | null, ci95Upper: number | null): string {
  if (ci95Lower === null || ci95Upper === null) {
    return 'Confidence intervals are not available for this estimate.';
  }

  const ciLabel = `[${formatNumber(ci95Lower)}, ${formatNumber(ci95Upper)}]`;
  const crossesZero = ci95Lower <= 0 && ci95Upper >= 0;

  if (crossesZero) {
    return `The 95% confidence interval ${ciLabel} crosses zero. The direction of this estimate is uncertain — the true effect could be positive, negative, or zero.`;
  }

  if (ci95Lower > 0) {
    return `The 95% confidence interval ${ciLabel} lies entirely above zero. The direction of this estimate is considered reliable.`;
  }

  return `The 95% confidence interval ${ciLabel} lies entirely below zero. The direction of this estimate is considered reliable.`;
}

function magnitudeLabel(value: number | null): string {
  const bucket = coefficientBucket(value);
  if (bucket === 'near zero') return 'near zero';
  if (bucket === 'small') return 'small';
  if (bucket === 'moderate') return 'moderate';
  if (bucket === 'large') return 'large';
  return 'unavailable';
}

function compareRankLabel(rank: number | null, total: number): string {
  if (rank === null || total === 0) {
    return 'unknown rank';
  }

  if (rank === 1) {
    return 'largest coefficient in the model';
  }

  if (rank <= Math.ceil(total / 2)) {
    return `ranked ${rank} of ${total}`;
  }

  return `ranked ${rank} of ${total}`;
}

function buildConfidenceInterval(
  lower: number | null,
  upper: number | null,
): { lower: number | null; upper: number | null; label: string } | null {
  if (lower === null || upper === null) {
    return null;
  }

  return {
    lower,
    upper,
    label: `[${formatNumber(lower)}, ${formatNumber(upper)}]`,
  };
}

function rankRowsByAbsoluteValue<T extends { value: number | null }>(rows: T[]): Array<T & { rank: number }> {
  return rows
    .slice()
    .sort((left, right) => (Math.abs(right.value ?? Number.NEGATIVE_INFINITY) - Math.abs(left.value ?? Number.NEGATIVE_INFINITY)))
    .map((row, index) => ({ ...row, rank: index + 1 }));
}

function classifyBaselineRead(coefficient: number | null, pValue: number | null): { text: string; tone: ReadTone } {
  if (coefficient === null || pValue === null) {
    return { text: 'Artifact unavailable', tone: 'weak' };
  }

  const significant = pValue <= 0.05;
  const magnitude = Math.abs(coefficient);

  if (!significant || magnitude < 0.1) {
    return { text: 'Weak relationship', tone: 'weak' };
  }

  if (coefficient > 0) {
    return { text: 'Strong positive', tone: 'strong' };
  }

  return { text: 'Strong negative', tone: 'weak' };
}

function performanceBucket(metric: string, value: number | null): 'poor' | 'weak' | 'moderate' | 'solid' | 'unavailable' {
  if (value === null) {
    return 'unavailable';
  }

  if (metric === 'ROC-AUC') {
    if (value < 0.7) return 'weak';
    if (value < 0.8) return 'moderate';
    return 'solid';
  }

  if (value < 0) return 'poor';
  if (value < 0.25) return 'weak';
  if (value < 0.6) return 'moderate';
  return 'solid';
}

function coefficientBucket(value: number | null): 'near zero' | 'small' | 'moderate' | 'large' | 'unavailable' {
  if (value === null) {
    return 'unavailable';
  }

  const magnitude = Math.abs(value);
  if (magnitude < 0.05) return 'near zero';
  if (magnitude < 0.15) return 'small';
  if (magnitude < 0.5) return 'moderate';
  return 'large';
}

function readColor(tone: ReadTone): string {
  return tone === 'strong' ? READ_STRONG : READ_WEAK;
}

function buildBaselineContextInterpretation(
  focalRow: FocalInferenceRow | undefined,
  focalRank: number | null,
  totalPredictors: number,
): string {
  if (!focalRow) {
    return 'The baseline coefficient context is unavailable in the exported artifacts.';
  }

  const signText = focalRow.coefficient_raw !== null && focalRow.coefficient_raw > 0
    ? 'positive'
    : focalRow.coefficient_raw !== null && focalRow.coefficient_raw < 0
      ? 'negative'
      : 'zero';
  const relativeMagnitude = magnitudeLabel(focalRow.coefficient_raw);
  const rankText = compareRankLabel(focalRank, totalPredictors);
  const twoSided = formatPValue(focalRow.p_value_two_sided);

  return `The focal coefficient is ${signText}, ${relativeMagnitude}, and ${rankText}. Two-sided p = ${twoSided}.`;
}

function buildSupportRead(
  coefficientStd: number | null,
  performanceMetricName: string,
  performanceMetricValue: number | null,
): { text: string; tone: ReadTone } {
  if (coefficientStd === null || performanceMetricValue === null) {
    return { text: 'Artifact unavailable', tone: 'weak' };
  }

  const coefficientStatus = coefficientBucket(coefficientStd);
  const fitStatus = performanceBucket(performanceMetricName, performanceMetricValue);
  const metricText = `${metricLabel(performanceMetricName)} ${fitStatus}`;

  if (coefficientStatus === 'near zero' || coefficientStatus === 'small') {
    const text = coefficientStatus === 'near zero'
      ? `β_std near zero; ${metricText}`
      : `β_std small; ${metricText}`;
    return { text, tone: 'weak' };
  }

  if (coefficientStd > 0 && (fitStatus === 'solid' || fitStatus === 'moderate')) {
    const prefix = coefficientStatus === 'large' ? 'Large positive β_std' : 'Positive β_std';
    return { text: `${prefix}; ${metricText}`, tone: 'strong' };
  }

  if (coefficientStd < 0) {
    const prefix = coefficientStatus === 'large' ? 'Large negative β_std' : 'Negative β_std';
    return { text: `${prefix}; ${metricText}`, tone: 'weak' };
  }

  return { text: `Positive β_std; ${metricText}`, tone: fitStatus === 'solid' ? 'strong' : 'weak' };
}

function buildSupportInterpretation(
  coefficientStd: number | null,
  performanceMetricName: string,
  performanceMetricValue: number | null,
  focalRank: number | null,
  totalPredictors: number,
): string {
  if (coefficientStd === null || performanceMetricValue === null) {
    return 'The regularized support coefficient or performance metric is unavailable in the exported artifacts.';
  }

  const coefficientStatus = magnitudeLabel(coefficientStd);
  const fitStatus = performanceBucket(performanceMetricName, performanceMetricValue);
  const metricDisplay = `${metricLabel(performanceMetricName)} = ${formatNumber(performanceMetricValue)}`;
  const rankText = compareRankLabel(focalRank, totalPredictors);

  if ((focalRank !== null && focalRank > Math.ceil(totalPredictors / 2)) && (fitStatus === 'solid' || fitStatus === 'moderate')) {
    return `β_std = ${formatNumber(coefficientStd)} is ${coefficientStatus} and ${rankText}; ${metricDisplay} shows the model performs well, but the focal signal is not the dominant driver.`;
  }

  if (fitStatus === 'poor' || fitStatus === 'weak') {
    return `β_std = ${formatNumber(coefficientStd)} is ${coefficientStatus} and ${rankText}; ${metricDisplay} indicates the support model does not provide strong predictive backing.`;
  }

  return `β_std = ${formatNumber(coefficientStd)} is ${coefficientStatus} and ${rankText}; ${metricDisplay} shows the support model strengthens the focal signal story.`;
}

async function loadArtifactsViaDuckDB(): Promise<FindingsArtifacts> {
  const duckdb = tryRequireDuckDB();
  if (!duckdb) {
    throw new Error('duckdb-unavailable');
  }

  const useDbFile = await fileExists(PHASE2_DB_PATH);
  const db = openDuckDBDatabase(duckdb, useDbFile);
  const conn = db.connect();

  try {
    // Resolve each artifact source SEQUENTIALLY — not with Promise.all — to prevent
    // concurrent callback interleaving on the shared conn. Each call uses the main conn
    // only for the safe information_schema.tables check; the stale-view probe runs on
    // a disposable probeConn inside resolveRelation, keeping conn state clean.
    const focalRelation = await resolveRelation(conn, db, 'p2_focal_inference', FOCAL_INFERENCE_CSV);
    const rawRelation = await resolveRelation(conn, db, 'p2_coefficients_raw', RAW_COEFFICIENTS_CSV);
    const standardizedRelation = await resolveRelation(conn, db, 'p2_coefficients_std', STANDARDIZED_COEFFICIENTS_CSV);
    const performanceRelation = await resolveRelation(conn, db, 'p2_performance', PERFORMANCE_CSV);
    console.log('[phase2-findings] Resolved sources:', { focalRelation: focalRelation.slice(0, 60), rawRelation: rawRelation.slice(0, 60), standardizedRelation: standardizedRelation.slice(0, 60), performanceRelation: performanceRelation.slice(0, 60) });

    const focalInferenceRows = (await allRows(
      conn,
      `SELECT test_id,
              test_name,
              predictor,
              target,
              baseline_method,
              CAST(coefficient_raw AS DOUBLE) AS coefficient_raw,
              CAST(std_error AS DOUBLE) AS std_error,
              CAST(statistic AS DOUBLE) AS statistic,
              CAST(p_value_two_sided AS DOUBLE) AS p_value_two_sided,
              significant_95_two_sided,
              significant_99_two_sided,
              CAST(ci95_lower AS DOUBLE) AS ci95_lower,
              CAST(ci95_upper AS DOUBLE) AS ci95_upper,
              CAST(ci99_lower AS DOUBLE) AS ci99_lower,
              CAST(ci99_upper AS DOUBLE) AS ci99_upper
       FROM ${focalRelation}`,
    )).map((row) => ({
      test_id: String(row.test_id) as TestKey,
      test_name: String(row.test_name ?? ''),
      predictor: String(row.predictor ?? ''),
      target: String(row.target ?? ''),
      baseline_method: String(row.baseline_method ?? '') as BaselineMethod,
      coefficient_raw: toNumber(row.coefficient_raw),
      std_error: toNumber(row.std_error),
      statistic: toNumber(row.statistic),
      p_value_two_sided: toNumber(row.p_value_two_sided),
      significant_95_two_sided: toBoolean(row.significant_95_two_sided),
      significant_99_two_sided: toBoolean(row.significant_99_two_sided),
      ci95_lower: toNumber(row.ci95_lower),
      ci95_upper: toNumber(row.ci95_upper),
      ci99_lower: toNumber(row.ci99_lower),
      ci99_upper: toNumber(row.ci99_upper),
    })) as FocalInferenceRow[];

    // Column names reflect the actual phase2_coefficients_raw.csv schema:
    // OLS models export Beta_Std names; only Logit has Coef_Raw.
    const rawCoefficientRows = (await allRows(
      conn,
      `SELECT Feature,
              CAST("Survival_Logit_Coef_Raw" AS DOUBLE) AS Survival_Logit_Coef_Raw,
              CAST("Survival_Logit_PValue"   AS DOUBLE) AS Survival_Logit_PValue,
              CAST("Impact_OLS_Beta_Std"     AS DOUBLE) AS Impact_OLS_Beta_Std,
              CAST("Impact_OLS_PValue"       AS DOUBLE) AS Impact_OLS_PValue,
              CAST("Quality_OLS_Beta_Std"    AS DOUBLE) AS Quality_OLS_Beta_Std,
              CAST("Quality_OLS_PValue"      AS DOUBLE) AS Quality_OLS_PValue
            FROM ${rawRelation}`,
    )) as unknown as RawCoefficientRow[];

    const standardizedCoefficientRows = (await allRows(
      conn,
      `SELECT Feature,
              CAST("Survival_Logit_Beta_Std" AS DOUBLE) AS Survival_Logit_Beta_Std,
              CAST("Impact_OLS_Beta_Std"     AS DOUBLE) AS Impact_OLS_Beta_Std,
              CAST("Quality_OLS_Beta_Std"    AS DOUBLE) AS Quality_OLS_Beta_Std
            FROM ${standardizedRelation}`,
    )) as unknown as StandardizedCoefficientRow[];

    const performanceRows = (await allRows(
      conn,
      `SELECT target,
              model,
              metric,
              CAST(value AS DOUBLE) AS value
       FROM ${performanceRelation}
       WHERE (target = 'Survival' AND model = 'L2_Logistic_Beta' AND metric = 'ROC-AUC')
          OR (target = 'Impact'   AND model = 'Ridge_Beta'       AND metric = 'R2')
          OR (target = 'Quality'  AND model = 'Ridge_Beta'       AND metric = 'R2')`,
    )) as unknown as PerformanceRow[];

    return { focalInferenceRows, rawCoefficientRows, standardizedCoefficientRows, performanceRows };
  } finally {
    try {
      conn.close();
    } catch {
      // ignore
    }

    try {
      db.close();
    } catch {
      // ignore
    }
  }
}

async function loadFindingsArtifacts(): Promise<{ artifacts: FindingsArtifacts; live: boolean }> {
  try {
    const artifacts = await loadArtifactsViaDuckDB();
    // Verification: log exact sources and row counts
    console.log('[phase2-sources] Findings artifacts loaded (live=true):');
    console.log(`  focal_inference rows:        ${artifacts.focalInferenceRows.length} (source: phase2_focal_inference.csv)`);
    console.log(`  raw_coefficient rows:        ${artifacts.rawCoefficientRows.length} (source: phase2_coefficients_raw.csv)`);
    console.log(`  standardized_coef rows:      ${artifacts.standardizedCoefficientRows.length} (source: phase2_coefficients_standardized.csv)`);
    console.log(`  performance rows:            ${artifacts.performanceRows.length} (source: phase2_performance.csv)`);
    if (artifacts.rawCoefficientRows.length > 0) {
      console.log(`  raw_coef columns: ${Object.keys(artifacts.rawCoefficientRows[0]).join(', ')}`);
    }
    return { artifacts, live: true };
  } catch (err) {
    console.error('[phase2-sources] loadArtifactsViaDuckDB failed — returning empty artifacts (live=false):', err instanceof Error ? err.message : err);
    return {
      artifacts: {
        focalInferenceRows: [],
        rawCoefficientRows: [],
        standardizedCoefficientRows: [],
        performanceRows: [],
      },
      live: false,
    };
  }
}

function buildFindingsTestGroup(config: TestConfig, artifacts: FindingsArtifacts): FindingsTestGroup {
  const baselineRankedRows = rankRowsByAbsoluteValue(
    artifacts.rawCoefficientRows.map((row) => ({
      feature: row.Feature,
      value: toNumber(row[config.baselineCoefficientColumn]),
      pValue: toNumber(row[config.baselinePValueColumn]),
      isFocal: row.Feature === config.focalSignal,
    })),
  );
  const supportRankedRows = rankRowsByAbsoluteValue(
    artifacts.standardizedCoefficientRows.map((row) => ({
      feature: row.Feature,
      value: toNumber(row[config.supportCoefficientColumn]),
      isFocal: row.Feature === config.focalSignal,
    })),
  );

  const focalRow = artifacts.focalInferenceRows.find((row) => row.test_id === config.id);
  const standardizedRow = artifacts.standardizedCoefficientRows.find((row) => row.Feature === config.focalSignal);
  const performanceRow = artifacts.performanceRows.find(
    (row) =>
      row.target === config.performanceTarget &&
      row.model === config.performanceModel &&
      row.metric === config.performanceMetric,
  );

  const coefficientRaw = focalRow?.coefficient_raw ?? null;
  const pValueTwoSided = focalRow?.p_value_two_sided ?? null;
  const baselineRead = classifyBaselineRead(coefficientRaw, pValueTwoSided);
  const focalBaselineRank = baselineRankedRows.find((row) => row.isFocal)?.rank ?? null;

  const ci95 = buildConfidenceInterval(focalRow?.ci95_lower ?? null, focalRow?.ci95_upper ?? null);
  const ci99 = buildConfidenceInterval(focalRow?.ci99_lower ?? null, focalRow?.ci99_upper ?? null);
  const significanceRead = buildSignificanceRead(focalRow);

  const direction = computeDirection(focalRow?.ci95_lower ?? null, focalRow?.ci95_upper ?? null);
  const isSignificant = (focalRow?.p_value_two_sided ?? 1) < 0.05;
  const interpretationText = buildInterpretationText(config.testName, focalRow, direction, isSignificant);
  const confidenceExplanation = buildConfidenceExplanation(focalRow?.ci95_lower ?? null, focalRow?.ci95_upper ?? null);

  const coefficientStd = toNumber(standardizedRow?.[config.supportCoefficientColumn]);
  const performanceMetricValue = toNumber(performanceRow?.value);
  const supportRead = buildSupportRead(coefficientStd, config.performanceMetric, performanceMetricValue);
  const focalSupportRank = supportRankedRows.find((row) => row.isFocal)?.rank ?? null;

  return {
    id: config.id,
    testName: config.testName,
    color: config.color,
    focalSignal: config.focalSignal,
    target: config.target,
    baseline: {
      tableMethodLabel: config.baselineMethod,
      method: focalRow?.baseline_method ?? config.baselineMethod,
      focalSignal: focalRow?.predictor ?? config.focalSignal,
      target: focalRow?.target ?? config.target,
      coefficientRaw,
      coefficientRawLabel: formatNumber(coefficientRaw),
      stdError: focalRow?.std_error ?? null,
      stdErrorLabel: formatNumber(focalRow?.std_error ?? null),
      statistic: focalRow?.statistic ?? null,
      statisticLabel: formatNumber(focalRow?.statistic ?? null),
      pValueTwoSided,
      pValueTwoSidedLabel: formatPValue(pValueTwoSided),
      significant95TwoSided: focalRow?.significant_95_two_sided ?? null,
      significant99TwoSided: focalRow?.significant_99_two_sided ?? null,
      significanceTag: significanceTag(pValueTwoSided),
      confidenceInterval95: ci95,
      confidenceInterval99: ci99,
      significanceRead,
      direction,
      isSignificant,
      interpretationText,
      confidenceExplanation,
      focalRank: focalBaselineRank,
      focalMagnitudeLabel: magnitudeLabel(coefficientRaw),
      predictorRows: baselineRankedRows.map((row) => ({
        feature: row.feature,
        coefficient: row.value,
        coefficientLabel: formatNumber(row.value),
        pValue: row.pValue,
        pValueLabel: formatPValue(row.pValue),
        isFocal: row.isFocal,
        rank: row.rank,
      })),
      read: baselineRead.text,
      readColor: readColor(baselineRead.tone),
      interpretation: buildBaselineContextInterpretation(
        focalRow,
        focalBaselineRank,
        baselineRankedRows.length,
      ),
    },
    support: {
      tableMethodLabel: config.supportTableMethodLabel,
      method: config.supportMethod,
      coefficientStd,
      coefficientStdLabel: formatNumber(coefficientStd),
      focalRank: focalSupportRank,
      focalMagnitudeLabel: magnitudeLabel(coefficientStd),
      predictorRows: supportRankedRows.map((row) => ({
        feature: row.feature,
        coefficientStd: row.value,
        coefficientStdLabel: formatNumber(row.value),
        isFocal: row.isFocal,
        rank: row.rank,
      })),
      performanceMetricName: metricLabel(config.performanceMetric),
      performanceMetricValue,
      performanceMetricValueLabel: formatNumber(performanceMetricValue),
      read: supportRead.text,
      readColor: readColor(supportRead.tone),
      interpretation: buildSupportInterpretation(
        coefficientStd,
        config.performanceMetric,
        performanceMetricValue,
        focalSupportRank,
        supportRankedRows.length,
      ),
    },
  };
}

export async function getFindingsData(): Promise<FindingsData> {
  const { artifacts, live } = await loadFindingsArtifacts();

  return {
    tests: TEST_CONFIGS.map((config) => buildFindingsTestGroup(config, artifacts)),
    loadedAt: new Date().toISOString(),
    live,
  };
}

// ── Supporting Insights ────────────────────────────────────────────────────────

const PHASE2_COEFFICIENTS_CSV = path.join(PHASE2_DIR, 'phase2_coefficients.csv');
const PHASE2_ANCHOR_RESULTS_CSV = path.join(PHASE2_DIR, 'phase2_anchor_results.csv');
const PHASE2_ANCHOR_INFERENCE_CSV = path.join(PHASE2_DIR, 'phase2_anchor_inference.csv');
const PHASE2_SIGNAL_SUMMARY_CSV = path.join(PHASE2_DIR, 'phase2_signal_summary.csv');

export interface SupportingCoefficient {
  feature: string;
  survivalStd: number | null;
  impactStd: number | null;
  qualityStd: number | null;
}

export interface AnchorRankRow {
  predictor: string;
  survivalRank: number | null;
  impactRank: number | null;
  qualityRank: number | null;
  survivalSign: string | null;
  impactSign: string | null;
  qualitySign: string | null;
  survivalCoef: number | null;
  impactCoef: number | null;
  qualityCoef: number | null;
}

export interface BroadSignalRow {
  predictor: string;
  target: string;
  coefficient: number | null;
}

// ── Anchor Stability ──────────────────────────────────────────────────────────

/** One raw inference row for a single anchor year × hypothesis combination. */
export interface AnchorStabilityRawRow {
  anchorYear: number;
  beta: number;
  ciLower: number;
  ciUpper: number;
  /** CI does not cross 0 */
  significant: boolean;
}

/** Aggregated summary row for one hypothesis across all anchor years. */
export interface AnchorStabilitySummaryRow {
  hypothesisId: string;
  testName: string;
  totalAnchors: number;
  significantCount: number;
  /** e.g. "3/5 anchors" */
  significanceText: string;
  directionLabel: 'Consistently positive' | 'Consistently negative' | 'Mixed';
  betaMin: number;
  betaMax: number;
  betaRangeText: string;
  conclusion: 'Stable across anchors' | 'Partially stable' | 'Unstable across anchors';
  explanation: string;
  rawRows: AnchorStabilityRawRow[];
}

export interface SupportingInsightsData {
  coefficients: SupportingCoefficient[];
  anchorRanks: AnchorRankRow[];
  broadSignals: BroadSignalRow[];
  anchorStability: AnchorStabilitySummaryRow[];
}

export async function getSupportingInsightsData(): Promise<SupportingInsightsData> {
  const [coefRows, anchorRows, inferenceRows, signalRows] = await Promise.all([
    readCsvRows(PHASE2_COEFFICIENTS_CSV).catch((): Record<string, string>[] => []),
    readCsvRows(PHASE2_ANCHOR_RESULTS_CSV).catch((): Record<string, string>[] => []),
    readCsvRows(PHASE2_ANCHOR_INFERENCE_CSV).catch((err): Record<string, string>[] => {
      console.error('[anchor-stability] Failed to load phase2_anchor_inference.csv:', err);
      return [];
    }),
    readCsvRows(PHASE2_SIGNAL_SUMMARY_CSV).catch((): Record<string, string>[] => []),
  ]);

  // Verification: log file sources and row counts
  console.log('[phase2-sources] Supporting insights data sources:');
  console.log(`  coefficients (${PHASE2_COEFFICIENTS_CSV.replace(/.*phase2[/\\]/, '')}): ${coefRows.length} rows, cols: ${coefRows[0] ? Object.keys(coefRows[0]).join(', ') : 'n/a'}`);
  console.log(`  anchor_results (${PHASE2_ANCHOR_RESULTS_CSV.replace(/.*phase2[/\\]/, '')}): ${anchorRows.length} rows, cols: ${anchorRows[0] ? Object.keys(anchorRows[0]).join(', ') : 'n/a'}`);
  console.log(`  anchor_inference (${PHASE2_ANCHOR_INFERENCE_CSV.replace(/.*phase2[/\\]/, '')}): ${inferenceRows.length} rows`);
  console.log(`  signal_summary (${PHASE2_SIGNAL_SUMMARY_CSV.replace(/.*phase2[/\\]/, '')}): ${signalRows.length} rows`);

  // Detect anchor_results format: wide (survival_coef/impact_coef/quality_coef) vs long (target/coefficient/sign/rank)
  const isWideAnchorFormat = anchorRows.length > 0 && (
    'survival_coef' in anchorRows[0] || 'impact_coef' in anchorRows[0]
  );
  console.log(`[phase2-sources] anchor_results format detected: ${isWideAnchorFormat ? 'WIDE (survival_coef/impact_coef/quality_coef)' : 'LONG (target/coefficient/sign/rank)'}`);

  // 1. Standardised coefficient matrix (phase2_coefficients.csv)
  const coefficients: SupportingCoefficient[] = coefRows
    .filter((r) => r['Feature'])
    .map((r) => ({
      feature: r['Feature'],
      survivalStd: toNumber(r['Survival_Logit_Beta_Std']),
      impactStd: toNumber(r['Impact_OLS_Beta_Std']),
      qualityStd: toNumber(r['Quality_OLS_Beta_Std']),
    }));

  // 2. Anchor ranks — build from phase2_anchor_results.csv.
  //    Handles both:
  //    - Wide format (new): anchor_year, predictor, survival_coef, impact_coef, quality_coef
  //    - Long format (legacy): anchor_year, predictor, target, coefficient, sign, rank
  const anchorMap = new Map<string, AnchorRankRow>();

  if (isWideAnchorFormat) {
    // Wide format: accumulate coefficient sums across all anchor years, then average.
    const accum = new Map<string, {
      survivalSum: number; survivalN: number;
      impactSum: number;   impactN:   number;
      qualitySum: number;  qualityN:  number;
    }>();
    for (const r of anchorRows) {
      const pred = r['predictor'];
      if (!pred) continue;
      if (!accum.has(pred)) {
        accum.set(pred, { survivalSum: 0, survivalN: 0, impactSum: 0, impactN: 0, qualitySum: 0, qualityN: 0 });
      }
      const a = accum.get(pred)!;
      const sc = toNumber(r['survival_coef']);
      const ic = toNumber(r['impact_coef']);
      const qc = toNumber(r['quality_coef']);
      if (sc !== null) { a.survivalSum += sc; a.survivalN++; }
      if (ic !== null) { a.impactSum  += ic; a.impactN++;   }
      if (qc !== null) { a.qualitySum += qc; a.qualityN++;  }
    }
    // Build anchorMap entries with averaged coefficients and signs
    for (const [pred, a] of accum.entries()) {
      const sc = a.survivalN > 0 ? a.survivalSum / a.survivalN : null;
      const ic = a.impactN   > 0 ? a.impactSum   / a.impactN   : null;
      const qc = a.qualityN  > 0 ? a.qualitySum  / a.qualityN  : null;
      anchorMap.set(pred, {
        predictor: pred,
        survivalRank: null, impactRank: null, qualityRank: null,
        survivalSign: sc !== null ? (sc > 0 ? 'positive' : 'negative') : null,
        impactSign:   ic !== null ? (ic > 0 ? 'positive' : 'negative') : null,
        qualitySign:  qc !== null ? (qc > 0 ? 'positive' : 'negative') : null,
        survivalCoef: sc,
        impactCoef:   ic,
        qualityCoef:  qc,
      });
    }
    // Compute rank per target by absolute average coefficient (rank 1 = largest |coef|)
    const rows = Array.from(anchorMap.values());
    [...rows].sort((a, b) => Math.abs(b.survivalCoef ?? 0) - Math.abs(a.survivalCoef ?? 0))
      .forEach((p, i) => { anchorMap.get(p.predictor)!.survivalRank = i + 1; });
    [...rows].sort((a, b) => Math.abs(b.impactCoef ?? 0) - Math.abs(a.impactCoef ?? 0))
      .forEach((p, i) => { anchorMap.get(p.predictor)!.impactRank   = i + 1; });
    [...rows].sort((a, b) => Math.abs(b.qualityCoef ?? 0) - Math.abs(a.qualityCoef ?? 0))
      .forEach((p, i) => { anchorMap.get(p.predictor)!.qualityRank  = i + 1; });
  } else {
    // Long format (legacy): one row per anchor_year × predictor × target
    for (const r of anchorRows) {
      const pred = r['predictor'];
      if (!pred) continue;
      if (!anchorMap.has(pred)) {
        anchorMap.set(pred, {
          predictor: pred,
          survivalRank: null, impactRank: null, qualityRank: null,
          survivalSign: null, impactSign: null, qualitySign: null,
          survivalCoef: null, impactCoef: null, qualityCoef: null,
        });
      }
      const entry = anchorMap.get(pred)!;
      const target = r['target'];
      const rankRaw = toNumber(r['rank']);
      const rank = rankRaw !== null ? Math.round(rankRaw) : null;
      const sign = r['sign'] ?? null;
      const coef = toNumber(r['coefficient']);
      if (target === 'sustained_growth') { entry.survivalRank = rank; entry.survivalSign = sign; entry.survivalCoef = coef; }
      else if (target === 'Y_total_impact') { entry.impactRank = rank; entry.impactSign = sign; entry.impactCoef = coef; }
      else if (target === 'Y_avg_quality') { entry.qualityRank = rank; entry.qualitySign = sign; entry.qualityCoef = coef; }
    }
  }
  const anchorRanks = Array.from(anchorMap.values())
    .sort((a, b) => (a.survivalRank ?? 99) - (b.survivalRank ?? 99));
  console.log(`[phase2-sources] anchor_ranks built: ${anchorRanks.length} predictors (format: ${isWideAnchorFormat ? 'wide' : 'long'})`);

  // 3. Broader signals — Exploratory rows with notable coefficient (phase2_signal_summary.csv)
  const broadSignals: BroadSignalRow[] = signalRows
    .filter((r) => r['hypothesis'] === 'Exploratory')
    .map((r) => ({
      predictor: r['predictor'] ?? '',
      target: r['target'] ?? '',
      coefficient: toNumber(r['coefficient']),
    }))
    .filter((r) => r.predictor && r.coefficient !== null && Math.abs(r.coefficient as number) >= 0.05);

  // 4. Anchor stability — group phase2_anchor_inference.csv by (test_id, predictor, target).
  //    Denominator is computed PER TEST: count distinct anchor_year present for that test.
  //    Do NOT use a single global denominator — some anchor slices may be excluded for a
  //    specific model (e.g. Logit fit failure at a particular anchor year).
  const HYPOTHESIS_ORDER = ['H1', 'H2', 'H3'];
  const stabilityMap = new Map<string, {
    hypothesisId: string;
    testName: string;
    predictor: string;
    target: string;
    rawRows: AnchorStabilityRawRow[];
  }>();

  console.log(`[anchor-stability] phase2_anchor_inference rows loaded: ${inferenceRows.length}`);
  if (inferenceRows.length === 0) {
    console.warn('[anchor-stability] No rows found in phase2_anchor_inference.csv — anchor stability will be empty. Re-run the Phase 2 notebook export.');
  }

  for (const r of inferenceRows) {
    const hid = r['test_id'];
    if (!hid) continue;
    const beta    = toNumber(r['coefficient_raw']);
    const ciLower = toNumber(r['ci95_lower']);
    const ciUpper = toNumber(r['ci95_upper']);
    if (beta === null || ciLower === null || ciUpper === null) continue;
    // Group by (test_id, predictor, target) to ensure per-test isolation
    const predictor = r['predictor'] ?? '';
    const target    = r['target'] ?? '';
    const compositeKey = `${hid}|${predictor}|${target}`;
    if (!stabilityMap.has(compositeKey)) {
      stabilityMap.set(compositeKey, {
        hypothesisId: hid,
        testName: r['test_name'] ?? hid,
        predictor,
        target,
        rawRows: [],
      });
    }
    const entry = stabilityMap.get(compositeKey)!;
    const significant = String(r['significant_95_two_sided']).toLowerCase() === 'true';
    entry.rawRows.push({
      anchorYear: Number(r['anchor_year'] ?? 0),
      beta,
      ciLower,
      ciUpper,
      significant,
    });
  }

  // Log distinct test_ids and per-test anchor counts for verification
  const distinctTestIds = Array.from(new Set(
    Array.from(stabilityMap.values()).map((e) => e.hypothesisId)
  ));
  console.log(`[anchor-stability] distinct test_ids: ${distinctTestIds.join(', ')}`);
  for (const [, entry] of stabilityMap.entries()) {
    const distinctAnchors = new Set(entry.rawRows.map((r) => r.anchorYear)).size;
    console.log(`[anchor-stability] ${entry.hypothesisId} (${entry.predictor} → ${entry.target}): ${distinctAnchors} valid anchors`);
  }

  const anchorStability: AnchorStabilitySummaryRow[] = HYPOTHESIS_ORDER
    .filter((hid) => Array.from(stabilityMap.values()).some((e) => e.hypothesisId === hid))
    .map((hid) => {
      // Pick the first entry matching this hypothesis id (one predictor per test)
      const entry = Array.from(stabilityMap.values()).find((e) => e.hypothesisId === hid)!;
      const rows = entry.rawRows.slice().sort((a, b) => a.anchorYear - b.anchorYear);
      // Use distinct anchor_year count as the per-test denominator
      const total = new Set(rows.map((r) => r.anchorYear)).size;
      const sigCount = rows.reduce((n, r) => n + (r.significant ? 1 : 0), 0);
      const allPos = rows.every((r) => r.beta > 0);
      const allNeg = rows.every((r) => r.beta < 0);
      const directionLabel: AnchorStabilitySummaryRow['directionLabel'] = allPos
        ? 'Consistently positive'
        : allNeg
        ? 'Consistently negative'
        : 'Mixed';
      const betas = rows.map((r) => r.beta);
      const betaMin = Math.min(...betas);
      const betaMax = Math.max(...betas);
      const betaRangeText = `\u03b2\u00a0${betaMin.toFixed(3)}\u00a0to\u00a0${betaMax.toFixed(3)}`;
      const sigPct = total > 0 ? sigCount / total : 0;
      const directionConsistent = allPos || allNeg;
      const conclusion: AnchorStabilitySummaryRow['conclusion'] =
        sigCount === total && directionConsistent
          ? 'Stable across anchors'
          : sigPct >= 0.66 && directionConsistent
          ? 'Partially stable'
          : 'Unstable across anchors';
      const explanation =
        conclusion === 'Stable across anchors'
          ? 'Statistically significant across all valid anchors, with consistent direction and limited variation in effect size.'
          : conclusion === 'Partially stable'
          ? 'Direction remains consistent, but statistical significance is not retained in every valid anchor slice.'
          : 'Results vary across anchor slices, with inconsistent significance or direction.';
      const significanceText = `${sigCount}/${total} anchors`;
      // Log one sample row per test for verification
      console.log(`[anchor-stability] summary (${hid}): total_valid_anchors=${total}, sig=${sigCount}, direction=${directionLabel}, conclusion=${conclusion}`);
      return {
        hypothesisId: entry.hypothesisId,
        testName: entry.testName,
        totalAnchors: total,
        significantCount: sigCount,
        significanceText,
        directionLabel,
        betaMin,
        betaMax,
        betaRangeText,
        conclusion,
        explanation,
        rawRows: rows,
      };
    });

  return { coefficients, anchorRanks, broadSignals, anchorStability };
}

export async function getFindingsArtifacts(): Promise<{
  focalInferenceRows: FocalInferenceRow[];
  coefRows: StandardizedCoefficientRow[];
  perfRows: PerformanceRow[];
  rawCoefficientRows: RawCoefficientRow[];
  loadedAt: string;
  live: boolean;
}> {
  const { artifacts, live } = await loadFindingsArtifacts();

  return {
    focalInferenceRows: artifacts.focalInferenceRows,
    coefRows: artifacts.standardizedCoefficientRows,
    perfRows: artifacts.performanceRows,
    rawCoefficientRows: artifacts.rawCoefficientRows,
    loadedAt: new Date().toISOString(),
    live,
  };
}

export async function getCoefficientsDebug(model: 'H1' | 'H2' | 'H3'): Promise<{
  tableName: string | null;
  sourceFile: string | null;
  schema: string[];
  firstRows: Record<string, unknown>[];
  selectedModel: string;
  selectedColumn: string | null;
  orderedQueryRows: Record<string, unknown>[];
  transformed: { feature: string; value: number | null }[];
  note?: string;
}> {
  const duckdb = tryRequireDuckDB();
  const selectedColumn =
    model === 'H1'
      ? 'Survival_Logit_Beta_Std'
      : model === 'H2'
        ? 'Impact_OLS_Beta_Std'
        : 'Quality_OLS_Beta_Std';

  const features = TEST_CONFIGS.map((config) => config.focalSignal);

  if (!(await fileExists(STANDARDIZED_COEFFICIENTS_CSV))) {
    return {
      tableName: null,
      sourceFile: null,
      schema: [],
      firstRows: [],
      selectedModel: model,
      selectedColumn: null,
      orderedQueryRows: [],
      transformed: features.map((feature) => ({ feature, value: null })),
      note: 'standardized-coefficients-missing',
    };
  }

  if (!duckdb) {
    const rows = await readCsvRows(STANDARDIZED_COEFFICIENTS_CSV);
    const schema = Object.keys(rows[0] ?? {});
    const orderedQueryRows = features.map(
      (feature) => rows.find((row) => row.Feature === feature) ?? { Feature: feature },
    ) as Record<string, unknown>[];

    return {
      tableName: 'read_csv_auto(phase2_coefficients_standardized.csv)',
      sourceFile: STANDARDIZED_COEFFICIENTS_CSV,
      schema,
      firstRows: rows.slice(0, 5),
      selectedModel: model,
      selectedColumn,
      orderedQueryRows,
      transformed: orderedQueryRows.map((row) => ({
        feature: String(row.Feature ?? ''),
        value: toNumber(row[selectedColumn]),
      })),
      note: 'duckdb-unavailable-csv-fallback',
    };
  }

  const useDbFile = await fileExists(PHASE2_DB_PATH);
  const db = openDuckDBDatabase(duckdb, useDbFile);
  const conn = db.connect();

  try {
    const relation = await resolveRelation(conn, db, 'p2_coefficients_std', STANDARDIZED_COEFFICIENTS_CSV);
    const firstRows = await allRows(conn, `SELECT * FROM ${relation} LIMIT 5`);
    const schema = Object.keys(firstRows[0] ?? {});

    const orderCase = `CASE Feature
      WHEN 'early_growth_slope' THEN 1
      WHEN 'early_scale' THEN 2
      WHEN 'early_quality_z' THEN 3
      ELSE 99
    END`;

    const orderedQueryRows = await allRows(
      conn,
      `SELECT Feature, "${selectedColumn}" FROM ${relation} ORDER BY ${orderCase}`,
    );

    return {
      tableName: relation.startsWith('read_csv_auto') ? 'read_csv_auto(phase2_coefficients_standardized.csv)' : relation,
      sourceFile: STANDARDIZED_COEFFICIENTS_CSV,
      schema,
      firstRows,
      selectedModel: model,
      selectedColumn,
      orderedQueryRows,
      transformed: orderedQueryRows.map((row) => ({
        feature: String(row.Feature ?? ''),
        value: toNumber(row[selectedColumn]),
      })),
    };
  } catch (error) {
    return {
      tableName: 'p2_coefficients_std',
      sourceFile: STANDARDIZED_COEFFICIENTS_CSV,
      schema: [],
      firstRows: [],
      selectedModel: model,
      selectedColumn,
      orderedQueryRows: [],
      transformed: features.map((feature) => ({ feature, value: null })),
      note: error instanceof Error ? error.message : 'unknown-debug-error',
    };
  } finally {
    try {
      conn.close();
    } catch {
      // ignore
    }

    try {
      db.close();
    } catch {
      // ignore
    }
  }
}
