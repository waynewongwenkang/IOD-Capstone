/**
 * ChartPair — intro / Phase 1 section charts.
 * Uses Phase1GrowthChart (intro-only copy) so the intro and dashboard
 * line charts can be fine-tuned independently.
 */
"use client";

import React, { useState, useMemo } from 'react';
import dynamic from 'next/dynamic';

// NOTE: Do NOT swap this back to ShadcnDashboardChart.client.
// Phase1GrowthChart is the intro-specific copy; fine-tune it independently.
const Phase1GrowthChart = dynamic(() => import('./Phase1GrowthChart.client'), { ssr: false });
const Top5ClustersChart = dynamic(() => import('./Top5ClustersChart.client'), { ssr: false });

interface Props {
  clusters: any[];
  showTop5?: boolean;
  showGrowth?: boolean;
  showLegend?: boolean;
}

export default function ChartPair({ clusters, showTop5 = true, showGrowth = true, showLegend = true }: Props) {
  const [selectedYear, setSelectedYear] = useState<number | null>(null);

  // Prepare selectedClusters and growth data for the growth chart
  const { selectedClusters, data, colors } = useMemo(() => {
    const sorted = [...(clusters || [])].sort((a: any, b: any) => b.totalPatents - a.totalPatents);
    const sel = sorted.slice(0, 5).map((c: any) => ({ clusterId: c.clusterId, clusterName: c.clusterName, growthSeries: c.growthSeries }));
    const allYears = (() => {
      // derive year range from sel growthSeries
      const ys = new Set<number>();
      for (const c of sel) for (const p of (c.growthSeries || [])) ys.add(p.year);
      const arr = Array.from(ys).sort((a, b) => a - b);
      return arr;
    })();

    const rows = allYears.map((y) => {
      const row: Record<string, any> = { year: String(y) };
      for (const c of sel) {
        const map = new Map<number, number>();
        for (const p of (c.growthSeries ?? [])) map.set(p.year, p.count ?? 0);
        row[`c${c.clusterId}`] = map.get(y) ?? 0;
      }
      return row;
    });

    const palette = ['#2997ff', '#30d158', '#ffd60a', '#ff7ab6', '#a78bfa'];
    return { selectedClusters: sel, data: rows, years: allYears, colors: palette };
  }, [clusters]);

  return (
    <div className="flex flex-col gap-4">
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6" style={{ alignItems: 'stretch' }}>
      {showGrowth && (
        <div style={{ background: '#1d1d1f', border: '1px solid #3a3a3c', borderRadius: 12, padding: 16, flex: '1 1 0', minHeight: 380 }}>
          <Phase1GrowthChart
            data={data}
            selectedClusters={selectedClusters}
            colors={colors}
            selectedYear={selectedYear ?? undefined}
            onToggleCluster={undefined}
            showLegend={showLegend}
            onYearSelect={(y: any) => setSelectedYear((prev) => (prev === Number(y) ? null : Number(y)))}
          />
        </div>
      )}

      {showTop5 && (
        <div style={{ background: '#1d1d1f', border: '1px solid #3a3a3c', borderRadius: 12, padding: 16, flex: '1 1 0', minHeight: 380 }}>
          <Top5ClustersChart clusters={clusters} selectedYear={selectedYear ?? undefined} />
        </div>
      )}
      </div>

      {/* Placeholder details panel below the charts: shows cluster metadata and example patent */}
      <div style={{ background: '#0b0b0d', border: '1px solid #3a3a3c', borderRadius: 12, padding: 16, maxWidth: '100%', maxHeight: 160, overflowY: 'auto' }}>
        <h3 style={{ color: '#F5F5F7', marginBottom: 8 }}>Cluster details</h3>
        <div style={{ color: '#A1A1A6', fontSize: 13, display: 'grid', gridTemplateColumns: '180px 1fr', rowGap: 8, columnGap: 12 }}>
          <div>Cluster ID</div>
          <div>—</div>

          <div>Cluster label</div>
          <div>—</div>

          <div>Top terms</div>
          <div style={{ color: '#F5F5F7' }}>—</div>

          <div>Example patent title</div>
          <div style={{ color: '#F5F5F7' }}>—</div>
        </div>
      </div>
    </div>
  );
}
