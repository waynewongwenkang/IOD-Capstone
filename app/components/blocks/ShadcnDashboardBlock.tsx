"use client";

import React, { useMemo, useState } from 'react';
import type { Phase1Summary } from '@/types';
import dynamic from 'next/dynamic';
const ShadcnDashboardChart = dynamic(() => import('./ShadcnDashboardChart.client'), { ssr: false });
const Top10ClustersChart = dynamic(() => import('./Top10ClustersChart.client'), { ssr: false });
const ClusterHistogram = dynamic(() => import('./ClusterHistogram.client'), { ssr: false });
const ClusterDrilldown = dynamic(() => import('./ClusterDrilldown.client'), { ssr: false });

interface Props {
  summary: Phase1Summary;
}

const COLORS = [
  '#2997ff',
  '#30d158',
  '#ffd60a',
  '#ff7ab6',
  '#a78bfa',
  '#fb923c',
  '#60a5fa',
];

function formatYearRange(start: number, end: number) {
  return `${start}–${end}`;
}

/**
 * Client-side dashboard block with interactive chart and simple filters.
 * - multi-select clusters (by name)
 * - year range slice
 * - renders a Recharts LineChart for selected clusters (client-only)
 */
export default function ShadcnDashboardBlock({ summary }: Props) {
  const clusters = summary.clusters ?? [];
  const startYear = summary.yearRange?.start ?? 1976;
  const endYear = summary.yearRange?.end ?? 2024;

  const [activeTab, setActiveTab] = useState<'overview' | 'top10' | 'histogram'>('overview');

  const [query, setQuery] = useState<string>('');
  const [selectedIds, setSelectedIds] = useState<number[]>(() => clusters.slice(0, 5).map((c: any) => c.clusterId));
  const [yearFrom, setYearFrom] = useState<number>(startYear);
  const [yearTo, setYearTo] = useState<number>(endYear);

  // Drilldown state — cluster + optional year selected by interaction
  const topClusterId = clusters.length > 0 ? (clusters[0].clusterId as number) : null;
  const [selectedClusterId, setSelectedClusterId] = useState<number | null>(topClusterId);
  const [selectedYear, setSelectedYear] = useState<number | null>(null);

  // Persist selected clusters and color mapping in localStorage for stable UX
  const STORAGE_KEY = 'dashboard:phase1';
  // colorMap: { [clusterId]: color }
  const [colorMap, setColorMap] = useState<Record<number, string>>(() => {
    try {
      const raw = typeof window !== 'undefined' ? window.localStorage.getItem(STORAGE_KEY) : null;
      if (raw) {
        const parsed = JSON.parse(raw);
        return parsed.colorMap ?? {};
      }
    } catch (e) {
      // ignore
    }
    return {};
  });

  // Load selectedIds from storage on mount (if present)
  React.useEffect(() => {
    try {
      const raw = window.localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed.selectedIds)) setSelectedIds(parsed.selectedIds.slice(0, 10));
        if (parsed.colorMap) setColorMap(parsed.colorMap);
      }
    } catch (e) {
      /* ignore */
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Save selection + colorMap whenever they change
  React.useEffect(() => {
    try {
      const raw = JSON.stringify({ selectedIds, colorMap });
      window.localStorage.setItem(STORAGE_KEY, raw);
    } catch (e) {
      // ignore
    }
  }, [selectedIds, colorMap]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    // Only include clusters that match the name query AND have at least one
    // patent in the selected year window. This ensures the "Showing X of Y"
    // stat reflects clusters with data in the chosen range.
    return clusters.filter((c: any) => {
      if (q && !c.clusterName.toLowerCase().includes(q)) return false;
      // If the cluster has no growthSeries entries in the selected range,
      // exclude it from the filtered list.
      const hasInRange = Array.isArray(c.growthSeries)
        ? c.growthSeries.some((p: any) => p.year >= yearFrom && p.year <= yearTo && (p.count ?? 0) > 0)
        : false;
      return hasInRange;
    });
  }, [clusters, query, yearFrom, yearTo]);

  // Dynamic stats based on current filters (filtered clusters and year window)
  const displayedClusterCount = filtered.length;

  const displayedPatents = useMemo(() => {
    let total = 0;
    for (const c of filtered) {
      for (const p of c.growthSeries) {
        if (p.year >= yearFrom && p.year <= yearTo) total += p.count ?? 0;
      }
    }
    return total;
  }, [filtered, yearFrom, yearTo]);

  const selectedClusters = useMemo(() => {
    return clusters.filter((c: any) => selectedIds.includes(c.clusterId));
  }, [clusters, selectedIds]);

  // Total patents per year across ALL clusters — used for share computation in tooltip
  const yearTotals = useMemo<Record<string, number>>(() => {
    const map: Record<string, number> = {};
    for (const c of clusters) {
      for (const pt of (c.growthSeries ?? [])) {
        const k = String(pt.year);
        map[k] = (map[k] ?? 0) + (Number(pt.count) || 0);
      }
    }
    return map;
  }, [clusters]);

  // Convenient lookup: clusterId → cluster (for drilldown label + topTerms)
  const clusterById = useMemo(() => {
    const m = new Map<number, any>();
    for (const c of clusters) m.set(c.clusterId as number, c);
    return m;
  }, [clusters]);

  const selectedClusterInfo = selectedClusterId !== null ? clusterById.get(selectedClusterId) : null;

  // Build data for Recharts: array of { year, c<ID>: value, ... }
  const chartData = useMemo(() => {
    const years = Array.from({ length: yearTo - yearFrom + 1 }, (_, i) => yearFrom + i);
    const data = years.map((y) => {
      const row: Record<string, any> = { year: String(y) };
      for (const c of selectedClusters) {
        const map = new Map<number, number>();
        for (const p of c.growthSeries) map.set(p.year, p.count ?? 0);
        row[`c${c.clusterId}`] = map.get(y) ?? 0;
      }
      return row;
    });
    return { data };
  }, [selectedClusters, yearFrom, yearTo]);

  // Provide stable colors per clusterId, stored in colorMap
  React.useEffect(() => {
    const map = { ...colorMap } as Record<number, string>;
    let nextIdx = Object.keys(map).length;
    let changed = false;
    for (const c of selectedClusters) {
      if (!map[c.clusterId]) {
        map[c.clusterId] = COLORS[nextIdx % COLORS.length];
        nextIdx += 1;
        changed = true;
      }
    }
    if (changed) setColorMap(map);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedClusters]);

  // colorsForSelected intentionally unused — colors resolved per cluster via colorMap in chart
  // const colorsForSelected = selectedClusters.map(...);

  function toggleSelect(id: number) {
    setSelectedIds((prev) => {
      const has = prev.includes(id);
      if (has) return prev.filter((x) => x !== id);
      // Prevent selecting more than 10 clusters
      if (prev.length >= 10) return prev;
      return [...prev, id];
    });
  }

  function onClusterKeyDown(e: React.KeyboardEvent, id: number) {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      toggleSelect(id);
    }
  }

  // Tab style helpers
  function tabStyle(tab: 'overview' | 'top10' | 'histogram'): React.CSSProperties {
    const active = activeTab === tab;
    return {
      background: active ? '#1d1d1f' : 'transparent',
      border: active ? '1px solid #3a3a3c' : '1px solid transparent',
      borderRadius: '8px',
      padding: '6px 18px',
      fontSize: '13px',
      fontWeight: active ? 500 : 400,
      color: active ? '#F5F5F7' : '#A1A1A6',
      cursor: 'pointer',
      transition: 'all 0.2s ease',
      fontFamily: 'inherit',
    };
  }

  // Keep a measured minimum height equal to the Overview content so switching tabs
  // doesn't cause the parent section to jump in height.
  const overviewRef = React.useRef<HTMLDivElement | null>(null);
  const overviewContainerRef = React.useRef<HTMLDivElement | null>(null);
  const chartCardRef = React.useRef<HTMLDivElement | null>(null);
  const [tabsMinHeight, setTabsMinHeight] = useState<number | undefined>(undefined);

  React.useEffect(() => {
    // Use ResizeObserver to update measurement when the Overview chart card changes
    // (e.g. charts finish rendering, legend sizes change, fonts load).
    // Prefer measuring the whole Overview container (stats + chart + aside) so
    // the other tab content matches the full section height when switching.
    const roTarget = overviewContainerRef.current ?? chartCardRef.current ?? overviewRef.current;
    if (!roTarget) return;

    const obs = new (window as any).ResizeObserver((entries: any[]) => {
      for (const entry of entries) {
        const h = Math.ceil(entry.contentRect.height);
        if (h && h > 0) setTabsMinHeight(h);
      }
    });
    obs.observe(roTarget);

    // Fallback: measure once and listen to window resize
    function measureOnce() {
      const h = overviewContainerRef.current?.offsetHeight ?? chartCardRef.current?.offsetHeight ?? overviewRef.current?.offsetHeight;
      if (h && h > 0) setTabsMinHeight(h);
    }
    measureOnce();
    window.addEventListener('resize', measureOnce);

    return () => {
      try {
        obs.disconnect();
      } catch (e) {
        /* ignore */
      }
      window.removeEventListener('resize', measureOnce);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [chartCardRef.current, overviewRef.current]);

  return (
    <div className="bg-[#0b0b0d] border border-[#3a3a3c] rounded-2xl p-6">
      {/* Header */}
      <div className="mb-5">
        <p className="text-sm uppercase tracking-widest text-[#F5F5F7]">Phase 1</p>
        <h2 className="text-2xl font-semibold text-[#F5F5F7]">Analytics</h2>
      </div>

      {/* Tab bar */}
      <div
        role="tablist"
        aria-label="Dashboard views"
        style={{ display: 'flex', gap: '6px', marginBottom: '24px', background: '#111113', borderRadius: '10px', padding: '4px', width: 'fit-content' }}
      >
        <button
          role="tab"
          aria-selected={activeTab === 'overview'}
          style={tabStyle('overview')}
          onClick={() => setActiveTab('overview')}
        >
          Overview
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'top10'}
          style={tabStyle('top10')}
          onClick={() => setActiveTab('top10')}
        >
          Top 10 Clusters
        </button>
        <button
          role="tab"
          aria-selected={activeTab === 'histogram'}
          style={tabStyle('histogram')}
          onClick={() => setActiveTab('histogram')}
        >
          Cluster histogram
        </button>
      </div>

      {/* ── OVERVIEW TAB ── */}
      {activeTab === 'overview' && (
        <>
      <div ref={overviewContainerRef}>
        <div ref={overviewRef} className="mb-6 grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#1d1d1f] border border-[#3a3a3c] rounded-lg px-4 py-4 text-sm text-[#F5F5F7] text-center">
          <div className="text-xs text-[#A1A1A6]">Clusters (filtered)</div>
          <div className="text-3xl font-semibold">{displayedClusterCount}</div>
          <div className="text-xs text-[#A1A1A6]">Showing {displayedClusterCount} of {summary.totalClusters}</div>
        </div>

        <div className="bg-[#1d1d1f] border border-[#3a3a3c] rounded-lg px-4 py-4 text-sm text-[#F5F5F7] text-center">
          <div className="text-xs text-[#A1A1A6]">Patents (range)</div>
          <div className="text-3xl font-semibold">{displayedPatents.toLocaleString()}</div>
          <div className="text-xs text-[#A1A1A6]">{formatYearRange(yearFrom, yearTo)}</div>
        </div>

        <div className="bg-[#1d1d1f] border border-[#3a3a3c] rounded-lg px-4 py-4 text-sm text-[#F5F5F7] text-center">
          <div className="text-xs text-[#A1A1A6]">Historical coverage</div>
          <div className="text-3xl font-semibold">{yearTo - yearFrom + 1} yrs</div>
          <div className="text-xs text-[#A1A1A6]">({yearFrom}–{yearTo})</div>
        </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
          <div ref={chartCardRef} className="lg:col-span-2 bg-[#1d1d1f] border border-[#3a3a3c] rounded-xl p-4">
            <div className="flex items-center justify-between mb-3">
              <div className="text-xs text-[#A1A1A6] uppercase tracking-wider">Top cluster growth</div>
              <div className="text-xs text-[#a1a1a6]">{formatYearRange(yearFrom, yearTo)}</div>
            </div>

            <div>
              {/* Dynamically loaded client-only chart */}
              <ShadcnDashboardChart
                data={chartData.data}
                selectedClusters={selectedClusters}
                colors={COLORS}
                onToggleCluster={(id: number) => toggleSelect(id)}
                yearTotals={yearTotals}
                selectedClusterId={selectedClusterId}
                onClusterSelect={(cid: number, yr?: number) => {
                  setSelectedClusterId(cid);
                  if (yr !== undefined) setSelectedYear(yr);
                }}
                onYearSelect={(yr) => setSelectedYear(Number(yr))}
                selectedYear={selectedYear ?? undefined}
              />
            </div>
          </div>

          {/* Top clusters bar chart — click a bar to select a cluster */}
          <div className="lg:col-span-1 bg-[#1d1d1f] border border-[#3a3a3c] rounded-xl p-4">
            <div className="text-xs text-[#A1A1A6] uppercase tracking-wider mb-3">By total patents</div>
            <Top10ClustersChart
              clusters={clusters}
              maxItems={7}
              selectedClusterId={selectedClusterId}
              onBarClick={(cid: number) => {
                setSelectedClusterId(cid);
                setSelectedYear(null);
              }}
            />
          </div>

          <aside className="bg-[#1d1d1f] border border-[#3a3a3c] rounded-xl p-4">
            <div className="mb-3">
              <label className="text-xs text-[#A1A1A6]">Search clusters</label>
              <input
                aria-label="Search clusters"
                className="w-full mt-2 px-3 py-2 bg-[#0b0b0d] border border-[#2c2c2e] rounded text-sm text-[#F5F5F7]"
                placeholder="Filter by name"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
              />
            </div>

            <div className="mb-3">
              <label className="text-xs text-[#A1A1A6]">Year range</label>
              <div className="flex gap-2 mt-2">
                <input aria-label="Start year" className="w-1/2 px-2 py-1 bg-[#0b0b0d] border border-[#2c2c2e] rounded text-sm text-[#F5F5F7]" type="number" value={yearFrom} min={startYear} max={yearTo} onChange={(e) => setYearFrom(Number(e.target.value))} />
                <input aria-label="End year" className="w-1/2 px-2 py-1 bg-[#0b0b0d] border border-[#2c2c2e] rounded text-sm text-[#F5F5F7]" type="number" value={yearTo} min={yearFrom} max={endYear} onChange={(e) => setYearTo(Number(e.target.value))} />
              </div>
            </div>

            <div className="mb-2">
              <div className="text-xs text-[#A1A1A6] mb-2">Clusters</div>
              <div className="max-h-48 overflow-auto pr-2" role="list" aria-label="Cluster list">
                {filtered.slice(0, 50).map((c: any) => (
                  <div key={c.clusterId} role="listitem" className="flex items-center justify-between gap-2 mb-2">
                    <div className="flex items-center gap-2">
                      <input
                        id={`cluster-${c.clusterId}`}
                        type="checkbox"
                        checked={selectedIds.includes(c.clusterId)}
                        onChange={() => toggleSelect(c.clusterId)}
                        aria-checked={selectedIds.includes(c.clusterId)}
                        aria-labelledby={`cluster-label-${c.clusterId}`}
                        disabled={!selectedIds.includes(c.clusterId) && selectedIds.length >= 10}
                        title={!selectedIds.includes(c.clusterId) && selectedIds.length >= 10 ? 'Maximum 10 clusters selectable — deselect one to add another' : undefined}
                      />
                      <div
                        id={`cluster-label-${c.clusterId}`}
                        className="text-sm text-[#F5F5F7]"
                        tabIndex={0}
                        role="button"
                        onKeyDown={(e) => onClusterKeyDown(e, c.clusterId)}
                      >
                        {c.clusterName}
                      </div>
                    </div>
                    <div className="text-xs text-[#A1A1A6]">{c.totalPatents.toLocaleString()}</div>
                  </div>
                ))}
              </div>

              {/* Screen-reader friendly toggles (visible only to assistive tech) */}
              <ul className="sr-only" aria-label="Cluster toggles">
                {filtered.slice(0, 50).map((c: any) => (
                  <li key={`sr-${c.clusterId}`}>
                    <button type="button" onClick={() => toggleSelect(c.clusterId)} aria-pressed={selectedIds.includes(c.clusterId)}>
                      {selectedIds.includes(c.clusterId) ? `Deselect ${c.clusterName}` : `Select ${c.clusterName}`}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex gap-2 mt-3">
              <button aria-label="Select top five clusters" type="button" className="flex-1 px-3 py-2 rounded bg-[#1f6ed6] text-white text-sm" onClick={() => setSelectedIds(filtered.slice(0, 5).map((c: any) => c.clusterId))}>
                Select top 5
              </button>
              <button aria-label="Clear selected clusters" type="button" className="flex-1 px-3 py-2 rounded border border-[#3a3a3c] text-sm text-[#F5F5F7]" onClick={() => setSelectedIds([])}>
                Clear
              </button>
            </div>
          </aside>
        </div>
      </div>

        {/* ── Drilldown panel ── */}
        <ClusterDrilldown
          clusterId={selectedClusterId}
          year={selectedYear}
          clusterName={selectedClusterInfo?.clusterName ?? `Cluster ${selectedClusterId}`}
          expectedTrack={summary.taxonomyTrack}
          expectedRunId={summary.analyticalRunId}
          topTerms={selectedClusterInfo?.topTerms ?? []}
          onClearYear={() => setSelectedYear(null)}
        />
        </>
      )}

      {/* ── TOP 10 CLUSTERS TAB ── */}
      {activeTab === 'top10' && (
        <div style={{ minHeight: tabsMinHeight }}>
          <div className="mb-4">
            <p className="text-sm text-[#A1A1A6]">Top 10 technology clusters ranked by total patent count. Click a bar to drill down.</p>
          </div>
          <div className="bg-[#1d1d1f] border border-[#3a3a3c] rounded-xl p-4">
            <Top10ClustersChart
              clusters={clusters}
              selectedClusterId={selectedClusterId}
              onBarClick={(cid: number) => {
                setSelectedClusterId(cid);
                setSelectedYear(null);
                // Switch to overview to show the drilldown panel
              }}
            />
          </div>
          <ClusterDrilldown
            clusterId={selectedClusterId}
            year={selectedYear}
            clusterName={selectedClusterInfo?.clusterName ?? `Cluster ${selectedClusterId}`}
            expectedTrack={summary.taxonomyTrack}
            expectedRunId={summary.analyticalRunId}
            topTerms={selectedClusterInfo?.topTerms ?? []}
            onClearYear={() => setSelectedYear(null)}
          />
        </div>
      )}
      {activeTab === 'histogram' && (
        <div style={{ minHeight: tabsMinHeight }}>
          <div className="mb-4">
            <p className="text-sm text-[#A1A1A6]">Cluster distribution and cumulative coverage across ranked clusters.</p>
          </div>
          <div className="bg-[#1d1d1f] border border-[#3a3a3c] rounded-xl p-4">
            <ClusterHistogram clusters={clusters.map((c: any) => ({ clusterId: c.clusterId, clusterName: c.clusterName, count: c.totalPatents }))} limit={200} />
          </div>
        </div>
      )}
    </div>
  );
}
