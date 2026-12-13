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
  /** Explicit clustering taxonomy track ('mpnet' | 'tfidf'), derived from manifest/DB metadata */
  taxonomyTrack?: string;
  /** Explicit analytical run identifier (e.g. 'v2-mpnet-2026-03-30' or 'v2-tfidf-2026-03-30') */
  analyticalRunId?: string;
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
  /** Human-readable cluster title joined from Phase 1 outputs (optional) */
  cluster_name?: string | null;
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
export interface Phase2StandardisedCoefficient {
  feature: string;
  survival: number;
  impact: number;
  quality: number;
}

export interface Phase2FocalInferenceRow {
  testId: string;
  testName: string;
  predictor: string;
  target: string;
  baselineMethod: string;
  coefficient: number;
  stdError: number;
  statistic: number;
  pValue: number;
  significant95TwoSided: boolean;
  significant99TwoSided: boolean;
  ci95Lower: number;
  ci95Upper: number;
  ci99Lower: number;
  ci99Upper: number;
}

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
 * One row from phase2_hypothesis_summary.csv (contract filename).
 * Clean, interpreted table mapping predictors to specific hypotheses.
 * Preferred over the legacy Phase2HypothesisTest where both files exist.
 *
 * Normalized from actual CSV columns:
 *   hypothesis, predictor, target, direction, coefficient,
 *   stability_metric_snr, variability_metric_cv, classification
 *
 * CSV: data/outputs/phase2/phase2_hypothesis_summary.csv
 */
export interface Phase2HypothesisSummaryRow {
  /** Predictor (early-stage signal) name */
  predictor: string;
  /** Outcome metric being predicted */
  target: string;
  /** Regression coefficient (effect size) */
  coefficient: number;
  /** Direction of effect: "positive" | "negative" */
  sign: string;
  /** Signal-to-Noise Ratio (mean / std across rolling anchors) */
  snr?: number;
  /** Stability tier: "Universal" | "Conditional" | "Weak / Noise" etc. */
  classification: string;
  /** Optional hypothesis label, e.g. "H1 Momentum" | "Exploratory" */
  hypothesis?: string;
}

/**
 * One row from phase2_anchor_results.csv.
 * Longitudinal coefficient values for every anchor year (1976–2015).
 * Powers the Historical Explorer chart showing how signal importance evolved.
 *
 * CSV: data/outputs/phase2/phase2_anchor_results.csv
 * Rows: ~600 (anchor_year × predictor × target)
 */
export interface Phase2AnchorResult {
  /** Start year of the 11-year observation/target window */
  anchor_year: number;
  /** Early-stage signal variable */
  predictor: string;
  /** Outcome metric being predicted */
  target: string;
  /** Regression coefficient for that anchor year */
  coefficient: number;
  /** Direction of the effect: "positive" | "negative" */
  sign: string;
  /** Importance rank of predictor within that year/target combination */
  rank: number;
}

/**
 * Shape of the /api/phase2/summary response.
 * Combines all Phase 2 data sources into a single payload.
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
  /** Rows from phase2_hypothesis_tests.csv (legacy) */
  hypothesisTests: Phase2HypothesisTest[];
  /** Standardised coefficients (Era 2) */
  standardisedCoefficients?: Phase2StandardisedCoefficient[];
  /** Focal two-sided inference rows (Era 2) */
  focalInference?: Phase2FocalInferenceRow[];
  /** Canonical Phase 2 run provenance (O06C) */
  taxonomyTrack?: string;
  phase1RunId?: string;
  phase2RunId?: string;
  methodologyPath?: string;
  methodologyLabel?: string;
  inSampleTrainingSurvivalAucRoc?: number;
  anchorFailures?: Array<{ anchor_year: number; test_id: string; error: string }>;
  /**
   * Rows from phase2_hypothesis_summary.csv (contract filename, preferred over
   * hypothesisTests when the contract file is present on disk).
   * Richer schema: includes stability classification, SNR, CV, and hypothesis link.
   * Optional until the contract file is confirmed to exist.
   */
  hypothesisSummary?: Phase2HypothesisSummaryRow[];
  /**
   * Longitudinal coefficient history from phase2_anchor_results.csv.
   * One row per (anchor_year × predictor × target) — ~600 rows total.
   * Powers the Historical Explorer chart.
   */
  anchorResults?: Phase2AnchorResult[];
}

// =============================================================================
// Phase 3 — Assessment of Emerging Technologies
// Schemas confirmed from actual Phase 3 notebook outputs (v1):
//   phase3_scored_clusters.parquet  (200 rows × 24 columns)
//   phase3_leaderboard.csv          (50 rows — top-50 ranked candidates)
//   phase3_search_base.parquet      (200 rows × 7 columns, search fields)
//   phase3_model_coefficients.csv   (feature × model_name × coefficient)
//   phase3_survival_roc_points.csv  (fpr, tpr, threshold)
//   phase3_training_summary.json    (auc, feature_columns, training_rows)
// =============================================================================

/**
 * One row from phase3_scored_clusters.parquet or phase3_leaderboard.csv.
 * Relative likelihood scores — not absolute predictions.
 *
 * All column names match the exact Parquet/CSV schema produced by the
 * Phase 3 notebook (v1). No renamed aliases.
 *
 * Leakage rule: only early-stage features (Years 0–2) were used as model
 * inputs. Rank/score columns are derived from model outputs only.
 *
 * Parquet: data/outputs/phase3/phase3_scored_clusters.parquet
 * CSV:     data/outputs/phase3/phase3_leaderboard.csv (top-50 rows)
 */
export interface TechScore {
  /** Numeric cluster identifier — matches clusterId from Phase 1 */
  cluster_label: number;
  /** Human-readable cluster name, e.g. "Footwear Soles and Components" */
  cluster_name: string;
  /** Top TF-IDF terms for the cluster (array from Parquet; parsed string from CSV) */
  top_terms: string[];
  /** Representative patent title from the cluster */
  sample_title: string;
  /** Earliest patent year observed for this cluster */
  birth_year: number;
  /** Survival model predicted probability (0–1) — primary display score */
  pred_survival_probability: number;
  /** Impact model predicted score */
  pred_impact_score: number;
  /** Quality model predicted score */
  pred_quality_score: number;
  /** 1-based rank by pred_survival_probability (1 = highest) */
  survival_rank: number;
  /** 1-based rank by pred_impact_score (1 = highest) */
  impact_rank: number;
  /** 1-based rank by pred_quality_score (1 = highest) */
  quality_rank: number;
  /**
   * Notebook-computed survival percentile rank (0–1).
   * Available from phase3_scored_clusters.parquet; 0 when derived from CSV fallback.
   */
  survival_pct_rank: number;
  /**
   * Notebook-computed impact percentile rank (0–1).
   * Available from phase3_scored_clusters.parquet; 0 when derived from CSV fallback.
   */
  impact_pct_rank: number;
  /**
   * Notebook-computed quality percentile rank (0–1).
   * Available from phase3_scored_clusters.parquet; 0 when derived from CSV fallback.
   */
  quality_pct_rank: number;
  /** Composite growth potential score (0–1, weighted average of percentile ranks) */
  growth_potential_score: number;
  /** 1-based composite rank (1 = highest growth_potential_score) */
  growth_potential_rank: number;
  /**
   * Human-readable composite band label, e.g.
   * "High survival / High impact / High quality"
   */
  summary_band: string;
  /** Full-text search string for the cluster (from phase3_search_base.parquet) */
  search_text?: string;
  /** Lowercase variant of search_text for case-insensitive matching */
  search_text_lower?: string;
}

/**
 * One row from phase3_model_coefficients.csv.
 * Standardised coefficients from the survival, impact, and quality models.
 *
 * CSV: data/outputs/phase3/phase3_model_coefficients.csv
 */
export interface Phase3ModelCoefficient {
  /** Feature name, e.g. "early_scale", "early_growth_slope" */
  feature: string;
  /** Model name, e.g. "survival", "impact", "quality" */
  model_name: string;
  /** Standardised coefficient from that model for this feature */
  coefficient: number;
}

/**
 * One row from phase3_survival_roc_points.csv.
 * Used to render the survival model ROC curve.
 *
 * CSV: data/outputs/phase3/phase3_survival_roc_points.csv
 */
export interface Phase3RocPoint {
  /** False positive rate (x-axis) */
  fpr: number;
  /** True positive rate (y-axis) */
  tpr: number;
  /** Decision threshold at this operating point */
  threshold: string;
}

/**
 * Shape of the /api/phase3/summary response.
 *
 * Combines all Phase 3 outputs into a single payload:
 *   - Scored leaderboard (phase3_leaderboard.csv / phase3_scored_clusters.parquet)
 *   - Model coefficients (phase3_model_coefficients.csv)
 *   - ROC curve points   (phase3_survival_roc_points.csv)
 *   - Training metadata  (phase3_training_summary.json)
 *
 * windowYears matches Phase 2 — features use Years 0–2 (3 years).
 */
export interface Phase3Summary {
  /** Early-stage window used for feature extraction (matches Phase 2 = 3) */
  windowYears: number;
  /** Total candidates scored (200) */
  totalScored: number;
  /** Row count used for Phase 2/3 model training (from phase3_training_summary.json) */
  trainingRows: number;
  /** Survival model ROC-AUC on training data (from phase3_training_summary.json) */
  survivalAucRoc: number;
  /** Feature columns used as model inputs (from phase3_training_summary.json) */
  featureColumns: string[];
  /** Top-ranked candidates from phase3_leaderboard.csv, ordered by growth_potential_rank */
  leaderboard: TechScore[];
  /** Standardised coefficients for each model/feature combination */
  modelCoefficients: Phase3ModelCoefficient[];
  /** ROC curve points for the survival model */
  rocPoints: Phase3RocPoint[];
  /** Count of leaderboard rows per summary_band value */
  bandCounts: Record<string, number>;
  /** Analytical run provenance for the active Phase 3 run */
  provenance?: {
    phase3RunId: string;
    phase2RunId: string;
    phase1RunId: string;
    taxonomyTrack: string;
    methodologyPath: string;
    methodologyLabel: string;
    scoringWindow: number[];
    volatilityDdofHistorical: number;
    ddof0VsDdof1Impact?: {
      clustersWithChangedRank: number;
      totalClusters: number;
      maxAbsRankDelta: number;
      spearmanRho: number;
    };
    inSampleTrainingSurvivalAucRoc?: number;
    embeddingModel: {
      name: string;
      dim: number;
      pooling: string;
      normalize: boolean;
    };
    limitations: string[];
  };
}

/**
 * Cluster detail data for the Phase 3 cluster profile drawer.
 *
 * @description
 * Combines Phase 3 scoring outputs with Phase 1 enrichment data:
 * - Scoring / percentile fields come from phase3_scored_clusters.parquet
 * - Top terms come from Phase 1 top_terms_by_cluster_tfidf.parquet (15 terms)
 * - Representative patents come from Phase 1 cluster_assignments.parquet (year 2021–2023, max 3)
 *
 * No abstracts are included — abstract is not present in the connected data sources.
 */
export interface Phase3ClusterDetail {
  clusterId: number;
  clusterName: string;
  /** Raw 0–1 score; display as Math.round(score * 100) */
  growthPotentialScore: number;
  growthPotentialRank: number;
  /** 0–1 percentile rank from notebook; display as Math.round(pct * 100) */
  survivalPctRank: number;
  impactPctRank: number;
  qualityPctRank: number;
  summaryBand: string;
  /** Full term list from Phase 1 or Phase 3 scored clusters (scores stripped) */
  topTerms: string[];
  /** Representative patents or sample title from compatible same-taxonomy artifact */
  representativePatents: {
    patent_id: string | null;
    year: number | null;
    title: string;
  }[];
  /** Explicit provenance of representative titles */
  titlesSource:
    | 'projectDuckDB_phase1_cluster_assignments'
    | 'phase1_cluster_assignments'
    | 'phase3_scored_clusters_sample_title';
  /** Analytical run provenance for the active Phase 3 run */
  provenance?: {
    phase3RunId: string;
    phase2RunId: string;
    phase1RunId: string;
    taxonomyTrack: string;
    methodologyLabel: string;
  };
}

// =============================================================================
// Phase 3 — Pseudo-Semantic Search
// =============================================================================

/**
 * A single result from GET /api/phase3/search.
 *
 * searchMatchScore — weighted keyword match (0–100):
 *   cluster_name × 40 + top_terms × 30 + sample_title × 20 + summary_band × 10
 *
 * This is NOT an embedding similarity score. Labels must use:
 *   "Search Match Score" / "Weighted match" / "Relevance score"
 */
export interface Phase3SearchResult {
  clusterLabel: number;
  clusterName: string;
  /** Weighted keyword relevance 0–100. NOT semantic similarity. */
  searchMatchScore: number;
  /** Growth Potential Score 0–100 (growth_potential_score × 100, rounded) */
  growthPotentialScore: number;
  growthPotentialRank: number;
  /** TF-IDF term list with scores stripped */
  topTerms: string[];
  /** Single representative patent title from phase3_search_base.parquet */
  sampleTitle: string;
  summaryBand: string;
  /** Which fields contributed at least one token match */
  matchedFields: Array<'cluster_name' | 'top_terms' | 'sample_title' | 'summary_band'>;
}

/**
 * Phase3SemanticResult — result from the VSS (vector similarity search) endpoint.
 *
 * Clusters retrieved by cosine distance against a query embedding produced by
 * all-MiniLM-L6-v2.  Scores reflect true vector similarity, not keyword matching.
 *
 * Enriched with Growth Potential Score from phase3_leaderboard.csv and
 * representative patent metadata from phase3_search_base.parquet.
 */
export interface Phase3SemanticResult {
  clusterLabel: number;
  clusterName: string;
  /** TF-IDF term list (scores stripped) — what the embedding was built from */
  topTerms: string[];
  /** Text used to build the cluster embedding (name + top terms concatenated) */
  embeddingText: string;
  /**
   * Cosine similarity to the query vector, expressed as 0–100 integer.
   * Higher = more semantically similar.
   */
  semanticSimilarity: number;
  /** Raw cosine distance (0–2). Lower = more similar. For display only. */
  semanticDistance: number;
  /** Growth Potential Score 0–100 (growth_potential_score × 100, rounded) */
  growthPotentialScore: number;
  growthPotentialRank: number;
  /** Representative patent title from phase3_search_base.parquet (may be empty) */
  sampleTitle: string;
  /** Survival/impact band label from phase3_search_base.parquet (may be empty) */
  summaryBand: string;
  // ── Score components from phase3_leaderboard.csv ──────────────────────────
  /**
   * Survival Percentile — ROUND((200 − survival_rank) / 199 × 100).
   * Rank-based: rank 1 → 100th percentile, rank 200 → 0th percentile.
   * Guaranteed 0–100. Matches the GPS composition formula.
   */
  survivalScore: number;
  /**
   * Impact Percentile — ROUND((200 − impact_rank) / 199 × 100).
   * NOT pred_impact_score (log-scale regression output, unbounded).
   * Guaranteed 0–100.
   */
  impactScore: number;
  /**
   * Quality Percentile — ROUND((200 − quality_rank) / 199 × 100).
   * Guaranteed 0–100.
   */
  qualityScore: number;
  survivalRank: number;
  impactRank: number;
  qualityRank: number;
  /**
   * Position in the vector-similarity result list (1-based).
   * Assigned client-side immediately after the search response arrives.
   * Remains stable across all selection changes — never recomputed from render order.
   */
  searchRank?: number;
}
