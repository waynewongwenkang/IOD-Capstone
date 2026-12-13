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
  showTop5 = true,
  showGrowth = true,
  showLegend = true,
}: Phase1ClusteringSummaryProps) {
  const clusters = _summary?.clusters ?? [];

  if (!showTop5 && !showGrowth) {
    return null;
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1, minHeight: 0 }}>
      {/* Simplified intro block */}
      <div style={{ width: '100%', textAlign: 'center' }}>
        <h3 style={{ fontSize: 22, fontWeight: 700, color: '#f5f5f7', margin: '0 0 8px', letterSpacing: '-0.01em' }}>
          Technology Cluster Explorer
        </h3>
        <p style={{ fontSize: 13, color: '#bfbfbf', margin: '0 0 8px', lineHeight: 1.5 }}>
          Descriptive views derived from canonical v2 TF-IDF clustering (data/projectDuckDB.duckdb and phase1_summary.json), showing the structure and trajectories identified in Phase 1 (2025 is a potentially incomplete corpus year).
        </p>
        <p style={{ fontSize: 13, color: '#bfbfbf', margin: 0, lineHeight: 1.5 }}>
          Select a year range, then click a cluster line or ranking bar to drill down.
        </p>
      </div>

      {/* Interactive analysis page — full three-row layout */}
      <div style={{ background: '#000000', padding: '0 32px', flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
          {/* @ts-ignore server → client prop */}
          <Phase1AnalysisPage
            clusters={clusters}
            showLegend={showLegend}
            taxonomyTrack={_summary?.taxonomyTrack}
            analyticalRunId={_summary?.analyticalRunId}
          />
        </div>
      </div>

      {/* Note: Cluster vocabulary terms now appear in the drilldown panel (Row 2) */}
      {/* of Phase1AnalysisPage when a cluster is selected, alongside KPIs and CPC */}
      {/* classification data. The standalone cluster vocabulary section was removed. */}
    </div>
  );
}
