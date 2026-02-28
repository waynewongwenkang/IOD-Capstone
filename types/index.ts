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
 * Source: notebooks/phase1/phase1_clustering.ipynb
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
 * Source: notebooks/phase1/phase1_clustering.ipynb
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
 * Derived from growth_series.parquet — does not contain raw patent records.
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
  /** TARGET 1 — Survival: 1 = Sustained Growth, 0 = Tapered/Died */
  sustained_growth: 0 | 1;
  /** TARGET 2 — Empire: total lifetime forward citations */
  total_cluster_citations: number;
  /** TARGET 3 — Diamond: future average citation percentile */
  Y_avg_quality: number;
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
  totalClusters: number;
  /** Clusters classified as sustained growth (sustained_growth = 1) */
  sustainedCount: number;
  /** Clusters classified as tapered / short-lived (sustained_growth = 0) */
  notSustainedCount: number;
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
// ⚠️  PLACEHOLDER SCHEMAS — column names and types are based on design intent.
// Update this entire section once phase3_scoring.ipynb is complete and
// the actual Parquet file (likelihood_scores.parquet) has been inspected.
// Also update: data/outputs/phase3/README.md
// =============================================================================

/**
 * Relative growth likelihood score for an emerging technology cluster.
 * Scores are relative likelihood indicators — not absolute predictions.
 *
 * ⚠️  Placeholder — verify all column names against actual Parquet output.
 * Parquet: data/outputs/phase3/likelihood_scores.parquet
 */
export interface TechScore {
  clusterId: number;
  clusterName: string;
  likelihoodScore: number;
  /** Rank among peer clusters in the same scoring cohort (1 = highest likelihood) */
  rank: number;
  windowYears: number;
}

/**
 * Shape of the /api/phase3/summary response.
 */
export interface Phase3Summary {
  windowYears: number;
  totalScored: number;
  scores: TechScore[];
}
