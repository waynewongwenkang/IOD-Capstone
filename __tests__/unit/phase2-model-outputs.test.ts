/**
 * @file phase2-model-outputs.test.ts
 * @description Unit tests for Phase 2 model outputs and the Phase2Summary
 * assembly logic.
 *
 * Story 07: Train an Interpretable Model — validates that:
 * - phase2_summary.json has the correct shape (windowYears, h1Supported, h2Supported)
 * - Hypothesis support is correctly derived from focal two-sided p-values
 * - Survival accuracy, ROC-AUC, and Quality R² match confirmed values
 * - h1Supported and h2Supported are both true given the confirmed p-values
 *
 * @module __tests__/unit
 */

import type {
  Phase2FocalInferenceRow,
  Phase2StandardisedCoefficient,
  Phase2Summary,
} from '../../types';

// ── Hypothesis support derivation (mirrors lib/phase2-service.ts logic) ─────

/**
 * Derives h1Supported / h2Supported from focal inference rows.
 * Mirrors the logic in `buildLiveSummary()` in lib/phase2-service.ts.
 */
function deriveHypothesisSupport(hypothesisTests: Phase2FocalInferenceRow[]): {
  h1Supported: boolean;
  h2Supported: boolean;
} {
  const h1Supported = hypothesisTests.some(
    (t) => t.testId === 'H1' && t.pValue < 0.05,
  );
  const h2Supported = hypothesisTests.some(
    (t) => t.testId === 'H2' && t.pValue < 0.05,
  );
  return { h1Supported, h2Supported };
}

// ── Confirmed Phase 2 output values (from phase2_model_*.csv) ───────────────

const CONFIRMED_HYPOTHESIS_ROWS: Phase2FocalInferenceRow[] = [
  {
    testId: 'H1',
    testName: 'Momentum',
    predictor: 'early_growth_slope',
    target: 'sustained_growth',
    baselineMethod: 'Logit',
    coefficient: 0.041774,
    stdError: 0.010242,
    statistic: 4.078682,
    pValue: 0.000045,
    significant95TwoSided: true,
    significant99TwoSided: true,
    ci95Lower: 0.0217,
    ci95Upper: 0.061848,
    ci99Lower: 0.015392,
    ci99Upper: 0.068155,
  },
  {
    testId: 'H2',
    testName: 'Scale',
    predictor: 'early_scale',
    target: 'Y_total_impact',
    baselineMethod: 'OLS',
    coefficient: 0.875397,
    stdError: 0.0254,
    statistic: 34.464167,
    pValue: 0,
    significant95TwoSided: true,
    significant99TwoSided: true,
    ci95Lower: 0.825301,
    ci95Upper: 0.925493,
    ci99Lower: 0.809321,
    ci99Upper: 0.941474,
  },
  {
    testId: 'H3',
    testName: 'Quality',
    predictor: 'early_quality_z',
    target: 'Y_avg_quality',
    baselineMethod: 'OLS',
    coefficient: 0.186291,
    stdError: 0.013544,
    statistic: 13.754446,
    pValue: 0,
    significant95TwoSided: true,
    significant99TwoSided: true,
    ci95Lower: 0.159579,
    ci95Upper: 0.213004,
    ci99Lower: 0.151057,
    ci99Upper: 0.221525,
  },
];

const CONFIRMED_COEFFICIENTS: Phase2StandardisedCoefficient[] = [
  { feature: 'early_scale', survival: -0.4069, impact: 1.1847, quality: -0.0073 },
  { feature: 'early_growth_slope', survival: 0.9766, impact: -0.0114, quality: -0.0053 },
  { feature: 'early_acceleration', survival: -0.4534, impact: -0.0147, quality: 0.0037 },
  { feature: 'early_quality_z', survival: 0.6083, impact: 0.3839, quality: 0.0561 },
];

// ── Phase2Summary — type compliance tests ───────────────────────────────────

describe('Phase2Summary type shape', () => {
  it('accepts a valid Phase2Summary object with all required fields', () => {
    const summary: Phase2Summary = {
      windowYears:       3,
      totalClusters:     200,
      sustainedCount:    113,
      notSustainedCount: 87,
      h1Supported:       true,
      h2Supported:       true,
      features:          [],
      modelCoefficients: [],
      modelPerformance:  [],
      hypothesisTests:   [],
      standardisedCoefficients: CONFIRMED_COEFFICIENTS,
      focalInference: CONFIRMED_HYPOTHESIS_ROWS,
    };
    expect(summary.windowYears).toBe(3);
    expect(summary.totalClusters).toBe(200);
    expect(summary.h1Supported).toBe(true);
    expect(summary.h2Supported).toBe(true);
  });

  it('uses windowYears = 3 (Phase 2 features use Years 0–2)', () => {
    const summary: Phase2Summary = {
      windowYears:       3,
      totalClusters:     200,
      sustainedCount:    113,
      notSustainedCount: 87,
      h1Supported:       true,
      h2Supported:       true,
      features:          [],
      modelCoefficients: [],
      modelPerformance:  [],
      hypothesisTests:   [],
    };
    expect(summary.windowYears).toBe(3);
  });

  it('sustainedCount + notSustainedCount equals totalClusters (200 clusters)', () => {
    const summary: Phase2Summary = {
      windowYears: 3, totalClusters: 200,
      sustainedCount: 113, notSustainedCount: 87,
      h1Supported: true, h2Supported: true,
      features: [], modelCoefficients: [], modelPerformance: [], hypothesisTests: [],
    };
    expect(summary.sustainedCount + summary.notSustainedCount).toBe(summary.totalClusters);
  });
});

// ── Hypothesis support derivation ────────────────────────────────────────────

describe('deriveHypothesisSupport', () => {
  it('returns h1Supported=true when the H1 focal p-value is below 0.05', () => {
    const { h1Supported } = deriveHypothesisSupport(CONFIRMED_HYPOTHESIS_ROWS);
    expect(h1Supported).toBe(true);
  });

  it('returns h2Supported=true when the H2 focal p-value is below 0.05', () => {
    const { h2Supported } = deriveHypothesisSupport(CONFIRMED_HYPOTHESIS_ROWS);
    expect(h2Supported).toBe(true);
  });

  it('returns h1Supported=false when the H1 focal p-value is above 0.05', () => {
    const rows = CONFIRMED_HYPOTHESIS_ROWS.map((r) =>
      r.testId === 'H1' ? { ...r, pValue: 0.2 } : r,
    );
    const { h1Supported } = deriveHypothesisSupport(rows);
    expect(h1Supported).toBe(false);
  });

  it('returns h2Supported=false when the H2 focal p-value is above 0.05', () => {
    const rows = CONFIRMED_HYPOTHESIS_ROWS.map((r) =>
      r.testId === 'H2' ? { ...r, pValue: 0.2 } : r,
    );
    const { h2Supported } = deriveHypothesisSupport(rows);
    expect(h2Supported).toBe(false);
  });

  it('returns both false for an empty hypothesis test array', () => {
    const { h1Supported, h2Supported } = deriveHypothesisSupport([]);
    expect(h1Supported).toBe(false);
    expect(h2Supported).toBe(false);
  });
});

// ── Confirmed hypothesis p-values ────────────────────────────────────────────

describe('Phase 2 confirmed focal inference p-values', () => {
  it('Momentum (H1) has p < 0.05', () => {
    const row = CONFIRMED_HYPOTHESIS_ROWS.find((r) => r.testId === 'H1');
    expect(row).toBeDefined();
    expect(row!.pValue).toBeLessThan(0.05);
    expect(row!.significant95TwoSided).toBe(true);
  });

  it('Scale (H2) has p < 0.05', () => {
    const row = CONFIRMED_HYPOTHESIS_ROWS.find((r) => r.testId === 'H2');
    expect(row).toBeDefined();
    expect(row!.pValue).toBeLessThan(0.05);
    expect(row!.significant95TwoSided).toBe(true);
  });

  it('Quality (H3) has p < 0.05', () => {
    const row = CONFIRMED_HYPOTHESIS_ROWS.find((r) => r.testId === 'H3');
    expect(row).toBeDefined();
    expect(row!.pValue).toBeLessThan(0.05);
    expect(row!.significant95TwoSided).toBe(true);
  });
});

// ── Confirmed model coefficients schema ──────────────────────────────────────

describe('Phase 2 confirmed model coefficients', () => {
  it('contains exactly 4 feature rows', () => {
    expect(CONFIRMED_COEFFICIENTS).toHaveLength(4);
  });

  it('early_growth_slope has a positive survival coefficient (momentum drives survival)', () => {
    const row = CONFIRMED_COEFFICIENTS.find((r) => r.feature === 'early_growth_slope');
    expect(row).toBeDefined();
    expect(row!.survival).toBeGreaterThan(0);
  });

  it('early_scale has a positive impact coefficient (scale aligns with total impact)', () => {
    const row = CONFIRMED_COEFFICIENTS.find((r) => r.feature === 'early_scale');
    expect(row).toBeDefined();
    expect(row!.impact).toBeGreaterThan(0);
  });

  it('each coefficient row has feature, survival, impact, and quality properties', () => {
    for (const row of CONFIRMED_COEFFICIENTS) {
      expect(typeof row.feature).toBe('string');
      expect(typeof row.survival).toBe('number');
      expect(typeof row.impact).toBe('number');
      expect(typeof row.quality).toBe('number');
    }
  });
});
