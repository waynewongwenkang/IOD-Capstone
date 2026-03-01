/**
 * @file ScoringHeader.tsx
 * @description Phase 3 scoring header — summary stats panel.
 *
 * Shows total candidates scored, leaderboard size, the early-stage window
 * used for feature extraction, and the confidence tier breakdown.
 *
 * Server Component.
 *
 * @module components/phases/Phase3ScoringSummary
 */

import React from 'react';
import type { Phase3Summary } from '@/types';

interface Props {
  summary: Phase3Summary;
}

function StatPill({
  label,
  value,
  color = '#f5f5f7',
}: {
  label: string;
  value: string | number;
  color?: string;
}) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 4,
        background: '#2c2c2e',
        border: '1px solid #3a3a3c',
        borderRadius: 14,
        padding: '16px 24px',
        minWidth: 110,
      }}
    >
      <span
        style={{
          fontSize: 26,
          fontWeight: 700,
          color,
          letterSpacing: '-0.04em',
          lineHeight: 1,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {value}
      </span>
      <span style={{ fontSize: 11, color: '#6e6e73', letterSpacing: '0.02em', textAlign: 'center' }}>
        {label}
      </span>
    </div>
  );
}

export default function ScoringHeader({ summary }: Props) {
  const { totalScored, leaderboard, windowYears, confidenceCounts } = summary;
  const highConf    = confidenceCounts?.['High Confidence'] ?? 0;
  const limitedConf = totalScored - highConf;

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'stretch' }}>
      <StatPill value={totalScored}           label="Candidates Scored" color="#f5f5f7" />
      <StatPill value={leaderboard.length}    label="Top Ranked Shown"  color="#2997ff" />
      <StatPill value={`${windowYears} yrs`} label="Early Window"       color="#a1a1a6" />
      <StatPill value={highConf}              label="High Confidence"    color="#30d158" />
      {limitedConf > 0 && (
        <StatPill value={limitedConf} label="Limited Data" color="#ffd60a" />
      )}
    </div>
  );
}
