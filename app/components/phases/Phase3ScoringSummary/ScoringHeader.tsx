/**
 * @file ScoringHeader.tsx
 * @description Phase 3 scoring header — summary stats panel.
 *
 * Shows total candidates scored, leaderboard size, the early-stage window
 * used for feature extraction, the survival model AUC-ROC, and a count of
 * top-ranked clusters (summary_band starting with "High survival").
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
      <span style={{ fontSize: 11, color: '#a1a1a6', letterSpacing: '0.02em', textAlign: 'center' }}>
        {label}
      </span>
    </div>
  );
}

export default function ScoringHeader({ summary }: Props) {
  const { totalScored, leaderboard, windowYears, bandCounts, survivalAucRoc } = summary;

  // Count clusters in "High survival" bands
  const highSurvivalCount = Object.entries(bandCounts ?? {})
    .filter(([band]) => band.toLowerCase().startsWith('high survival'))
    .reduce((sum, [, n]) => sum + n, 0);
  const otherCount = totalScored - highSurvivalCount;

  const aucLabel = survivalAucRoc > 0
    ? (survivalAucRoc * 100).toFixed(1)
    : '—';

  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12, alignItems: 'stretch' }}>
      <StatPill value={totalScored}           label="Candidates Scored"  color="#f5f5f7" />
      <StatPill value={leaderboard.length}    label="Top Ranked Shown"   color="#2997ff" />
      <StatPill value={`${windowYears} yrs`} label="Early Window"        color="#a1a1a6" />
      <StatPill value={highSurvivalCount}     label="High Survival Band"  color="#30d158" />
      {otherCount > 0 && (
        <StatPill value={otherCount} label="Other Bands" color="#ffd60a" />
      )}
      {survivalAucRoc > 0 && (
        <StatPill value={`${aucLabel}%`} label="Survival AUC-ROC" color="#2997ff" />
      )}
    </div>
  );
}

