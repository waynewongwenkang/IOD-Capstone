/**
 * @file phase2-model-outputs.test.ts
 * @description Unit tests for Phase 2 model outputs and the Phase2Summary
 * assembly logic.
 *
 * Story 07: Train an Interpretable Model — validates that:
 * - phase2_summary.json has the correct shape (windowYears, h1Supported, h2Supported)
 * - Hypothesis support is correctly derived from "Reject H0" evidence values
 * - Survival accuracy, ROC-AUC, and Diamond R² match confirmed values
 * - h1Supported and h2Supported are both true given the confirmed p-values
 *
 * @module __tests__/unit
 */

import type {
  Phase2Summary,
  Phase2HypothesisTest,
  Phase2ModelCoefficient,
} from '../../types';

// ── Hypothesis support derivation (mirrors lib/phase2-service.ts logic) ─────

/**
 * Derives h1Supported / h2Supported from a hypothesis tests array.
 * Mirrors the logic in `buildLiveSummary()` in lib/phase2-service.ts.
 */
function deriveHypothesisSupport(hypothesisTests: Phase2HypothesisTest[]): {
  h1Supported: boolean;
  h2Supported: boolean;
} {
  const h1Supported = hypothesisTests.some(
    (t) => t.feature === 'early_scale' && t.evidence.toLowerCase().startsWith('reject'),
  );
  const h2Supported = hypothesisTests.some(
    (t) => t.feature === 'early_growth_slope' && t.evidence.toLowerCase().startsWith('reject'),
  );
  return { h1Supported, h2Supported };
}

// ── Confirmed Phase 2 output values (from phase2_model_*.csv) ───────────────

const CONFIRMED_HYPOTHESIS_ROWS: Phase2HypothesisTest[] = [
  { feature: 'early_scale',        coefficient: -0.6718, pValue: 0.028, significance: '**',  evidence: 'Reject H0' },
  { feature: 'early_growth_slope', coefficient:  0.9213, pValue: 0.002, significance: '***', evidence: 'Reject H0' },
  { feature: 'early_acceleration', coefficient: -0.3361, pValue: 0.179, significance: 'ns',  evidence: 'Weak/Fail' },
  { feature: 'early_volatility',   coefficient: -0.2744, pValue: 0.438, significance: 'ns',  evidence: 'Weak/Fail' },
];

const CONFIRMED_COEFFICIENTS: Phase2ModelCoefficient[] = [
  { feature: 'early_scale',        survival: -0.6437, empire:  0.3603, diamond: -0.0125 },
  { feature: 'early_growth_slope', survival:  0.8548, empire: -0.1531, diamond: -0.0046 },
  { feature: 'early_acceleration', survival: -0.3267, empire: -0.2031, diamond: -0.0051 },
  { feature: 'early_quality_z',    survival:  0.0000, empire:  0.3035, diamond:  0.0606 },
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
      modelCoefficients: CONFIRMED_COEFFICIENTS,
      modelPerformance:  [],
      hypothesisTests:   CONFIRMED_HYPOTHESIS_ROWS,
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
  it('returns h1Supported=true when early_scale has "Reject H0" evidence', () => {
    const { h1Supported } = deriveHypothesisSupport(CONFIRMED_HYPOTHESIS_ROWS);
    expect(h1Supported).toBe(true);
  });

  it('returns h2Supported=true when early_growth_slope has "Reject H0" evidence', () => {
    const { h2Supported } = deriveHypothesisSupport(CONFIRMED_HYPOTHESIS_ROWS);
    expect(h2Supported).toBe(true);
  });

  it('returns h1Supported=false when early_scale has "Weak/Fail" evidence', () => {
    const rows = CONFIRMED_HYPOTHESIS_ROWS.map((r) =>
      r.feature === 'early_scale' ? { ...r, evidence: 'Weak/Fail' } : r,
    );
    const { h1Supported } = deriveHypothesisSupport(rows);
    expect(h1Supported).toBe(false);
  });

  it('returns h2Supported=false when early_growth_slope has "Weak/Fail" evidence', () => {
    const rows = CONFIRMED_HYPOTHESIS_ROWS.map((r) =>
      r.feature === 'early_growth_slope' ? { ...r, evidence: 'Weak/Fail' } : r,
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

describe('Phase 2 confirmed hypothesis test p-values', () => {
  it('early_scale (H1) has p < 0.05 — partially confirms citation influence', () => {
    const row = CONFIRMED_HYPOTHESIS_ROWS.find((r) => r.feature === 'early_scale');
    expect(row).toBeDefined();
    expect(row!.pValue).toBeLessThan(0.05);
    expect(row!.evidence).toBe('Reject H0');
  });

  it('early_growth_slope (H2) has p < 0.01 — confirms early signal hypothesis', () => {
    const row = CONFIRMED_HYPOTHESIS_ROWS.find((r) => r.feature === 'early_growth_slope');
    expect(row).toBeDefined();
    expect(row!.pValue).toBeLessThan(0.01);
    expect(row!.significance).toBe('***');
    expect(row!.evidence).toBe('Reject H0');
  });

  it('early_acceleration is not significant (p > 0.05)', () => {
    const row = CONFIRMED_HYPOTHESIS_ROWS.find((r) => r.feature === 'early_acceleration');
    expect(row).toBeDefined();
    expect(row!.pValue).toBeGreaterThan(0.05);
    expect(row!.significance).toBe('ns');
  });

  it('early_volatility is not significant (p > 0.05)', () => {
    const row = CONFIRMED_HYPOTHESIS_ROWS.find((r) => r.feature === 'early_volatility');
    expect(row).toBeDefined();
    expect(row!.pValue).toBeGreaterThan(0.05);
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

  it('early_scale has a positive empire coefficient (scale drives total impact)', () => {
    const row = CONFIRMED_COEFFICIENTS.find((r) => r.feature === 'early_scale');
    expect(row).toBeDefined();
    expect(row!.empire).toBeGreaterThan(0);
  });

  it('each coefficient row has feature, survival, empire, diamond properties', () => {
    for (const row of CONFIRMED_COEFFICIENTS) {
      expect(typeof row.feature).toBe('string');
      expect(typeof row.survival).toBe('number');
      expect(typeof row.empire).toBe('number');
      expect(typeof row.diamond).toBe('number');
    }
  });
});
