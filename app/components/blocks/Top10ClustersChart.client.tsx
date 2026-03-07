"use client";

/**
 * @file Top10ClustersChart.client.tsx
 * @description Horizontal bar chart displaying the top 10 technology clusters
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
} from 'recharts';

interface ClusterRow {
  name: string;
  patents: number;
  color: string;
}

interface Props {
  clusters: any[];
  /** Maximum number of clusters to display (default: 10) */
  maxItems?: number;
  /** Currently selected cluster ID — highlighted in the chart */
  selectedClusterId?: number | null;
  /** Called when a bar is clicked */
  onBarClick?: (clusterId: number) => void;
}

const COLORS = [
  '#2997ff',
  '#30d158',
  '#ffd60a',
  '#ff7ab6',
  '#a78bfa',
  '#fb923c',
  '#60a5fa',
  '#f87171',
  '#34d399',
  '#e879f9',
];

// Keep full names for axis labels; we'll compute a dynamic width so labels are fully visible.

function formatPatents(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (value >= 1_000) return `${(value / 1_000).toFixed(0)}k`;
  return String(value);
}

export default function Top10ClustersChart({ clusters, maxItems = 10, selectedClusterId, onBarClick }: Props) {
  const top10: Array<ClusterRow & { clusterId: number }> = [...clusters]
    .sort((a, b) => b.totalPatents - a.totalPatents)
    .slice(0, maxItems)
    .map((c, i) => ({
      name: String(c.clusterName),
      patents: c.totalPatents,
      color: COLORS[i % COLORS.length],
      clusterId: c.clusterId as number,
    }));

  // Estimate Y axis width from longest label (approx 8px per character at this font size)
  const maxLabelLen = top10.reduce((m, t) => Math.max(m, (t.name || '').length), 0);
  const yAxisWidth = Math.min(420, Math.max(140, Math.ceil(maxLabelLen * 8)));

  // Recharts horizontal bar: layout="vertical" means bars go left→right
  return (
    <div style={{ width: '100%', height: 360 }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart
          data={top10}
          layout="vertical"
          margin={{ top: 4, right: 48, left: 8, bottom: 4 }}
          onClick={(e: any) => {
            const cid = e?.activePayload?.[0]?.payload?.clusterId;
            if (typeof cid === 'number' && onBarClick) onBarClick(cid);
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
            wrapperStyle={{ color: '#F5F5F7' }}
            formatter={(value: number) => [value.toLocaleString(), 'Patents']}
          />
          <Bar dataKey="patents" radius={[0, 4, 4, 0]} cursor={onBarClick ? 'pointer' : 'default'}>
            {top10.map((entry, index) => (
              <Cell
                key={`cell-${index}`}
                fill={selectedClusterId !== undefined && selectedClusterId !== null
                  ? entry.clusterId === selectedClusterId ? '#2997ff' : '#2c2c2e'
                  : entry.color
                }
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      {/* Legend removed — bars are labelled directly on the Y axis. */}
    </div>
  );
}
