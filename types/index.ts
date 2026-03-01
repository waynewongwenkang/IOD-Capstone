// =============================================================================
// Core API Types
// =============================================================================

/**
 * Standard API response wrapper.
 * All internal Next.js routes return this shape.
 */
export type ApiResponse<T = unknown> =
  | { success: true; data: T }
  | {
      success: false;
      error: { code: string; message: string; details?: unknown };
    };

// =============================================================================
// Dataset / Ingestion Types
// =============================================================================

/**
 * Metadata describing the patent dataset sourced from PatentView/USPTO.
 */
export interface DatasetMetadata {
  source: string;
  provenance?: string;
  timeCoverage: { start: number; end: number };
  fieldsUsed: string[];
  recordCount?: number;
}

/**
 * Ingestion result for a single patent record.
 */
export interface IngestResult {
  patent_id: string;
  success: boolean;
  error?: { code: string; message: string };
  isDuplicate?: boolean;
}

/**
 * Batch ingestion statistics.
 */
export interface IngestStats {
  total: number;
  success: number;
  failed: number;
  duplicates: number;
  latencyMs: number;
}

// =============================================================================
// Phase 1 — Technology Identification and Growth Tracking
// Column names match the actual Parquet output from the Phase 1 notebook.
// =============================================================================

/**
 * A single row from cluster_assignments.parquet (Phase 1 output).
 * Maps each patent to its technology cluster with a human-readable cluster name.
 *
 * Source: notebooks/phase1/Phase 1 TD-IDF.ipynb
 * Parquet: data/outputs/phase1/cluster_assignments.parquet
 * Shape: ~9.36M rows × 5 columns
 */
export interface ClusterAssignment {
  /** USPTO patent identifier */
  patent_id: number;
  /** Publication year of the patent */
  year: number;
  /** Numeric cluster identifier (0-based) */
  clusterId: number;
  /** Patent title (retained for UI display and debugging) */
  title: string;
  /** Human-readable technology cluster label, e.g. "Light Sources, Optical Systems, Displays" */
  clusterName: string;
}

/**
 * A single row from growth_series.parquet (Phase 1 output).
 * Represents the annual patent count for a technology cluster.
 *
 * Note: column is `count` (not `patentCount`) — matches actual Parquet schema.
 *
 * Source: notebooks/phase1/Phase 1 TD-IDF.ipynb
 * Parquet: data/outputs/phase1/growth_series.parquet
 * Shape: 9,976 rows × 3 columns (127 clusters × up to ~49 years, 1976–present)
 */
export interface TechTimeSeriesPoint {
  clusterId: number;
  year: number;
  /** Annual patent count for this cluster in this year (column: `count` in Parquet) */
  count: number;
}

/**
 * Summarised cluster metadata for UI display (Phase 1 summary API response).
 * Derived from growth_series.parquet + top_terms_by_cluster_tfidf.parquet.
 * Does not contain raw patent records.
 */
export interface ClusterSummary {
  clusterId: number;
  clusterName: string;
  /** Total patents across all years */
  totalPatents: number;
  /** Earliest year in which a patent was filed */
  startYear: number;
  /** Latest year in which a patent was filed */
  endYear: number;
  /** Annual growth series for trend visualisation */
  growthSeries: TechTimeSeriesPoint[];
  /**
   * Top descriptive TF-IDF terms for this cluster (up to 15), derived from
   * top_terms_by_cluster_tfidf.parquet. Score suffixes are stripped — terms only.
   * Empty array when data is unavailable.
   */
  topTerms: string[];
}

/**
 * Shape of the /api/phase1/summary response.
 */
export interface Phase1Summary {
  totalClusters: number;
  totalPatents: number;
  yearRange: { start: number; end: number };
  clusters: ClusterSummary[];
}

// =============================================================================
// Phase 2 — Drivers of Sustained Growth
// Schemas derived from actual Phase 2 notebook outputs:
//   phase2_features_complete.parquet
//   phase2_model_coefficients.csv
//   phase2_model_performance.csv
//   phase2_hypothesis_tests.csv
// =============================================================================

/**
 * One row from phase2_features_complete.parquet.
 * Contains early-stage engineered features (Years 0-2) and three target variables.
 *
 * Leakage prevention: early_* columns use only the first EARLY_WINDOW_YEARS
 * of each cluster's history. Target columns are derived post hoc and must NOT
 * be fed back into Phase 1 or Phase 3 feature engineering.
 *
 * Parquet: data/outputs/phase2/phase2_features_complete.parquet
 */
export interface Phase2ClusterFeature {
  /** Unique cluster identifier — matches clusterId in Phase 1 outputs */
  cluster_label: number;
  /** Log of total patent count in Years 0-2 (scale proxy) */
  early_scale: number;
  /** Linear trend of patent counts in Years 0-2 (momentum proxy) */
  early_growth_slope: number;
  /** Rate of change in growth in Years 0-2 (acceleration proxy) */
  early_acceleration: number;
  /** Standard deviation of patent counts in Years 0-2 (stability proxy) */
  early_volatility: number;
  /** Cohort-normalised citation score in Years 0-2 (quality proxy) */
  early_quality_z: number;
  /** Percentile rank of early_quality_z across all clusters in the same cohort */
  early_quality_percentile: number;
  /** TARGET 1 — Survival label: 1 = Sustained Growth, 0 = Tapered/Died
   * Semantic mapping: 1 → 'LONG_TERM', 0 → 'SHORT_LIVED' (see GrowthLabel / GROWTH_LABEL_MAP)
   * Distribution: 113 LONG_TERM (56.5%), 87 SHORT_LIVED (43.5%) across 200 clusters */
  sustained_growth: 0 | 1;
  /** Total forward citations accumulated over the cluster's lifetime */
  avg_citations_per_patent: number;
  /** TARGET 2 — Empire: total lifetime forward citations across all patents in cluster */
  total_cluster_citations: number;
  /** TARGET 2b — Total impact score (Y-axis): citation-weighted patent count */
  Y_total_impact: number;
  /** TARGET 3 — Diamond: future average citation percentile */
  Y_avg_quality: number;
}

/**
 * Early-stage feature set for a technology cluster.
 *
 * @description
 * Derived from `Phase2ClusterFeature` by selecting only the input features —
 * target variables (`sustained_growth`, `total_cluster_citations`, `Y_total_impact`,
 * `Y_avg_quality`) are intentionally excluded to enforce phase boundary discipline.
 *
 * All feature columns use **only the first `EARLY_WINDOW_YEARS` years** of each
 * cluster’s history. No future information is permitted.
 *
 * Implementation note: The pipeline does not produce a separate `early_stage_features.parquet`.
 * These columns are embedded in `phase2_features_complete.parquet`.
 *
 * Column name mapping from plan to actual Parquet:
 * | Plan name               | Actual column          | Description                              |
 * |-------------------------|------------------------|------------------------------------------|
 * | `earlyGrowthRate`       | `early_growth_slope`   | Linear trend in Years 0–2 (momentum)     |
 * | `growthVolatility`      | `early_volatility`     | Std deviation in Years 0–2 (stability)   |
 * | `initialTechSize`       | `early_scale`          | log(patent count) in Years 0–2 (scale)  |
 * | `earlyCitationIntensity`| `early_quality_z`      | Cohort-normalised citation z-score       |
 * | `citationDispersion`    | `early_quality_percentile` | Percentile rank of citation z-score  |
 * | (supplemental)          | `early_acceleration`   | Rate of momentum change in Years 0–2    |
 * | (supplemental)          | `avg_citations_per_patent` | Average citations per patent         |
 *
 * Leakage rule: features must NEVER be computed from data beyond `EARLY_WINDOW_YEARS`;
 * labels/targets must NEVER flow back into this feature set.
 *
 * Parquet source: data/outputs/phase2/phase2_features_complete.parquet (feature columns only)
 * Constant: `EARLY_WINDOW_YEARS = 5` (see constants/analysis.ts)
 */
export type EarlyStageFeatures = Pick<
  Phase2ClusterFeature,
  | 'cluster_label'
  | 'early_scale'
  | 'early_growth_slope'
  | 'early_acceleration'
  | 'early_volatility'
  | 'early_quality_z'
  | 'early_quality_percentile'
  | 'avg_citations_per_patent'
>;

/**
 * String representation of a cluster's growth pattern label.
 * Maps to the binary sustained_growth field in phase2_features_complete.parquet:
 * - sustained_growth = 1 → 'LONG_TERM'
 * - sustained_growth = 0 → 'SHORT_LIVED'
 */
export type GrowthPatternLabel = 'LONG_TERM' | 'SHORT_LIVED';

/**
 * Lookup map from the Parquet binary label to its semantic string form.
 * Use for display logic and serialisation — never for model inputs.
 *
 * @example
 * const labelStr = GROWTH_LABEL_MAP[feature.sustained_growth]; // 'LONG_TERM' | 'SHORT_LIVED'
 */
export const GROWTH_LABEL_MAP: Record<0 | 1, GrowthPatternLabel> = {
  0: 'SHORT_LIVED',
  1: 'LONG_TERM',
} as const;

/**
 * Growth label record for a technology cluster.
 *
 * @description
 * The pipeline does not produce a separate growth_labels.parquet.
 * Instead, the growth label is embedded in phase2_features_complete.parquet
 * as the sustained_growth column (BIGINT, values 0 or 1).
 *
 * Label distribution (200 clusters, confirmed via DuckDB):
 * - LONG_TERM  (sustained_growth = 1): 113 clusters (56.5%)
 * - SHORT_LIVED (sustained_growth = 0):  87 clusters (43.5%)
 *
 * Leakage rule: labels are derived post hoc from full historical trajectories
 * and must NOT flow back into Phase 1 outputs or Phase 3 early-stage features.
 *
 * Parquet: data/outputs/phase2/phase2_features_complete.parquet (column: sustained_growth)
 */
export interface GrowthLabel {
  /** Cluster identifier — matches cluster_label in phase2_features_complete.parquet */
  clusterId: number;
  /**
   * Binary growth label as stored in Parquet.
   * 1 = sustained long-term growth, 0 = tapered / short-lived.
   * Use GROWTH_LABEL_MAP to convert to display string.
   */
  sustainedGrowth: 0 | 1;
  /** Semantic string label derived from sustainedGrowth via GROWTH_LABEL_MAP */
  label: GrowthPatternLabel;
}

/**
 * One row from phase2_model_coefficients.csv (the "Trade-off Table").
 * Standardised coefficients from Logistic (Survival) and Ridge (Empire, Diamond) models.
 *
 * CSV: data/outputs/phase2/phase2_model_coefficients.csv
 */
export interface Phase2ModelCoefficient {
  /** Feature name (from the 'Unnamed: 0' column in the source CSV) */
  feature: string;
  /** Logistic regression coefficient for Survival (Sustained Growth) */
  survival: number;
  /** Ridge regression coefficient for Empire (Total Impact) */
  empire: number;
  /** Ridge regression coefficient for Diamond (Future Quality) */
  diamond: number;
}

/**
 * One row from phase2_model_performance.csv.
 * Model accuracy metrics for transparency / model card display.
 *
 * CSV: data/outputs/phase2/phase2_model_performance.csv
 */
export interface Phase2ModelPerformance {
  /** Model name, e.g. "Survival (Logistic)" */
  model: string;
  /** Metric name, e.g. "Accuracy", "ROC-AUC", "R2" */
  metric: string;
  /** Numeric score */
  value: number;
  /** Plain-English explanation of the score */
  description: string;
}

/**
 * One row from phase2_hypothesis_tests.csv.
 * Statistical significance results for Survival model features.
 *
 * CSV: data/outputs/phase2/phase2_hypothesis_tests.csv
 */
export interface Phase2HypothesisTest {
  /** Feature name */
  feature: string;
  /** Logistic regression coefficient (effect size) */
  coefficient: number;
  /** p-value — probability the result is due to chance */
  pValue: number;
  /** Significance stars: "***" (p<0.01), "**" (p<0.05), "*" (p<0.1), "ns" */
  significance: string;
  /** Conclusion: "Reject H0" or "Fail to Reject H0" */
  evidence: string;
}

/**
 * Shape of the /api/phase2/summary response.
 * Combines all four Phase 2 data sources into a single payload.
 */
export interface Phase2Summary {
  /** Number of early years used for feature extraction (Phase 2 used Years 0–2 → 3) */
  windowYears: number;
  totalClusters: number;
  /** Clusters classified as sustained growth (sustained_growth = 1) */
  sustainedCount: number;
  /** Clusters classified as tapered / short-lived (sustained_growth = 0) */
  notSustainedCount: number;
  /** H1 — Citation Influence: early_scale is statistically significant (p < 0.05) */
  h1Supported: boolean;
  /** H2 — Early Signal: early_growth_slope is statistically significant (p < 0.01) */
  h2Supported: boolean;
  /** Rows from phase2_features_complete.parquet (may be empty while pending) */
  features: Phase2ClusterFeature[];
  /** Rows from phase2_model_coefficients.csv */
  modelCoefficients: Phase2ModelCoefficient[];
  /** Rows from phase2_model_performance.csv */
  modelPerformance: Phase2ModelPerformance[];
  /** Rows from phase2_hypothesis_tests.csv */
  hypothesisTests: Phase2HypothesisTest[];
}

// =============================================================================
// Phase 3 — Assessment of Emerging Technologies
// Schemas confirmed from: notebooks/phase3/Phase 3.ipynb
//   phase3_scored_candidates.parquet (200 rows × 9 columns)
//   phase3_leaderboard.csv           (50 rows — top-50 ranked candidates)
//   model_survival.joblib, model_empire.joblib, model_diamond.joblib
// =============================================================================

/**
 * One row from phase3_scored_candidates.parquet or phase3_leaderboard.csv.
 * Relative likelihood scores — not absolute predictions.
 *
 * Parquet: data/outputs/phase3/phase3_scored_candidates.parquet (200 rows × 9 cols)
 * CSV:     data/outputs/phase3/phase3_leaderboard.csv            (top-50 rows)
 *
 * Column notes (confirmed from Phase 3.ipynb output):
 * - `pred_survival_prob`  — primary 0–1 score used for UI display and colour thresholds
 * - `emerging_score`      — raw composite value (empire-scale magnitude, not 0–1)
 * - `confidence_flag`     — actual values: "High Confidence" | "Low Confidence: Small Team"
 * - `leaderboardRank`     — 1-based rank (1 = highest score); populated from `column0` in CSV
 */
export interface TechScore {
  /** Original cluster index from Phase 2/3 pipeline */
  leaderboardRank: number;
  /** Input feature: early-stage funding signal (years 0–2) */
  feature_funding_y0_2: number;
  /** Input feature: team size at early stage */
  feature_team_size: number;
  /** Input feature: early-stage patent count */
  feature_patent_count: number;
  /** Input feature: market growth rate signal */
  feature_market_growth: number;
  /** Survival model predicted probability (0–1) — primary display score */
  pred_survival_prob: number;
  /** Empire model predicted total impact (raw scale, not 0–1) */
  pred_empire_value: number;
  /** Diamond model predicted future quality rating */
  pred_diamond_rating: number;
  /** Composite emerging technology likelihood score (empire-scale magnitude) */
  emerging_score: number;
  /**
   * Confidence tier based on data completeness.
   * Actual values: "High Confidence" | "Low Confidence: Small Team"
   */
  confidence_flag: string;
}

/**
 * Shape of the /api/phase3/summary response.
 * windowYears matches Phase 2 — features use the same 3-year early window (Years 0–2).
 */
export interface Phase3Summary {
  /** Early-stage window used for feature extraction (matches Phase 2 = 3) */
  windowYears: number;
  /** Total candidates scored (200) */
  totalScored: number;
  /** Breakdown by confidence tier */
  confidenceCounts: Record<string, number>;
  /** Top-50 ranked candidates from phase3_leaderboard.csv, ordered by emerging_score desc */
  leaderboard: TechScore[];
}
