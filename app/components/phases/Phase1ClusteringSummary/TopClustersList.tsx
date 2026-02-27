/**
 * @file TopClustersList.tsx
 * @description Ranked list of technology clusters by total patent count.
 *
 * Displays each cluster's name, total patents, year range, and a proportional
 * bar indicating its share of patents relative to the largest cluster shown.
 *
 * Server Component — pure presentation, no interactivity.
 *
 * @module components/phases/Phase1ClusteringSummary
 *
 * @inputs  clusters — ClusterSummary[] sorted by totalPatents descending
 */

import React from 'react';

import type { ClusterSummary } from '@/types';

interface TopClustersListProps {
  clusters: ClusterSummary[];
  /** Maximum number of clusters to display. Default: 10 */
  limit?: number;
}

/**
 * TopClustersList
 *
 * Renders a ranked table of the top N clusters by patent count.
 * Each row includes:
 *  - Rank number
 *  - Cluster name
 *  - Year range (startYear–endYear)
 *  - Proportional bar showing relative size
 *  - Patent count
 *
 * @param {TopClustersListProps} props
 * @returns {JSX.Element}
 */
export default function TopClustersList({ clusters, limit = 10 }: TopClustersListProps) {
  const visible = clusters.slice(0, limit);
  const maxPatents = visible[0]?.totalPatents ?? 1;

  if (visible.length === 0) {
    return (
      <p style={{ color: '#a1a1a6', fontSize: '14px', textAlign: 'center' }}>
        No cluster data available.
      </p>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
      {visible.map((cluster, i) => {
        const barPct = (cluster.totalPatents / maxPatents) * 100;
        return (
          <div
            key={cluster.clusterId}
            style={{
              background: '#1d1d1f',
              border: '1px solid #3a3a3c',
              borderRadius: '12px',
              padding: '14px 18px',
            }}
          >
            {/* Header row */}
            <div
              style={{
                display: 'flex',
                alignItems: 'baseline',
                justifyContent: 'space-between',
                gap: '12px',
                flexWrap: 'wrap',
                marginBottom: '10px',
              }}
            >
              <div style={{ display: 'flex', alignItems: 'baseline', gap: '10px' }}>
                <span
                  style={{
                    fontSize: '11px',
                    fontWeight: 600,
                    color: '#30d158',
                    minWidth: '22px',
                    letterSpacing: '0.06em',
                  }}
                >
                  {String(i + 1).padStart(2, '0')}
                </span>
                <span
                  style={{ fontSize: '14px', fontWeight: 500, color: '#f5f5f7', lineHeight: 1.3 }}
                >
                  {cluster.clusterName}
                </span>
              </div>

              <div style={{ display: 'flex', gap: '16px', alignItems: 'baseline' }}>
                <span style={{ fontSize: '11px', color: '#a1a1a6' }}>
                  {cluster.startYear}–{cluster.endYear}
                </span>
                <span
                  style={{
                    fontSize: '13px',
                    fontWeight: 600,
                    color: '#f5f5f7',
                    letterSpacing: '-0.01em',
                    whiteSpace: 'nowrap',
                  }}
                >
                  {cluster.totalPatents.toLocaleString()}
                </span>
              </div>
            </div>

            {/* Proportional bar */}
            <div
              role="meter"
              aria-label={`${cluster.clusterName}: ${barPct.toFixed(0)}% of largest cluster`}
              aria-valuenow={barPct}
              aria-valuemin={0}
              aria-valuemax={100}
              style={{
                height: '3px',
                background: '#2c2c2e',
                borderRadius: '2px',
                overflow: 'hidden',
              }}
            >
              <div
                style={{
                  height: '100%',
                  width: `${barPct.toFixed(1)}%`,
                  background: 'linear-gradient(90deg, #30d158 0%, rgba(48,209,88,0.4) 100%)',
                  borderRadius: '2px',
                  transition: 'width 0.4s ease',
                }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
