/**
 * ChartPair — intro / Phase 1 section charts.
 * Uses Phase1GrowthChart (intro-only copy) so the intro and dashboard
 * line charts can be fine-tuned independently.
 */
"use client";

import React, { useState, useMemo, useEffect } from 'react';
import dynamic from 'next/dynamic';
import type { DrilldownData } from './ClusterDrilldownPanel.client';

// NOTE: Do NOT swap this back to ShadcnDashboardChart.client.
// Phase1GrowthChart is the intro-specific copy; fine-tune it independently.
const Phase1GrowthChart     = dynamic(() => import('./Phase1GrowthChart.client'), { ssr: false });
const Top5ClustersChart     = dynamic(() => import('./Top5ClustersChart.client'), { ssr: false });
const ClusterDrilldownPanel = dynamic(() => import('./ClusterDrilldownPanel.client'), { ssr: false });

interface Props {
  clusters: any[];
  showTop5?: boolean;
  showGrowth?: boolean;
  showLegend?: boolean;
}

export default function ChartPair({ clusters, showTop5 = true, showGrowth = true, showLegend = true }: Props) {
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [selectedClusterId, setSelectedClusterId] = useState<number | null>(null);
  const [yearTotals, setYearTotals] = useState<Record<number, number>>({});
  const [drilldownData, setDrilldownData] = useState<DrilldownData | null>(null);
  const [drilldownLoading, setDrilldownLoading] = useState(false);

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

  // Default selected cluster = top cluster by total patents
  const defaultClusterId = useMemo(() => selectedClusters[0]?.clusterId ?? null, [selectedClusters]);
  const effectiveClusterId = selectedClusterId ?? defaultClusterId;

  // ── Year totals (fetch once for tooltip share calculation) ──────────────
  useEffect(() => {
    fetch('/api/phase1/year-totals')
      .then((r) => r.json())
      .then((json) => {
        if (json?.success && Array.isArray(json.data)) {
          const map: Record<number, number> = {};
          for (const { year, total_all } of json.data) map[Number(year)] = Number(total_all);
          setYearTotals(map);
        }
      })
      .catch(() => { /* non-critical — tooltip share stays hidden */ });
  }, []);

  // ── Drilldown fetch whenever cluster or year selection changes ──────────
  useEffect(() => {
    if (effectiveClusterId === null) return;
    let cancelled = false;
    setDrilldownLoading(true);
    const url = selectedYear
      ? `/api/phase1/cluster/${effectiveClusterId}/drilldown?year=${selectedYear}`
      : `/api/phase1/cluster/${effectiveClusterId}/drilldown`;
    fetch(url)
      .then((r) => r.json())
      .then((json) => {
        if (!cancelled && json?.success && json.data) {
          setDrilldownData(json.data);
        }
      })
      .catch(() => { /* leave previous data visible on transient failure */ })
      .finally(() => { if (!cancelled) setDrilldownLoading(false); });
    return () => { cancelled = true; };
  }, [effectiveClusterId, selectedYear]);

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
            yearTotals={yearTotals}
            onClusterSelect={(id) => { setSelectedClusterId(id); }}
            onYearSelect={(y: any) => setSelectedYear((prev) => (prev === Number(y) ? null : Number(y)))}
          />
        </div>
      )}

      {showTop5 && (
        <div style={{ background: '#1d1d1f', border: '1px solid #3a3a3c', borderRadius: 12, padding: 16, flex: '1 1 0', minHeight: 380 }}>
          <Top5ClustersChart
            clusters={clusters}
            selectedYear={selectedYear ?? undefined}
            onBarClick={(id) => {
              setSelectedClusterId(id);
              setSelectedYear(null);
            }}
          />
        </div>
      )}
      </div>

      {/* ── Drilldown panel ── */}
      {/* @ts-ignore dynamic import SSR false */}
      <ClusterDrilldownPanel
        data={drilldownData}
        loading={drilldownLoading}
        selectedYear={selectedYear}
        onClearYear={() => setSelectedYear(null)}
      />
    </div>
  );
}
