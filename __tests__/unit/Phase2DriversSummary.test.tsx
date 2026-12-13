/**
 * @file Phase2DriversSummary.test.tsx
 * @description Unit tests for Phase 2 web-layer components:
 *   - Phase2DriversSummary (main orchestrating component)
 *   - ModelPerformanceCards
 *   - HypothesisTestsTable
 *
 * Story 07: Train an Interpretable Model — web-layer acceptance tests.
 * Verifies that confirmed Phase 2 outputs (Survival 78.3%, ROC-AUC 0.845,
 * Diamond R² 0.569, H1 confirmed, H2 confirmed) are surfaced correctly.
 *
 * @module __tests__/unit
 */

import React from 'react';
import { render, screen } from '@testing-library/react';

import Phase2DriversSummary from '../../app/components/phases/Phase2DriversSummary/index';
import ModelPerformanceCards from '../../app/components/phases/Phase2DriversSummary/ModelPerformanceCards';
import HypothesisTestsTable from '../../app/components/phases/Phase2DriversSummary/HypothesisTestsTable';
import type {
  Phase2Summary,
  Phase2ModelCoefficient,
  Phase2ModelPerformance,
  Phase2HypothesisTest,
} from '../../types';

// ── Mock next/dynamic so CoefficientsChart renders as a stub ────────────────

jest.mock('next/dynamic', () => {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const MockChart = ({ coefficients }: any) => (
    <div data-testid="trilemma-chart">
      {coefficients?.length
        ? `${coefficients.length} features`
        : 'No coefficients'}
    </div>
  );
  MockChart.displayName = 'MockCoefficientsChart';
  return () => MockChart;
});

// ── Confirmed Phase 2 model outputs (from phase2_model_*.csv) ───────────────

const MOCK_COEFFICIENTS: Phase2ModelCoefficient[] = [
  { feature: 'early_scale',         survival: -0.6437, empire:  0.3603, diamond: -0.0125 },
  { feature: 'early_growth_slope',  survival:  0.8548, empire: -0.1531, diamond: -0.0046 },
  { feature: 'early_acceleration',  survival: -0.3267, empire: -0.2031, diamond: -0.0051 },
  { feature: 'early_quality_z',     survival:  0.0000, empire:  0.3035, diamond:  0.0606 },
];

const MOCK_PERFORMANCE: Phase2ModelPerformance[] = [
  { model: 'Survival (Logistic)', metric: 'Accuracy',  value: 0.7833, description: 'Correctly predicted survival 78% of the time' },
  { model: 'Survival (Logistic)', metric: 'ROC-AUC',   value: 0.845,  description: 'Strong ability to distinguish survivors' },
  { model: 'Empire (Ridge)',      metric: 'MAE',        value: 0.545,  description: 'Mean absolute error on Total Impact' },
  { model: 'Diamond (Ridge)',     metric: 'R2 Score',   value: 0.569,  description: 'Strong prediction of future quality' },
  { model: 'Diamond (Ridge)',     metric: 'MAE',        value: 0.032,  description: 'Mean absolute error on future quality percentile' },
];

const MOCK_HYPOTHESIS_TESTS: Phase2HypothesisTest[] = [
  { feature: 'early_scale',        coefficient: -0.6718, pValue: 0.028, significance: '**',  evidence: 'Reject H0' },
  { feature: 'early_growth_slope', coefficient:  0.9213, pValue: 0.002, significance: '***', evidence: 'Reject H0' },
  { feature: 'early_acceleration', coefficient: -0.3361, pValue: 0.179, significance: 'ns',  evidence: 'Weak/Fail' },
  { feature: 'early_volatility',   coefficient: -0.2744, pValue: 0.438, significance: 'ns',  evidence: 'Weak/Fail' },
];

const MOCK_SUMMARY: Phase2Summary = {
  windowYears:       3,
  totalClusters:     200,
  sustainedCount:    113,
  notSustainedCount: 87,
  h1Supported:       true,
  h2Supported:       true,
  features:          [],
  modelCoefficients: MOCK_COEFFICIENTS,
  modelPerformance:  MOCK_PERFORMANCE,
  hypothesisTests:   MOCK_HYPOTHESIS_TESTS,
};

// ── Phase2DriversSummary (main) ─────────────────────────────────────────────

describe('Phase2DriversSummary', () => {
  it('renders the cluster overview stats', () => {
    render(<Phase2DriversSummary summary={MOCK_SUMMARY} />);
    expect(screen.getByText('200')).toBeInTheDocument();
    expect(screen.getByText('113')).toBeInTheDocument();
    expect(screen.getByText('87')).toBeInTheDocument();
  });

  it('renders the survival rate percentage', () => {
    render(<Phase2DriversSummary summary={MOCK_SUMMARY} />);
    // 113 / 200 * 100 = 56.5%
    expect(screen.getByText('56.5%')).toBeInTheDocument();
  });

  it('renders the Trilemma section heading', () => {
    render(<Phase2DriversSummary summary={MOCK_SUMMARY} />);
    expect(screen.getByText('The Technology Trilemma')).toBeInTheDocument();
  });

  it('renders the trilemma chart stub with correct feature count', () => {
    render(<Phase2DriversSummary summary={MOCK_SUMMARY} />);
    expect(screen.getByTestId('trilemma-chart')).toBeInTheDocument();
    expect(screen.getByTestId('trilemma-chart')).toHaveTextContent('4 features');
  });

  it('renders the Model Validity section heading', () => {
    render(<Phase2DriversSummary summary={MOCK_SUMMARY} />);
    expect(screen.getByText('Model Validity')).toBeInTheDocument();
  });

  it('renders the Hypothesis Tests section heading', () => {
    render(<Phase2DriversSummary summary={MOCK_SUMMARY} />);
    expect(screen.getByText('Hypothesis Tests')).toBeInTheDocument();
  });

  it('renders 56.5% survival rate as stat card', () => {
    render(<Phase2DriversSummary summary={MOCK_SUMMARY} />);
    expect(screen.getByText('Survival Rate')).toBeInTheDocument();
  });

  it('handles zero clusters without crashing (edge case)', () => {
    const emptySummary: Phase2Summary = {
      ...MOCK_SUMMARY,
      totalClusters: 0,
      sustainedCount: 0,
      notSustainedCount: 0,
      modelCoefficients: [],
      modelPerformance: [],
      hypothesisTests: [],
    };
    render(<Phase2DriversSummary summary={emptySummary} />);
    // Should render dash for zero-division guard
    expect(screen.getByText('—')).toBeInTheDocument();
  });
});

// ── ModelPerformanceCards ───────────────────────────────────────────────────

describe('ModelPerformanceCards', () => {
  it('renders a card for each unique model group', () => {
    render(<ModelPerformanceCards performance={MOCK_PERFORMANCE} />);
    // Survival, Empire, Diamond model sections should appear
    expect(screen.getByText('Survival')).toBeInTheDocument();
    expect(screen.getByText('Empire')).toBeInTheDocument();
    expect(screen.getByText('Diamond')).toBeInTheDocument();
  });

  it('displays Survival accuracy as 78.2% (first metric card for survival)', () => {
    render(<ModelPerformanceCards performance={MOCK_PERFORMANCE} />);
    // Value 0.7833 → "78.3%" (displayed as percentage since < 1.1)
    expect(screen.getByText('78.3%')).toBeInTheDocument();
  });

  it('displays ROC-AUC value', () => {
    render(<ModelPerformanceCards performance={MOCK_PERFORMANCE} />);
    // 0.845 formatted to 4 decimal places for ROC-AUC ("0.8450")
    expect(screen.getByText('0.8450')).toBeInTheDocument();
  });

  it('renders an empty state message when no performance data', () => {
    render(<ModelPerformanceCards performance={[]} />);
    expect(screen.getByText(/not yet available/i)).toBeInTheDocument();
  });

  it('renders metric descriptions for readability', () => {
    render(<ModelPerformanceCards performance={MOCK_PERFORMANCE} />);
    expect(screen.getByText('Correctly predicted survival 78% of the time')).toBeInTheDocument();
  });
});

// ── HypothesisTestsTable ────────────────────────────────────────────────────

describe('HypothesisTestsTable', () => {
  it('renders all four feature rows', () => {
    render(<HypothesisTestsTable hypothesisTests={MOCK_HYPOTHESIS_TESTS} />);
    expect(screen.getByText('Early Scale')).toBeInTheDocument();
    expect(screen.getByText('Growth Momentum')).toBeInTheDocument();
    expect(screen.getByText('Acceleration')).toBeInTheDocument();
    expect(screen.getByText('Volatility')).toBeInTheDocument();
  });

  it('renders significance star pills', () => {
    render(<HypothesisTestsTable hypothesisTests={MOCK_HYPOTHESIS_TESTS} />);
    expect(screen.getByText('**')).toBeInTheDocument();
    expect(screen.getByText('***')).toBeInTheDocument();
  });

  it('renders "Reject H0" evidence for H1 and H2 features', () => {
    render(<HypothesisTestsTable hypothesisTests={MOCK_HYPOTHESIS_TESTS} />);
    const rejectBadges = screen.getAllByText('Reject H0');
    expect(rejectBadges).toHaveLength(2);
  });

  it('renders "Weak/Fail" evidence for non-significant features', () => {
    render(<HypothesisTestsTable hypothesisTests={MOCK_HYPOTHESIS_TESTS} />);
    const failBadges = screen.getAllByText('Weak/Fail');
    expect(failBadges).toHaveLength(2);
  });

  it('renders an empty state when no hypothesis test data', () => {
    render(<HypothesisTestsTable hypothesisTests={[]} />);
    expect(screen.getByText(/hypothesis test data not yet available/i)).toBeInTheDocument();
  });

  it('renders column headers for statistical output', () => {
    render(<HypothesisTestsTable hypothesisTests={MOCK_HYPOTHESIS_TESTS} />);
    expect(screen.getByText('Feature')).toBeInTheDocument();
    expect(screen.getByText(/p.value/i)).toBeInTheDocument();
    expect(screen.getByText('Evidence')).toBeInTheDocument();
  });
});
