/**
 * @file ClusterScoreRow.tsx
 * @description Single row in the Phase 3 ranked leaderboard.
 *
 * Displays rank, candidate reference, a colour-coded progress bar for
 * `pred_survival_prob` (0–1), the numeric score, and a confidence badge.
 *
 * Colour thresholds for `pred_survival_prob`:
 *   ≥ 0.70  → --success  (#30d158)  High early-signal alignment
 *   0.40–0.69 → --warning (#ffd60a)  Moderate early-signal alignment
 *   < 0.40  → --error   (#ff453a)  Low early-signal alignment
 *
 * Server Component — no browser APIs required.
 *
 * @module components/phases/Phase3ScoringSummary
 */

import React from 'react';
import type { TechScore } from '@/types';

interface Props {
  score: TechScore;
}

function scoreColor(prob: number): string {
  if (prob >= 0.7) return '#30d158';  // --success
  if (prob >= 0.4) return '#ffd60a';  // --warning
  return '#ff453a';                   // --error
}

export default function ClusterScoreRow({ score }: Props) {
  const { leaderboardRank, pred_survival_prob, confidence_flag,
          feature_patent_count, feature_team_size } = score;
  const pct = Math.round(pred_survival_prob * 100);
  const color = scoreColor(pred_survival_prob);
  const isHighConf = confidence_flag.toLowerCase().startsWith('high');

  return (
    <div
      style={{
        display: 'flex',
        alignItems: 'center',
        gap: 16,
        padding: '14px 20px',
        borderBottom: '1px solid #2c2c2e',
        transition: 'background 0.15s ease',
      }}
    >
      {/* Rank */}
      <span
        style={{
          minWidth: 28,
          fontSize: 12,
          fontWeight: 700,
          color: leaderboardRank <= 3 ? color : '#6e6e73',
          letterSpacing: '0.04em',
          fontFamily: '"SF Mono", "JetBrains Mono", monospace',
          textAlign: 'right',
        }}
      >
        #{leaderboardRank}
      </span>

      {/* Label */}
      <div style={{ minWidth: 120, flex: '0 0 auto' }}>
        <span style={{ fontSize: 13, fontWeight: 500, color: '#f5f5f7' }}>
          Candidate {leaderboardRank}
        </span>
        <div style={{ marginTop: 2, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11, color: '#6e6e73' }}>
            {feature_patent_count} patents
          </span>
          <span style={{ fontSize: 11, color: '#6e6e73' }}>
            team {feature_team_size}
          </span>
        </div>
      </div>

      {/* Bar + percentage */}
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', gap: 10 }}>
        <div
          style={{
            flex: 1,
            height: 6,
            borderRadius: 980,
            background: '#2c2c2e',
            overflow: 'hidden',
          }}
        >
          <div
            style={{
              width: `${pct}%`,
              height: '100%',
              background: color,
              borderRadius: 980,
              transition: 'width 0.4s ease',
            }}
          />
        </div>
        <span
          style={{
            minWidth: 42,
            textAlign: 'right',
            fontSize: 13,
            fontWeight: 700,
            color,
            fontFamily: '"SF Mono", "JetBrains Mono", monospace',
            fontVariantNumeric: 'tabular-nums',
          }}
        >
          {pct}%
        </span>
      </div>

      {/* Confidence badge */}
      <span
        style={{
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: '0.03em',
          color: isHighConf ? '#30d158' : '#ffd60a',
          background: isHighConf ? 'rgba(48,209,88,0.1)' : 'rgba(255,214,10,0.1)',
          borderRadius: 980,
          padding: '3px 10px',
          whiteSpace: 'nowrap',
          flexShrink: 0,
        }}
      >
        {isHighConf ? 'High' : 'Limited'}
      </span>
    </div>
  );
}
