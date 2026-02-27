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
// ⚠️  PLACEHOLDER SCHEMAS — column names and types are based on design intent.
// Update this entire section once phase2_growth_drivers.ipynb is complete and
// the actual Parquet files (early_stage_features.parquet, growth_labels.parquet,
// model_outputs.parquet) have been inspected.
// Also update: data/outputs/phase2/README.md
// =============================================================================

/**
 * Early-stage features extracted using only the first EARLY_WINDOW_YEARS of data.
 * No future information is permitted in these fields.
 *
 * ⚠️  Placeholder — verify all column names against actual Parquet output.
 * Parquet: data/outputs/phase2/early_stage_features.parquet
 */
export interface EarlyStageFeatures {
  clusterId: number;
  clusterName: string;
  earlyGrowthRate: number;
  growthVolatility: number;
  initialTechSize: number;
  earlyCitationIntensity: number;
  citationWeightedImpact: number;
  citationDispersion: number;
  /** Number of early years used — must equal EARLY_WINDOW_YEARS constant */
  windowYears: number;
}

/**
 * Growth label assigned to a cluster based on its full historical trajectory.
 * Labels are derived post hoc and must NOT be used in Phase 1 or feature engineering.
 *
 * Parquet: data/outputs/phase2/growth_labels.parquet
 */
export interface GrowthLabel {
  clusterId: number;
  clusterName: string;
  label: 'LONG_TERM' | 'SHORT_LIVED';
}

/**
 * Interpretable driver importance output from Phase 2 model.
 *
 * Parquet: data/outputs/phase2/model_outputs.parquet
 */
export interface DriverImportance {
  feature: string;
  importance: number;
  direction: 'positive' | 'negative';
}

/**
 * Shape of the /api/phase2/summary response.
 */
export interface Phase2Summary {
  windowYears: number;
  totalClusters: number;
  longTermCount: number;
  shortLivedCount: number;
  topDrivers: DriverImportance[];
  features: EarlyStageFeatures[];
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
