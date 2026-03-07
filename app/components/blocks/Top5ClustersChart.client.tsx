"use client";

/**
 * @file Top5ClustersChart.client.tsx
 * @description Horizontal bar chart displaying the top 5 technology clusters
 * by total patent count. Client-only — do not SSR.
 */

import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  Cell,
  LabelList,
} from 'recharts';

interface ClusterRow {
  name: string;
  patents: number;
  color: string;
}

interface Props {
  clusters: any[];
  selectedYear?: number | string;
  /** Called when a bar is clicked — notifies parent of the selected clusterId */
  onBarClick?: (clusterId: number) => void;
}

const COLORS = [
  '#2997ff',
  '#30d158',
  '#ffd60a',
  '#ff7ab6',
  '#a78bfa',
];

function formatPatents(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(0)}k`;
  return String(value);
}

export default function Top5ClustersChart({ clusters, selectedYear, onBarClick }: Props) {
  // Build top5 rows and, if selectedYear provided, include percent-of-year labels
  const sortedClusters = [...clusters].sort((a, b) => b.totalPatents - a.totalPatents).slice(0, 5);
  // totalForYear intentionally omitted — percent is computed per-cluster against its lifetime total
  let countsForYear: number[] = [];
  const denomForCluster: number[] = [];
  const numeratorByName: Record<string, number> = {};
  const denomByName: Record<string, number> = {};
  if (selectedYear !== undefined) {
    const sy = Number(selectedYear);
    // Compute counts for the selected year across the top5, but compute the
    // denominator (totalForYear) using ALL clusters so the percent reflects
    // each top-5 cluster share of the year-wide total (not just top-5 sum).
    countsForYear = sortedClusters.map((c: any) => {
      const p = (c.growthSeries ?? []).find((g: any) => g.year === sy);
      const v = p ? (p.count ?? 0) : 0;
      // compute lifetime denom for this cluster (prefer totalPatents if present)
      const growthSum = (c.growthSeries ?? []).reduce((ss: number, gg: any) => ss + Number(gg.count ?? 0), 0);
      const denom = Number((c.totalPatents ?? growthSum) || 0);
      denomForCluster.push(denom);
      return v;
    });

    // Sum across all clusters for the selected year (not needed in current UI)
    // const totalForYear = clusters.reduce((s: number, c: any) => {
    //   const p = (c.growthSeries ?? []).find((g: any) => g.year === Number(selectedYear));
    //   return s + (p ? (p.count ?? 0) : 0);
    // }, 0);
  }

  // Map of cluster name -> percent of selected year (rounded)
  const yearCounts: Record<string, number> = {};
  if (selectedYear !== undefined) {
    // For each top-5 cluster compute percent = count(selectedYear) / cluster_lifetime_total
    countsForYear.forEach((v, i) => {
      const c = sortedClusters[i];
      const name = String(c?.clusterName ?? '');
      const growthSum = (c?.growthSeries ?? []).reduce((ss: number, gg: any) => ss + Number(gg.count ?? 0), 0);
      const denom = Number((c?.totalPatents ?? growthSum) || 0);
      const pct = denom > 0 ? parseFloat(((Number(v) / denom) * 100).toFixed(1)) : 0;
      yearCounts[name] = pct;
      numeratorByName[name] = Number(v);
      denomByName[name] = denom;
    });
  }

  const top5: (ClusterRow & { clusterId: number; percentLabel?: string; active?: number; inactive?: number })[] = sortedClusters.map((c: any, i: number) => {
    const name = String(c.clusterName);
    const patents = Number(c.totalPatents ?? 0);
    const color = COLORS[i % COLORS.length];
    // percent formatted: integer if whole, else one decimal
    const pct = yearCounts[name] ?? 0;
    const pctLabel = Number.isInteger(pct) ? `${pct}%` : `${pct.toFixed(1)}%`;
    // If a year is selected, show percent outside the bar; otherwise show total patents count
    const percentLabel = selectedYear !== undefined ? pctLabel : patents.toLocaleString();
    const active = selectedYear !== undefined ? (numeratorByName[name] ?? 0) : patents; // when no selection, active == full bar
    const inactive = Math.max(0, patents - active);
    return { name, patents, color, clusterId: Number(c.clusterId ?? 0), percentLabel, active, inactive };
  });

  const maxLabelLen = top5.reduce((m, t) => Math.max(m, (t.name || '').length), 0);
  const yAxisWidth = Math.min(360, Math.max(120, Math.ceil(maxLabelLen * 8)));

  return (
    <div style={{ width: '100%', height: 380 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={top5}
          layout="vertical"
          margin={{ top: 4, right: 48, left: 8, bottom: 4 }}
          style={{ cursor: onBarClick ? 'pointer' : 'default' }}
          onClick={(chartData: any) => {
            const clusterId = chartData?.activePayload?.[0]?.payload?.clusterId;
            if (clusterId !== undefined && onBarClick) onBarClick(Number(clusterId));
          }}
        >
          <XAxis
            type="number"
            tick={{ fill: '#A1A1A6', fontSize: 11 }}
            tickFormatter={formatPatents}
            axisLine={false}
            tickLine={false}
          />
          <YAxis
            type="category"
            dataKey="name"
            width={yAxisWidth}
            tick={{ fill: '#F5F5F7', fontSize: 12 }}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            cursor={{ fill: 'rgba(255,255,255,0.04)' }}
            contentStyle={{
              background: '#1d1d1f',
              border: '1px solid #3a3a3c',
              borderRadius: 10,
              fontSize: 12,
              padding: '8px 10px',
            }}
            itemStyle={{ color: '#F5F5F7' }}
            labelStyle={{ color: '#A1A1A6' }}
            content={({ payload, label }: any) => {
              if (!payload || !payload.length) return null;
              // payload[0].payload is the row with active/inactive/patents
              const row = payload[0]?.payload;
              if (!row) return null;
              const value = selectedYear !== undefined ? Number(row.active ?? 0) : Number(row.patents ?? 0);
              return (
                <div style={{ background: '#1d1d1f', border: '1px solid #3a3a3c', borderRadius: 10, padding: '8px 10px', color: '#F5F5F7', minWidth: 120 }}>
                  <div style={{ color: '#A1A1A6', marginBottom: 6 }}>{label}</div>
                  <div style={{ fontSize: 13 }}>{value.toLocaleString()}</div>
                </div>
              );
            }}
          />
          {/* Use stacked bars so the selected-year share (active) is visually highlighted */}
          <Bar dataKey="active" stackId="a" radius={[0, 4, 0, 0]}>
            {top5.map((entry, index) => (
              <Cell key={`active-${index}`} fill={entry.color} />
            ))}
          </Bar>
          <Bar dataKey="inactive" stackId="a" radius={[0, 0, 4, 0]}>
            {top5.map((entry, index) => (
              <Cell key={`inactive-${index}`} fill={entry.color} fillOpacity={0.28} style={{ filter: 'grayscale(60%)' }} />
            ))}
            {/* show percent label when selectedYear present; highlight when active. Placed inside Bar so Recharts renders labels correctly */}
            <LabelList
              dataKey="percentLabel"
              position="right"
              fill={selectedYear !== undefined ? '#2997ff' : '#A1A1A6'}
              style={{ fontSize: 12, fontWeight: selectedYear !== undefined ? 600 : 400 }}
            />
          </Bar>
          {Object.keys(yearCounts).length > 0 && (
            <g aria-hidden>
              {/* Recharts does not support a straightforward mapping for percent labels
                  in this simplified patch; the percent is shown in the tooltip instead */}
            </g>
          )}
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}
