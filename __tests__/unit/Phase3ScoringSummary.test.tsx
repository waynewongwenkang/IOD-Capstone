/**
 * @file Phase3ScoringSummary.test.tsx
 * @description Unit tests for the Phase 3 ScoringSummary component tree.
 * Tests ClusterScoreRow, RankedClusterList, ScoringHeader, ScoringCaption,
 * and the Phase3ScoringSummary index component.
 * @module __tests__/unit
 */

import React from 'react';
import { render, screen } from '@testing-library/react';

import ClusterScoreRow   from '../../app/components/phases/Phase3ScoringSummary/ClusterScoreRow';
import RankedClusterList from '../../app/components/phases/Phase3ScoringSummary/RankedClusterList';
import ScoringHeader     from '../../app/components/phases/Phase3ScoringSummary/ScoringHeader';
import ScoringCaption    from '../../app/components/phases/Phase3ScoringSummary/ScoringCaption';
import Phase3ScoringSummary from '../../app/components/phases/Phase3ScoringSummary/index';

import type { TechScore, Phase3Summary } from '../../types';

// ── Shared fixtures ─────────────────────────────────────────────────────────

function makeTechScore(overrides: Partial<TechScore> = {}): TechScore {
  return {
    leaderboardRank:       1,
    feature_funding_y0_2:  1.5,
    feature_team_size:     10,
    feature_patent_count:  25,
    feature_market_growth: 0.12,
    pred_survival_prob:    0.82,
    pred_empire_value:     45_000_000,
    pred_diamond_rating:   3.4,
    emerging_score:        60_000_000,
    confidence_flag:       'High Confidence',
    ...overrides,
  };
}

const MOCK_LEADERBOARD: TechScore[] = Array.from({ length: 5 }, (_, i) =>
  makeTechScore({
    leaderboardRank: i + 1,
    pred_survival_prob: 0.9 - i * 0.1,
    emerging_score: 70_000_000 - i * 5_000_000,
  })
);

const MOCK_SUMMARY: Phase3Summary = {
  windowYears:      3,
  // totalScored matches confidenceCounts total so no "Limited Data" pill appears
  totalScored:      50,
  confidenceCounts: { 'High Confidence': 50 },
  leaderboard:      MOCK_LEADERBOARD,
};

// ── ClusterScoreRow ──────────────────────────────────────────────────────────

describe('ClusterScoreRow', () => {
  it('renders rank and candidate label', () => {
    render(<ClusterScoreRow score={makeTechScore({ leaderboardRank: 3 })} />);
    expect(screen.getByText('#3')).toBeInTheDocument();
    expect(screen.getByText('Candidate 3')).toBeInTheDocument();
  });

  it('renders patent count metadata', () => {
    render(<ClusterScoreRow score={makeTechScore({ feature_patent_count: 42 })} />);
    expect(screen.getByText(/42 patents/i)).toBeInTheDocument();
  });

  it('renders team size metadata', () => {
    render(<ClusterScoreRow score={makeTechScore({ feature_team_size: 7 })} />);
    expect(screen.getByText(/team 7/i)).toBeInTheDocument();
  });

  it('renders percentage value for survival prob', () => {
    render(<ClusterScoreRow score={makeTechScore({ pred_survival_prob: 0.76 })} />);
    expect(screen.getByText('76%')).toBeInTheDocument();
  });

  it('applies green color bar for prob >= 0.70', () => {
    const { container } = render(
      <ClusterScoreRow score={makeTechScore({ pred_survival_prob: 0.80 })} />
    );
    // JSDOM normalises hex → rgb(); #30d158 = rgb(48, 209, 88)
    expect(container.innerHTML).toContain('rgb(48, 209, 88)');
  });

  it('applies yellow color bar for prob between 0.40 and 0.69', () => {
    const { container } = render(
      <ClusterScoreRow score={makeTechScore({ pred_survival_prob: 0.55 })} />
    );
    // #ffd60a = rgb(255, 214, 10)
    expect(container.innerHTML).toContain('rgb(255, 214, 10)');
  });

  it('applies red color bar for prob < 0.40', () => {
    const { container } = render(
      <ClusterScoreRow score={makeTechScore({ pred_survival_prob: 0.25 })} />
    );
    // #ff453a = rgb(255, 69, 58)
    expect(container.innerHTML).toContain('rgb(255, 69, 58)');
  });

  it('renders "High" badge for High Confidence flag', () => {
    render(<ClusterScoreRow score={makeTechScore({ confidence_flag: 'High Confidence' })} />);
    expect(screen.getByText('High')).toBeInTheDocument();
  });

  it('renders "Limited" badge for Low Confidence: Small Team flag', () => {
    render(
      <ClusterScoreRow
        score={makeTechScore({ confidence_flag: 'Low Confidence: Small Team' })}
      />
    );
    expect(screen.getByText('Limited')).toBeInTheDocument();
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

  it('renders column headers (Rank, Candidate, Survival Likelihood)', () => {
    render(<RankedClusterList leaderboard={MOCK_LEADERBOARD} />);
    // Use getAllByText to handle multiple matches (header + row labels)
    expect(screen.getAllByText(/rank/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/candidate/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText(/survival likelihood/i).length).toBeGreaterThan(0);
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

  it('renders High Confidence count from confidenceCounts', () => {
    render(<ScoringHeader summary={MOCK_SUMMARY} />);
    expect(screen.getAllByText('50').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/high confidence/i)).toBeInTheDocument();
  });

  it('does not render Limited Data pill when all are High Confidence', () => {
    render(<ScoringHeader summary={MOCK_SUMMARY} />);
    expect(screen.queryByText(/limited data/i)).not.toBeInTheDocument();
  });

  it('renders Limited Data pill when some candidates have limited confidence', () => {
    const summaryWithLimited: Phase3Summary = {
      ...MOCK_SUMMARY,
      totalScored: 200,
      confidenceCounts: { 'High Confidence': 191, 'Low Confidence: Small Team': 9 },
    };
    render(<ScoringHeader summary={summaryWithLimited} />);
    expect(screen.getByText('9')).toBeInTheDocument();
    expect(screen.getByText(/limited data/i)).toBeInTheDocument();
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
