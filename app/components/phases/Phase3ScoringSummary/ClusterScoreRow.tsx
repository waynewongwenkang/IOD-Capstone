/**
 * @file ClusterScoreRow.tsx
 * @description Single row in the Phase 3 ranked leaderboard.
 *
 * Displays growth_potential_rank, cluster_name, birth_year, top_terms[0],
 * a colour-coded progress bar for pred_survival_probability (0–1),
 * the numeric growth_potential_score, and an abbreviated summary_band badge.
 *
 * Colour thresholds for pred_survival_probability:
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

/** Abbreviated badge label derived from summary_band. */
function bandBadge(band: string): string {
  const lower = band.toLowerCase();
  if (lower.startsWith('high survival')) return 'High';
  if (lower.startsWith('moderate survival')) return 'Moderate';
  return 'Low';
}

export default function ClusterScoreRow({ score }: Props) {
  const {
    growth_potential_rank,
    cluster_name,
    birth_year,
    top_terms,
    pred_survival_probability,
    growth_potential_score,
    summary_band,
  } = score;

  const pct       = Math.round(pred_survival_probability * 100);
  const color     = scoreColor(pred_survival_probability);
  const badge     = bandBadge(summary_band);
  const isHigh    = badge === 'High';
  const leadTerm  = top_terms?.[0] ?? '';
  const gps       = Math.round(growth_potential_score * 100);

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
          color: growth_potential_rank <= 3 ? color : '#a1a1a6',
          letterSpacing: '0.04em',
          fontFamily: '"SF Mono", "JetBrains Mono", monospace',
          textAlign: 'right',
        }}
      >
        #{growth_potential_rank}
      </span>

      {/* Cluster info */}
      <div style={{ minWidth: 160, flex: '0 0 auto', overflow: 'hidden' }}>
        <span
          style={{
            fontSize: 13,
            fontWeight: 500,
            color: '#f5f5f7',
            display: 'block',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
        >
          {cluster_name}
        </span>
        <div style={{ marginTop: 2, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
          <span style={{ fontSize: 11, color: '#a1a1a6' }}>b.{birth_year}</span>
          {leadTerm && (
            <span
              style={{
                fontSize: 11,
                color: '#6e6e73',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                maxWidth: 130,
              }}
            >
              {leadTerm}
            </span>
          )}
        </div>
      </div>

      {/* Survival bar + percentage */}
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
            minWidth: 36,
            fontSize: 12,
            fontWeight: 600,
            color,
            fontFamily: '"SF Mono", "JetBrains Mono", monospace',
            textAlign: 'right',
          }}
        >
          {pct}%
        </span>
      </div>

      {/* GPS composite score */}
      <span
        style={{
          minWidth: 40,
          fontSize: 12,
          fontWeight: 700,
          color: '#f5f5f7',
          fontFamily: '"SF Mono", "JetBrains Mono", monospace',
          textAlign: 'right',
        }}
      >
        {gps}
      </span>

      {/* Band badge */}
      <span
        style={{
          fontSize: 11,
          fontWeight: 600,
          color: isHigh ? '#30d158' : '#ffd60a',
          background: isHigh
            ? 'rgba(48,209,88,0.1)'
            : 'rgba(255,214,10,0.1)',
          borderRadius: 4,
          padding: '2px 7px',
          whiteSpace: 'nowrap',
          minWidth: 56,
          textAlign: 'center',
        }}
      >
        {badge}
      </span>
    </div>
  );
}
