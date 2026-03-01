/**
 * @file index.tsx  (Phase3ScoringSummary)
 * @description Phase 3 dashboard component — Assessment of Emerging Technologies.
 *
 * Renders the Phase 3 leaderboard section:
 *   1. Scoring header — total candidates, confidence breakdown, window
 *   2. Ranked cluster list — top N candidates scored by survival likelihood
 *   3. Scoring caption — relative framing disclaimer
 *
 * Server Component — receives pre-fetched Phase3Summary from the parent.
 *
 * @module components/phases/Phase3ScoringSummary
 *
 * @example
 * <Phase3ScoringSummary summary={phase3Summary} />
 */

import React from 'react';

import type { Phase3Summary } from '@/types';
import ScoringHeader from './ScoringHeader';
import RankedClusterList from './RankedClusterList';
import ScoringCaption from './ScoringCaption';

interface Phase3ScoringSummaryProps {
  summary: Phase3Summary;
}

// ── Design tokens (Apple AirPods Max palette) ────────────────────────────────

const SURFACE     = '#1d1d1f';
const BORDER      = '#3a3a3c';
const TEXT_PRIMARY    = '#f5f5f7';
const TEXT_SECONDARY  = '#a1a1a6';
const PHASE3_COLOR    = '#2997ff';   // Apple blue — Phase 3 accent

// ── Main component ────────────────────────────────────────────────────────────

/**
 * Phase3ScoringSummary
 *
 * Displays Phase 3 analytical outputs: ranked scored candidates with survival
 * likelihood scores and a relative framing disclaimer.
 *
 * @param {Phase3ScoringSummaryProps} props
 * @returns {JSX.Element}
 */
export default function Phase3ScoringSummary({ summary }: Phase3ScoringSummaryProps) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 36 }}>

      {/* ── Section header ─────────────────────────────────────────────────── */}
      <div>
        <p
          style={{
            fontSize: 11,
            letterSpacing: '0.3em',
            textTransform: 'uppercase',
            color: PHASE3_COLOR,
            marginBottom: 8,
          }}
        >
          Phase 3 Outputs
        </p>
        <h3
          style={{
            fontSize: 'clamp(1.5rem, 3vw, 2rem)',
            fontWeight: 600,
            letterSpacing: '-0.025em',
            color: TEXT_PRIMARY,
            marginBottom: 8,
          }}
        >
          Relative Growth Likelihood
        </h3>
        <p style={{ fontSize: 14, color: TEXT_SECONDARY, lineHeight: 1.6 }}>
          Candidates ranked by survival model probability — early-stage signals only.
          Scores do not reflect outcomes; they reflect pattern alignment.
        </p>
      </div>

      {/* ── 1. Stats strip ─────────────────────────────────────────────────── */}
      <ScoringHeader summary={summary} />

      {/* ── 2. Leaderboard ─────────────────────────────────────────────────── */}
      <div
        style={{
          background: SURFACE,
          border: `1px solid ${BORDER}`,
          borderRadius: 18,
          padding: '28px 24px',
        }}
      >
        <div style={{ marginBottom: 20 }}>
          <h4
            style={{
              fontSize: 15,
              fontWeight: 600,
              color: TEXT_PRIMARY,
              letterSpacing: '-0.02em',
              margin: 0,
            }}
          >
            Top Candidates
          </h4>
          <p style={{ fontSize: 13, color: TEXT_SECONDARY, marginTop: 4 }}>
            Ordered by descending composite score. Survival Likelihood bar shows{' '}
            <code
              style={{
                fontSize: 11,
                fontFamily: '"SF Mono", "JetBrains Mono", monospace',
                color: TEXT_SECONDARY,
              }}
            >
              pred_survival_prob
            </code>
            {' '}(0–1).
          </p>
        </div>
        <RankedClusterList leaderboard={summary.leaderboard} displayLimit={20} />
      </div>

      {/* ── 3. Disclaimer ──────────────────────────────────────────────────── */}
      <ScoringCaption windowYears={summary.windowYears} />

    </div>
  );
}
