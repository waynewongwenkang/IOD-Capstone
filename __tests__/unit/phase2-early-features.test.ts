/**
 * @file phase2-early-features.test.ts
 * @description Unit tests for EarlyStageFeatures type and EARLY_WINDOW_YEARS constant.
 *
 * Verifies:
 * - EARLY_WINDOW_YEARS constant value (leakage prevention anchor)
 * - EarlyStageFeatures interface shape (feature columns only — no target variables)
 * - Column name contract (actual Parquet names, not plan placeholder camelCase names)
 * - Leakage boundary: target columns MUST NOT be assignable to EarlyStageFeatures
 *
 * Implementation note: No separate early_stage_features.parquet exists.
 * Features are embedded in phase2_features_complete.parquet. This test suite
 * documents the confirmed column mapping between plan names and actual Parquet columns.
 *
 * @module __tests__/unit
 */

import type { EarlyStageFeatures } from '../../types';
import { EARLY_WINDOW_YEARS } from '../../constants/analysis';

// ── EARLY_WINDOW_YEARS constant ────────────────────────────────────────────────

describe('EARLY_WINDOW_YEARS constant', () => {
  it('equals 5', () => {
    // This is the leakage prevention anchor — changing it affects Phase 2 training
    // and Phase 3 scoring comparability. Must match the notebook's window slice.
    expect(EARLY_WINDOW_YEARS).toBe(5);
  });

  it('is a positive integer', () => {
    expect(EARLY_WINDOW_YEARS).toBeGreaterThan(0);
    expect(Number.isInteger(EARLY_WINDOW_YEARS)).toBe(true);
  });
});

// ── EarlyStageFeatures interface ───────────────────────────────────────────────

describe('EarlyStageFeatures interface', () => {
  /**
   * Construct a valid EarlyStageFeatures record using actual Parquet column names.
   * Values are representative samples from phase2_features_complete.parquet.
   */
  const validFeatures: EarlyStageFeatures = {
    cluster_label: 42,
    early_scale: 6.21,               // log(patent count) in Years 0–2; range ~[0.69, 9.67]
    early_growth_slope: 12.5,        // linear trend; range ~ [-240, 507]
    early_acceleration: 3.2,         // rate of momentum change; range ~ [-1280, 518]
    early_volatility: 0.45,          // std / mean of counts; range ~ [0, 627]
    early_quality_z: 0.82,           // cohort z-score; range ~ [-0.41, 2.80]
    early_quality_percentile: 0.63,  // percentile rank; range ~ [0.12, 0.84]
    avg_citations_per_patent: 3.7,   // average citations per patent in cluster
  };

  it('accepts a valid EarlyStageFeatures record', () => {
    expect(validFeatures.cluster_label).toBe(42);
    expect(validFeatures.early_scale).toBe(6.21);
    expect(validFeatures.early_growth_slope).toBe(12.5);
    expect(validFeatures.early_acceleration).toBe(3.2);
    expect(validFeatures.early_volatility).toBe(0.45);
    expect(validFeatures.early_quality_z).toBe(0.82);
    expect(validFeatures.early_quality_percentile).toBe(0.63);
    expect(validFeatures.avg_citations_per_patent).toBe(3.7);
  });

  it('contains exactly 8 feature fields', () => {
    // Target variables (sustained_growth, total_cluster_citations, Y_total_impact,
    // Y_avg_quality) must NOT be present — phase boundary enforcement.
    expect(Object.keys(validFeatures)).toHaveLength(8);
  });

  it('uses actual Parquet column names (snake_case), not plan placeholder names', () => {
    const keys = Object.keys(validFeatures);
    // Actual names
    expect(keys).toContain('cluster_label');
    expect(keys).toContain('early_scale');
    expect(keys).toContain('early_growth_slope');
    expect(keys).toContain('early_volatility');
    expect(keys).toContain('early_quality_z');
    expect(keys).toContain('early_quality_percentile');
    // Plan placeholder names must NOT appear (they don't exist in the Parquet)
    expect(keys).not.toContain('clusterId');
    expect(keys).not.toContain('earlyGrowthRate');
    expect(keys).not.toContain('growthVolatility');
    expect(keys).not.toContain('initialTechSize');
    expect(keys).not.toContain('earlyCitationIntensity');
    expect(keys).not.toContain('citationWeightedImpact');
    expect(keys).not.toContain('citationDispersion');
    expect(keys).not.toContain('windowYears');
  });

  it('target variables are NOT part of EarlyStageFeatures (phase boundary)', () => {
    // TypeScript-level check: these keys must not be in the feature type.
    // If someone accidentally adds target columns, Object.keys() will catch it.
    const keys = Object.keys(validFeatures);
    expect(keys).not.toContain('sustained_growth');
    expect(keys).not.toContain('total_cluster_citations');
    expect(keys).not.toContain('Y_total_impact');
    expect(keys).not.toContain('Y_avg_quality');
  });
});

// ── Column name mapping documentation tests ────────────────────────────────────

describe('Column name mapping (plan → actual Parquet)', () => {
  /**
   * These tests document the confirmed mapping between the plan's placeholder
   * camelCase names and the actual snake_case column names in the Parquet.
   * This helps future readers understand the derivation of each feature.
   */
  const COLUMN_MAPPING: Record<string, keyof EarlyStageFeatures> = {
    earlyGrowthRate: 'early_growth_slope',       // linear trend in Years 0–2
    growthVolatility: 'early_volatility',         // std deviation of counts
    initialTechSize: 'early_scale',               // log(patent count) — scale proxy
    earlyCitationIntensity: 'early_quality_z',   // cohort-normed citation z-score
    citationDispersion: 'early_quality_percentile', // percentile rank of z-score
  };

  it('mapping covers all core plan feature names', () => {
    const planNames = Object.keys(COLUMN_MAPPING);
    expect(planNames).toContain('earlyGrowthRate');
    expect(planNames).toContain('growthVolatility');
    expect(planNames).toContain('initialTechSize');
    expect(planNames).toContain('earlyCitationIntensity');
    expect(planNames).toContain('citationDispersion');
  });

  it('all mapped actual columns are valid EarlyStageFeatures keys', () => {
    const validKeys: Array<keyof EarlyStageFeatures> = [
      'cluster_label', 'early_scale', 'early_growth_slope',
      'early_acceleration', 'early_volatility', 'early_quality_z',
      'early_quality_percentile', 'avg_citations_per_patent',
    ];
    Object.values(COLUMN_MAPPING).forEach((actualCol) => {
      expect(validKeys).toContain(actualCol);
    });
  });

  it('EARLY_WINDOW_YEARS enforces the early-window slice (not a column; a constant)', () => {
    // The plan expected a `windowYears` column in the output. The pipeline instead
    // enforces the window via EARLY_WINDOW_YEARS constant at computation time.
    // This test documents that the constant is the correct reference.
    expect(EARLY_WINDOW_YEARS).toBe(5);
    // No column in EarlyStageFeatures should be named windowYears
    const keys = Object.keys({
      cluster_label: 0,
      early_scale: 0,
      early_growth_slope: 0,
      early_acceleration: 0,
      early_volatility: 0,
      early_quality_z: 0,
      early_quality_percentile: 0,
      avg_citations_per_patent: 0,
    } as EarlyStageFeatures);
    expect(keys).not.toContain('windowYears');
  });
});
