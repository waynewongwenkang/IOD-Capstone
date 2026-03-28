/**
 * @file RankedClusterList.tsx
 * @description Ordered list of Phase 3 scored candidates.
 *
 * Renders up to `displayLimit` rows from the leaderboard, each as a
 * ClusterScoreRow. Shows a caption when the full leaderboard is truncated.
 *
 * Server Component.
 *
 * @module components/phases/Phase3ScoringSummary
 */

import React from 'react';
import type { TechScore } from '@/types';
import ClusterScoreRow from './ClusterScoreRow';

interface Props {
  leaderboard: TechScore[];
  /** Maximum rows to display (default: 20) */
  displayLimit?: number;
}

export default function RankedClusterList({ leaderboard, displayLimit = 20 }: Props) {
  if (!leaderboard.length) {
    return (
      <div
        style={{ color: '#a1a1a6', fontSize: 13, textAlign: 'center', padding: '40px 0' }}
      >
        Leaderboard data not yet available.
      </div>
    );
  }

  const visible   = leaderboard.slice(0, displayLimit);
  const truncated = leaderboard.length > displayLimit;

  return (
    <div>
      <div
        style={{
          border: '1px solid #3a3a3c',
          borderRadius: 16,
          overflow: 'hidden',
          background: '#1d1d1f',
        }}
      >
        {/* Column header */}
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            gap: 16,
            padding: '10px 20px',
            borderBottom: '1px solid #3a3a3c',
            background: '#1d1d1f',
          }}
        >
          <span style={{ minWidth: 28, fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#a1a1a6', textAlign: 'right' }}>
            Rank
          </span>
          <span style={{ minWidth: 160, flex: '0 0 auto', fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#a1a1a6' }}>
            Cluster
          </span>
          <span style={{ flex: 1, fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#a1a1a6' }}>
            Survival Likelihood
          </span>
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#a1a1a6', minWidth: 40, textAlign: 'right' }}>
            GPS
          </span>
          <span style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: '#a1a1a6', minWidth: 56, textAlign: 'center' }}>
            Band
          </span>
        </div>

        {visible.map((score) => (
          <ClusterScoreRow key={score.cluster_label} score={score} />
        ))}

        {truncated && (
          <div
            style={{
              padding: '12px 20px',
              fontSize: 12,
              color: '#a1a1a6',
              textAlign: 'center',
              background: '#1d1d1f',
              borderTop: '1px solid #2c2c2e',
            }}
          >
            Showing top {displayLimit} of {leaderboard.length} scored candidates
          </div>
        )}
      </div>
    </div>
  );
}
