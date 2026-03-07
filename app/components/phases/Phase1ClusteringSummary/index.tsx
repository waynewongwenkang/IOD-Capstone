/**
 * @file index.tsx  (Phase1ClusteringSummary)
 * @description Phase 1 clustering results — interactive analysis page wrapper.
 *
 * Server Component — receives Phase1Summary data (fetched by the parent
 * Phase1Section async Server Component) and renders the Phase1AnalysisPage
 * client component, which provides:
 *   Row 1: Growth line chart with Brush range selector + Ranked cluster bar chart
 *   Row 2: Cluster KPI strip + top terms + CPC subclass distribution
 *   Row 3: Sample patents table
 *
 * @module components/phases/Phase1ClusteringSummary
 *
 * @inputs  summary — Phase1Summary (from /api/phase1/summary)
 *
 * Leakage prevention: structural Phase 1 outputs only.
 * No growth labels, citation features, or Phase 2 outcomes are shown.
 *
 * @example
 * <Phase1ClusteringSummary summary={phase1Summary} />
 */

import React from 'react';
import dynamic from 'next/dynamic';

import type { Phase1Summary } from '@/types';

// Phase1AnalysisPage is the single-page interactive analysis view
const Phase1AnalysisPage = dynamic(
  () => import('@/app/components/blocks/Phase1AnalysisPage.client'),
  { ssr: false }
);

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
 * Renders the interactive Phase 1 analysis using the Phase1AnalysisPage
 * component (three-row layout with brush-range selection, KPI strip,
 * CPC labels distribution, and sample patents table).
 *
 * @param {Phase1ClusteringSummaryProps} props
 * @returns {JSX.Element}
 */
export default function Phase1ClusteringSummary({
  summary: _summary,
  showLegend = true,
}: Phase1ClusteringSummaryProps) {
  const clusters = _summary?.clusters ?? [];

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '32px' }}>
      {/* Section eyebrow */}
      <div style={{ maxWidth: '1200px', margin: '0 auto', width: '100%' }}>
        <p style={{ fontSize: 11, letterSpacing: '0.3em', textTransform: 'uppercase', color: '#6e6e73', textAlign: 'center', marginBottom: 4 }}>
          Interactive Analysis
        </p>
        <h3 style={{ fontSize: 22, fontWeight: 700, color: '#f5f5f7', textAlign: 'center', margin: '0 0 4px', letterSpacing: '-0.01em' }}>
          Technology Cluster Explorer
        </h3>
        <p style={{ fontSize: 13, color: '#6e6e73', textAlign: 'center', margin: 0, lineHeight: 1.5 }}>
          Drag the brush handles to select a year range · click a cluster line or bar to drill down
        </p>
      </div>

      {/* Interactive analysis page — full three-row layout */}
      <div style={{ background: '#0b0b0d', padding: '0 24px 24px' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
          {/* @ts-ignore server → client prop */}
          <Phase1AnalysisPage clusters={clusters} showLegend={showLegend} />
        </div>
      </div>

      {/* Note: Cluster vocabulary terms now appear in the drilldown panel (Row 2) */}
      {/* of Phase1AnalysisPage when a cluster is selected, alongside KPIs and CPC */}
      {/* classification data. The standalone cluster vocabulary section was removed. */}
    </div>
  );
}
