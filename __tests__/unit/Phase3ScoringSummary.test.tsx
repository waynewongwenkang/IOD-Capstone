/**
 * @file Phase3ScoringSummary.test.tsx
 * @description Unit tests for the Phase 3 ScoringSummary component tree.
 * Tests ClusterScoreRow, RankedClusterList, ScoringHeader, ScoringCaption,
 * and the Phase3ScoringSummary index component.
 * @module __tests__/unit
 */

import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';

import ClusterScoreRow   from '../../app/components/phases/Phase3ScoringSummary/ClusterScoreRow';
import RankedClusterList from '../../app/components/phases/Phase3ScoringSummary/RankedClusterList';
import ScoringHeader     from '../../app/components/phases/Phase3ScoringSummary/ScoringHeader';
import ScoringCaption    from '../../app/components/phases/Phase3ScoringSummary/ScoringCaption';
import ScoringValidationModal from '../../app/components/phases/Phase3ScoringSummary/ScoringValidationModal';
import Phase3ScoringSummary from '../../app/components/phases/Phase3ScoringSummary/index';

import type { TechScore, Phase3Summary } from '../../types';

// ── Shared fixtures ─────────────────────────────────────────────────────────

function makeTechScore(overrides: Partial<TechScore> = {}): TechScore {
  return {
    cluster_label:             1,
    cluster_name:              'Test Cluster',
    top_terms:                 ['machine learning', 'neural network'],
    sample_title:              'A sample patent title',
    birth_year:                1995,
    pred_survival_probability: 0.82,
    pred_impact_score:         0.75,
    pred_quality_score:        0.68,
    survival_rank:             1,
    impact_rank:               2,
    quality_rank:              3,
    survival_pct_rank:         0.98,
    impact_pct_rank:           0.92,
    quality_pct_rank:          0.85,
    growth_potential_score:    0.80,
    growth_potential_rank:     1,
    summary_band:              'High survival / High impact / High quality',
    ...overrides,
  };
}

const MOCK_LEADERBOARD: TechScore[] = Array.from({ length: 5 }, (_, i) =>
  makeTechScore({
    cluster_label:          i + 1,
    cluster_name:           `Cluster ${i + 1}`,
    growth_potential_rank:  i + 1,
    survival_rank:          i + 1,
    pred_survival_probability: 0.9 - i * 0.1,
    growth_potential_score: 0.85 - i * 0.05,
  })
);

const MOCK_SUMMARY: Phase3Summary = {
  windowYears:        3,
  totalScored:        50,
  trainingRows:       198,
  survivalAucRoc:     0.827,
  featureColumns:     ['early_scale', 'early_growth_slope', 'early_volatility'],
  leaderboard:        MOCK_LEADERBOARD,
  modelCoefficients:  [],
  rocPoints:          [],
  // All 5 mock rows are "High survival" → no "Other Bands" pill expected
  bandCounts:         { 'High survival / High impact / High quality': 50 },
};

// ── ClusterScoreRow ──────────────────────────────────────────────────────────

describe('ClusterScoreRow', () => {
  it('renders rank from growth_potential_rank', () => {
    render(<ClusterScoreRow score={makeTechScore({ growth_potential_rank: 3 })} />);
    expect(screen.getByText('#3')).toBeInTheDocument();
  });

  it('renders cluster_name as the cluster label', () => {
    render(<ClusterScoreRow score={makeTechScore({ cluster_name: 'Photovoltaics' })} />);
    expect(screen.getByText('Photovoltaics')).toBeInTheDocument();
  });

  it('renders birth_year with b. prefix', () => {
    render(<ClusterScoreRow score={makeTechScore({ birth_year: 2001 })} />);
    expect(screen.getByText('b.2001')).toBeInTheDocument();
  });

  it('renders first top_term as descriptor', () => {
    render(<ClusterScoreRow score={makeTechScore({ top_terms: ['solar cell', 'photovoltaic'] })} />);
    expect(screen.getByText('solar cell')).toBeInTheDocument();
  });

  it('renders percentage value for pred_survival_probability', () => {
    render(<ClusterScoreRow score={makeTechScore({ pred_survival_probability: 0.76 })} />);
    expect(screen.getByText('76%')).toBeInTheDocument();
  });

  it('renders GPS score (growth_potential_score × 100, rounded)', () => {
    render(<ClusterScoreRow score={makeTechScore({ growth_potential_score: 0.835 })} />);
    expect(screen.getByText('84')).toBeInTheDocument();
  });

  it('applies green color bar for prob >= 0.70', () => {
    const { container } = render(
      <ClusterScoreRow score={makeTechScore({ pred_survival_probability: 0.80 })} />
    );
    // JSDOM normalises hex → rgb(); #30d158 = rgb(48, 209, 88)
    expect(container.innerHTML).toContain('rgb(48, 209, 88)');
  });

  it('applies yellow color bar for prob between 0.40 and 0.69', () => {
    const { container } = render(
      <ClusterScoreRow score={makeTechScore({ pred_survival_probability: 0.55 })} />
    );
    // #ffd60a = rgb(255, 214, 10)
    expect(container.innerHTML).toContain('rgb(255, 214, 10)');
  });

  it('applies red color bar for prob < 0.40', () => {
    const { container } = render(
      <ClusterScoreRow score={makeTechScore({ pred_survival_probability: 0.25 })} />
    );
    // #ff453a = rgb(255, 69, 58)
    expect(container.innerHTML).toContain('rgb(255, 69, 58)');
  });

  it('renders "High" badge for High survival band', () => {
    render(<ClusterScoreRow score={makeTechScore({ summary_band: 'High survival / High impact / High quality' })} />);
    expect(screen.getByText('High')).toBeInTheDocument();
  });

  it('renders "Moderate" badge for Moderate survival band', () => {
    render(
      <ClusterScoreRow
        score={makeTechScore({ summary_band: 'Moderate survival / High impact / Moderate quality' })}
      />
    );
    expect(screen.getByText('Moderate')).toBeInTheDocument();
  });
});

// ── RankedClusterList ────────────────────────────────────────────────────────

describe('RankedClusterList', () => {
  it('renders a row for each score in the leaderboard', () => {
    render(<RankedClusterList leaderboard={MOCK_LEADERBOARD} displayLimit={20} />);
    // 5 mock entries → 5 rank labels
    expect(screen.getAllByText(/^#[0-9]+$/).length).toBe(5);
  });

  it('limits displayed rows to displayLimit', () => {
    render(<RankedClusterList leaderboard={MOCK_LEADERBOARD} displayLimit={3} />);
    expect(screen.getAllByText(/^#[0-9]+$/).length).toBe(3);
  });

  it('renders truncation footer when displayLimit < leaderboard length', () => {
    render(<RankedClusterList leaderboard={MOCK_LEADERBOARD} displayLimit={3} />);
    expect(screen.getByText(/showing top 3 of 5/i)).toBeInTheDocument();
  });

  it('renders column headers (Rank, Cluster, Survival Likelihood)', () => {
    render(<RankedClusterList leaderboard={MOCK_LEADERBOARD} />);
    expect(screen.getAllByText(/rank/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/cluster/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/survival likelihood/i).length).toBeGreaterThan(0);
  });

  it('renders GPS column header', () => {
    render(<RankedClusterList leaderboard={MOCK_LEADERBOARD} />);
    expect(screen.getByText('GPS')).toBeInTheDocument();
  });

  it('renders empty state message when leaderboard is empty', () => {
    render(<RankedClusterList leaderboard={[]} />);
    expect(screen.getByText(/leaderboard data not yet available/i)).toBeInTheDocument();
  });
});

// ── ScoringHeader ────────────────────────────────────────────────────────────

describe('ScoringHeader', () => {
  it('renders total candidates scored pill', () => {
    render(<ScoringHeader summary={MOCK_SUMMARY} />);
    expect(screen.getAllByText('50').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/candidates scored/i)).toBeInTheDocument();
  });

  it('renders top ranked shown pill with leaderboard length', () => {
    render(<ScoringHeader summary={MOCK_SUMMARY} />);
    expect(screen.getByText(MOCK_LEADERBOARD.length)).toBeInTheDocument();
    expect(screen.getByText(/top ranked shown/i)).toBeInTheDocument();
  });

  it('renders early window pill with windowYears', () => {
    render(<ScoringHeader summary={MOCK_SUMMARY} />);
    expect(screen.getByText('3 yrs')).toBeInTheDocument();
    expect(screen.getByText(/early window/i)).toBeInTheDocument();
  });

  it('renders High Survival Band count from bandCounts', () => {
    render(<ScoringHeader summary={MOCK_SUMMARY} />);
    expect(screen.getAllByText('50').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/high survival band/i)).toBeInTheDocument();
  });

  it('does not render Other Bands pill when all are high survival', () => {
    render(<ScoringHeader summary={MOCK_SUMMARY} />);
    expect(screen.queryByText(/other bands/i)).not.toBeInTheDocument();
  });

  it('renders Other Bands pill when some candidates are not high survival', () => {
    const summaryWithOther: Phase3Summary = {
      ...MOCK_SUMMARY,
      totalScored: 200,
      bandCounts: {
        'High survival / High impact / High quality': 140,
        'Moderate survival / High impact / Low quality': 60,
      },
    };
    render(<ScoringHeader summary={summaryWithOther} />);
    expect(screen.getByText('60')).toBeInTheDocument();
    expect(screen.getByText(/other bands/i)).toBeInTheDocument();
  });

  it('renders Survival AUC-ROC pill when survivalAucRoc > 0', () => {
    render(<ScoringHeader summary={MOCK_SUMMARY} />);
    expect(screen.getByText(/survival auc-roc/i)).toBeInTheDocument();
  });
});

// ── ScoringCaption ───────────────────────────────────────────────────────────

describe('ScoringCaption', () => {
  it('renders the disclaimer with windowYears interpolated', () => {
    render(<ScoringCaption windowYears={3} />);
    expect(
      screen.getByText(/scores reflect relative survival likelihood.*first 3 years/i)
    ).toBeInTheDocument();
  });

  it('renders "not a forecast or guarantee" language', () => {
    render(<ScoringCaption windowYears={3} />);
    expect(screen.getByText(/not a forecast or guarantee/i)).toBeInTheDocument();
  });

  it('updates displayed year count when windowYears changes', () => {
    render(<ScoringCaption windowYears={5} />);
    expect(
      screen.getByText(/first 5 years/i)
    ).toBeInTheDocument();
  });
});

// ── Phase3ScoringSummary (index) ─────────────────────────────────────────────

describe('Phase3ScoringSummary', () => {
  it('renders the section title', () => {
    render(<Phase3ScoringSummary summary={MOCK_SUMMARY} />);
    expect(screen.getByText(/relative growth likelihood/i)).toBeInTheDocument();
  });

  it('renders Phase 3 Outputs eyebrow label', () => {
    render(<Phase3ScoringSummary summary={MOCK_SUMMARY} />);
    expect(screen.getByText(/phase 3 outputs/i)).toBeInTheDocument();
  });

  it('renders the Top Candidates subheading', () => {
    render(<Phase3ScoringSummary summary={MOCK_SUMMARY} />);
    expect(screen.getByText(/top candidates/i)).toBeInTheDocument();
  });

  it('renders stat pills via ScoringHeader', () => {
    render(<Phase3ScoringSummary summary={MOCK_SUMMARY} />);
    expect(screen.getByText(/candidates scored/i)).toBeInTheDocument();
  });

  it('renders scoring disclaimer via ScoringCaption', () => {
    render(<Phase3ScoringSummary summary={MOCK_SUMMARY} />);
    expect(screen.getByText(/scores reflect relative survival likelihood/i)).toBeInTheDocument();
  });

  it('renders leaderboard rows via RankedClusterList', () => {
    render(<Phase3ScoringSummary summary={MOCK_SUMMARY} />);
    expect(screen.getAllByText(/^#[0-9]+$/).length).toBeGreaterThan(0);
  });
});

// ── ScoringValidationModal ───────────────────────────────────────────────────

describe('ScoringValidationModal', () => {
  it('displays active-run held-out and in-sample metrics without hardcoded Taxonomy A values', () => {
    render(
      <ScoringValidationModal
        validationMetrics={{
          heldOutSurvivalRocAuc: 0.719697,
          heldOutImpactR2: 0.823276,
          heldOutQualityR2: 0.328345,
          inSampleSurvivalRocAuc: 0.745672,
          phase2RunId: 'v2-tfidf-pathA-20261213',
          phase3RunId: 'v2-tfidf-pathA-20261213',
          taxonomyTrack: 'tfidf',
          methodologyLabel: 'Historical Methodology Reproduction — Path A',
          validationSplit: '80/20, non-temporal',
        }}
      />
    );

    fireEvent.click(screen.getByRole('button', { name: /model scoring matrix/i }));
    expect(screen.getByRole('dialog', { name: /model scoring matrix/i })).toBeInTheDocument();
    expect(screen.getByText('0.719697')).toBeInTheDocument();
    expect(screen.getByText('0.823276')).toBeInTheDocument();
    expect(screen.getByText('0.328345')).toBeInTheDocument();
    expect(screen.getByText('0.745672')).toBeInTheDocument();
    expect(screen.getByText(/80\/20, non-temporal/i)).toBeInTheDocument();
    expect(screen.queryByText('0.842')).not.toBeInTheDocument();
    expect(screen.queryByText('-0.319')).not.toBeInTheDocument();
  });

  it('displays Unavailable when active-run metrics are missing rather than inventing values', () => {
    render(<ScoringValidationModal />);
    fireEvent.click(screen.getByRole('button', { name: /model scoring matrix/i }));
    expect(screen.getAllByText('Unavailable').length).toBeGreaterThanOrEqual(4);
  });
});

