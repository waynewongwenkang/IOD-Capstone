/**
 * @file index.tsx  (Phase1ClusteringSummary)
 * @description Phase 1 clustering results summary component.
 *
 * Server Component — receives Phase1Summary data (fetched by the parent
 * Phase1Section async Server Component) and renders the sub-components:
 *   - ClusterCountSummary (3 stat cards)
 *   - TopClustersList (ranked cluster table)
 *   - GrowthSeriesChart (line chart for the largest cluster)
 *
 * @module components/phases/Phase1ClusteringSummary
 *
 * @inputs  summary — Phase1Summary (from /api/phase1/summary)
 *
 * Leakage prevention: only structural Phase 1 outputs are displayed.
 * No growth labels, citation features, or Phase 2 outcomes are shown.
 *
 * @example
 * <Phase1ClusteringSummary summary={phase1Summary} />
 */

import React from 'react';
import dynamic from 'next/dynamic';

import type { Phase1Summary } from '@/types';
import ClusterTermsTags from './ClusterTermsTags';

// ClusterCountSummary, TopClustersList and GrowthSeriesChart removed per request

interface Phase1ClusteringSummaryProps {
  /** Live Phase 1 summary data from /api/phase1/summary */
  summary: Phase1Summary;
  /** When false, hide the Top-5 clusters chart (useful for dashboard embedding) */
  showTop5?: boolean;
  /** When false, hide the growth series chart (useful for dashboard embedding) */
  showGrowth?: boolean;
  /** When false, hide the chart legend (used on the intro page) */
  showLegend?: boolean;
}



/**
 * Phase1ClusteringSummary
 *
 * Renders the live Phase 1 results section using confirmed Parquet output data.
 * Structured as:
 *   1. Stat cards (clusters, patents, year range)
 *   2. Top clusters by patent count
 *   3. Growth chart for the largest cluster
 *
 * @param {Phase1ClusteringSummaryProps} props
 * @returns {JSX.Element}
 */
export default function Phase1ClusteringSummary({ summary: _summary, showTop5 = true, showGrowth = true, showLegend = true }: Phase1ClusteringSummaryProps) {
  // Client wrapper that renders both charts and coordinates year selection
  const ChartPair = dynamic(
    () => import('@/app/components/blocks/ChartPair.client'),
    { ssr: false }
  );

  const clusters = _summary?.clusters ?? [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '40px' }}>
      {/* Section header placed outside the Top-5 charts subsection */}
      <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
        <p style={{ fontSize: 11, letterSpacing: '0.3em', textTransform: 'uppercase', color: '#6e6e73', textAlign: 'center', marginBottom: 16 }}>
          Analysis
        </p>
      </div>

      {/* Combined charts area — place Top-5 and Growth charts side-by-side on large screens */}
      <div style={{ background: '#0b0b0d', padding: '24px' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>

          <h3
            style={{
              fontSize: '17px',
              fontWeight: 600,
              color: '#a1a1a6',
              textAlign: 'center',
              marginBottom: '18px',
              letterSpacing: '0.01em',
            }}
          >
            Top 5 Cluster Charts
          </h3>

          {/* Client-side chart pair to enable interactivity between growth and top-5 */}
          <div>
            {/* @ts-ignore server -> client prop */}
            <ChartPair clusters={clusters} showTop5={showTop5} showGrowth={showGrowth} showLegend={showLegend} />
          </div>
        </div>
      </div>

      {/* ── TOP CLUSTER DESCRIPTORS ── */}
      {clusters.length > 0 && (
        <div style={{ background: '#1d1d1f', padding: '40px 24px' }}>
          <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
            <p
              style={{
                fontSize: '11px',
                letterSpacing: '0.3em',
                textTransform: 'uppercase',
                color: '#6e6e73',
                marginBottom: '8px',
              }}
            >
              Cluster Vocabulary
            </p>
            <h3
              style={{
                fontSize: '1.5rem',
                fontWeight: 600,
                color: '#f5f5f7',
                marginBottom: '6px',
                letterSpacing: '-0.01em',
              }}
            >
              Top Cluster Descriptors
            </h3>
            <p
              style={{
                fontSize: '0.875rem',
                color: '#6e6e73',
                marginBottom: '28px',
                maxWidth: '640px',
                lineHeight: 1.6,
              }}
            >
              Top 15 TF-IDF terms extracted per cluster using a local vocabulary weighted against the
              entire corpus. Terms shown are stripped of score suffixes for readability.
            </p>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))',
                gap: '12px',
              }}
            >
              {clusters.slice(0, 10).map((c) => (
                <div
                  key={c.clusterId}
                  style={{
                    background: '#2c2c2e',
                    borderRadius: '14px',
                    padding: '16px 18px',
                    border: '1px solid #3a3a3c',
                  }}
                >
                  <p
                    style={{
                      color: '#f5f5f7',
                      fontWeight: 600,
                      fontSize: '0.9375rem',
                      margin: 0,
                      lineHeight: 1.3,
                    }}
                  >
                    {c.clusterName}
                  </p>
                  <p
                    style={{
                      color: '#6e6e73',
                      fontSize: '0.75rem',
                      margin: '4px 0 0',
                      lineHeight: 1.4,
                    }}
                  >
                    {c.totalPatents.toLocaleString()} patents · {c.startYear}–{c.endYear}
                  </p>
                  <ClusterTermsTags terms={c.topTerms ?? []} maxVisible={8} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
