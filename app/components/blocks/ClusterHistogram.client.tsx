"use client";

import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
  ReferenceLine,
} from 'recharts';

import { PHASES } from '@/constants/analysis';

type ClusterRecord = {
  clusterId: number | string;
  clusterName?: string;
  count: number;
};

interface Props {
  // array of clusters sorted by rank (largest first). We'll take up to `limit` entries.
  clusters: ClusterRecord[];
  limit?: number; // default 200
}

function formatNumber(n: number) {
  return n.toLocaleString();
}

export default function ClusterHistogram({ clusters, limit = 200 }: Props) {
  // Use Phase 1 accent color for histogram bars
  const paletteColor = PHASES[0]?.accentColor ?? '#30d158';

  const prepared = useMemo(() => {
    const slice = clusters.slice(0, limit);
    const total = slice.reduce((s, c) => s + (Number(c.count) || 0), 0);
    let running = 0;
    return slice.map((c, i) => {
      running += Number(c.count) || 0;
      return {
        rank: i + 1,
        clusterId: c.clusterId,
        name: c.clusterName ?? String(c.clusterId),
        count: Number(c.count) || 0,
        cumulative: running,
        cumulativePct: total > 0 ? (running / total) * 100 : 0,
      };
    });
  }, [clusters, limit]);

  // X-axis ticks every 5 ranks (1,6,11,... or 5,10,15 depending on preference).
  const xTicks = useMemo(() => {
    if (!prepared || prepared.length === 0) return [] as number[];
    return prepared.map((d) => d.rank).filter((r) => r % 5 === 0);
  }, [prepared]);

  const totalCount = useMemo(() => prepared.length ? prepared[prepared.length - 1].cumulative : 0, [prepared]);

  return (
    <>
      <div style={{ width: '100%', height: 360 }}>
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={prepared} margin={{ top: 8, right: 48, left: 24, bottom: 24 }}>
            <CartesianGrid stroke="#262626" strokeDasharray="3 3" />
            <XAxis dataKey="rank" ticks={xTicks} tick={{ fill: '#D1D5DB', fontSize: 12 }} allowDecimals={false} />
            <YAxis yAxisId="left" tick={{ fill: '#D1D5DB', fontSize: 12 }} />
            <YAxis
              yAxisId="right"
              orientation="right"
              tickFormatter={(v) => `${Math.round(Number(v))}%`}
              domain={[0, 100]}
              tick={{ fill: '#D1D5DB', fontSize: 12 }}
            />

            <Tooltip
              content={({ active, payload, label }: any) => {
                if (!active || !payload || !payload.length) return null;
                const bar = payload.find((p: any) => p.dataKey === 'count');
                const line = payload.find((p: any) => p.dataKey === 'cumulativePct' || p.dataKey === 'cumulative');
                return (
                  <div style={{ background: '#1d1d1f', border: '1px solid #3a3a3c', borderRadius: 8, padding: 10, color: '#F5F5F7', fontSize: 13 }}>
                    <div style={{ color: '#D1D5DB', marginBottom: 6 }}>Rank {label}</div>
                    {bar && (
                      <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
                        <div style={{ width: 10, height: 10, background: paletteColor, borderRadius: 2 }} />
                        <div>{bar.name ?? 'Count'}: <strong>{formatNumber(bar.value)}</strong></div>
                      </div>
                    )}
                    {line && (
                      <div style={{ color: '#D1D5DB', marginTop: 6 }}>Cumulative: <strong>{Number(line.value).toFixed(2)}%</strong></div>
                    )}
                  </div>
                );
              }}
            />
            <Bar yAxisId="left" dataKey="count" fill={paletteColor} fillOpacity={0.85} barSize={8} name="Count" />

            {/* Cumulative % line — must be in ComposedChart to render alongside Bar */}
            <Line
              yAxisId="right"
              type="monotone"
              dataKey="cumulativePct"
              stroke="#FF9F0A"
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 3, fill: '#FF9F0A' }}
              strokeDasharray="4 4"
              isAnimationActive={false}
              name="Cumulative %"
            />

            <ReferenceLine y={100} yAxisId="right" stroke="#3a3a3c" strokeDasharray="4 4" />
            <Legend wrapperStyle={{ color: '#E5E7EB', fontSize: 13 }} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      <div className="mt-3 text-sm text-[#A1A1A6]">Total patents (shown): {formatNumber(totalCount)}</div>
    </>
  );
}
