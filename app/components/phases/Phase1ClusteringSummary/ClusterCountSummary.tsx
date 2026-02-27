/**
 * @file ClusterCountSummary.tsx
 * @description Three-column stat card row for Phase 1 summary metrics.
 *
 * Displays: total clusters identified, total patents processed, year coverage.
 * Values are supplied from the live Phase1Summary API response.
 *
 * Server Component (no interactivity required).
 *
 * @module components/phases/Phase1ClusteringSummary
 */

import React from 'react';

import type { Phase1Summary } from '@/types';

interface ClusterCountSummaryProps {
  totalClusters: Phase1Summary['totalClusters'];
  totalPatents: Phase1Summary['totalPatents'];
  yearRange: Phase1Summary['yearRange'];
}

function formatPatentCount(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(2)}M`;
  if (n >= 1_000) return `${(n / 1_000).toFixed(0)}K`;
  return n.toString();
}

const STAT_CARD_STYLE: React.CSSProperties = {
  background: '#1d1d1f',
  border: '1px solid #3a3a3c',
  borderRadius: '14px',
  padding: '24px 16px',
  textAlign: 'center',
};

/**
 * ClusterCountSummary
 *
 * Renders three stat cards populated from the live Phase 1 summary:
 *  - Technology clusters identified
 *  - Patents processed
 *  - Historical coverage (year range)
 *
 * @param {ClusterCountSummaryProps} props
 * @returns {JSX.Element}
 */
export default function ClusterCountSummary({
  totalClusters,
  totalPatents,
  yearRange,
}: ClusterCountSummaryProps) {
  const stats = [
    { value: String(totalClusters), label: 'Technology clusters identified' },
    { value: formatPatentCount(totalPatents), label: 'Patents processed' },
    {
      value: `${yearRange.end - yearRange.start + 1} yrs`,
      label: `Historical coverage (${yearRange.start}–${yearRange.end})`,
    },
  ];

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
        gap: '16px',
        maxWidth: '720px',
        margin: '0 auto',
      }}
    >
      {stats.map((s) => (
        <div key={s.label} style={STAT_CARD_STYLE}>
          <p
            style={{
              fontSize: '2rem',
              fontWeight: 600,
              color: '#f5f5f7',
              letterSpacing: '-0.02em',
              marginBottom: '6px',
            }}
          >
            {s.value}
          </p>
          <p style={{ fontSize: '12px', color: '#a1a1a6', lineHeight: 1.4 }}>{s.label}</p>
        </div>
      ))}
    </div>
  );
}
