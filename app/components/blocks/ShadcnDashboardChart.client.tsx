"use client";

import React from 'react';
import { LineChart, Line, XAxis, YAxis, Tooltip, CartesianGrid, ResponsiveContainer, ReferenceLine, ReferenceDot } from 'recharts';

interface Props {
  data: any[];
  selectedClusters: any[];
  colors: string[];
  onToggleCluster?: (id: number) => void;
  showLegend?: boolean;
  onYearSelect?: (year: string | number) => void;
  selectedYear?: string | number;
  /** Year → total-all-clusters count, used for share % in tooltip */
  yearTotals?: Record<string, number>;
  /** Currently selected cluster ID (highlights line) */
  selectedClusterId?: number | null;
  /** Called when a line is clicked — selects that cluster (and optionally a year) */
  onClusterSelect?: (clusterId: number, year?: number) => void;
}

function valueFormatter(value: number) {
  return value.toLocaleString();
}

export default function ShadcnDashboardChart({ data, selectedClusters, colors, onToggleCluster, showLegend = true, onYearSelect, selectedYear, yearTotals: _yearTotals, selectedClusterId, onClusterSelect }: Props) {
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10 }} className="w-full">
      <div style={{ height: 340, position: 'relative' }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 10, right: 20, left: 0, bottom: 0 }}
          onClick={(e: any) => {
            const label = e?.activeLabel;
            if (label !== undefined && label !== null) {
              onYearSelect && onYearSelect(label);
              const firstKey = e?.activePayload?.[0]?.dataKey as string | undefined;
              if (firstKey?.startsWith('c') && onClusterSelect) {
                const cid = parseInt(firstKey.slice(1), 10);
                if (!isNaN(cid)) onClusterSelect(cid, Number(label));
              }
            }
          }}
        >
          <CartesianGrid stroke="#262626" strokeDasharray="3 3" />
          <XAxis dataKey="year" tick={{ fill: '#D1D5DB', fontSize: 12 }} />
          <YAxis tick={{ fill: '#D1D5DB', fontSize: 12 }} />
          <Tooltip
            // Use a custom content renderer so we can show color swatches next to each
            // series value (the default tooltip can render all-white values depending
            // on styling). The custom tooltip uses the cluster mapping to pick the
            // correct stroke color for each entry.
            content={({ active, payload, label }: any) => {
              if (!active || !payload || !payload.length) return null;
              return (
                  <div
                    style={{
                      background: '#1d1d1f',
                      border: '1px solid #3a3a3c',
                      borderRadius: 10,
                      fontSize: 13,
                      padding: '8px 10px',
                      color: '#F5F5F7',
                      minWidth: 160,
                    }}
                  >
                  <div style={{ color: '#D1D5DB', marginBottom: 6 }}>{label}</div>
                  {payload.map((p: any) => {
                    // Attempt to resolve a color for the series. The payload sometimes
                    // includes a stroke or color; fall back to matching the dataKey
                    // against selectedClusters.
                    const dataKey: string = p.dataKey;
                    const clusterIndex = selectedClusters.findIndex((c: any) => `c${c.clusterId}` === dataKey);
                    const swatch = colors[clusterIndex >= 0 ? clusterIndex % colors.length : 0] || p.stroke || p.color || '#F5F5F7';
                    // Compute cumulative (running) total up to the hovered label (year)
                    const dataIndex = data.findIndex((d: any) => String(d.year) === String(label));
                    const cumulative = dataIndex >= 0
                      ? data.slice(0, dataIndex + 1).reduce((s: number, dd: any) => s + (Number(dd[dataKey]) || 0), 0)
                      : Number(p.value || 0);
                    // Compute year-over-year percent change ((current - prev) / prev) * 100
                    const current = Number(p.value || 0);
                    const prev = dataIndex > 0 ? Number(data[dataIndex - 1]?.[dataKey] ?? 0) : 0;
                    let deltaPct = 0;
                    if (prev === 0) {
                      deltaPct = current === 0 ? 0 : 100; // show 100% for new activity when previous is zero
                    } else {
                      deltaPct = ((current - prev) / prev) * 100;
                    }
                    const deltaColor = deltaPct > 0 ? '#30d158' : deltaPct < 0 ? '#ff453a' : '#A1A1A6';
                    const deltaArrow = deltaPct > 0 ? '▲' : deltaPct < 0 ? '▼' : '';

                    return (
                      <div key={dataKey} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                        <span aria-hidden style={{ width: 12, height: 12, display: 'inline-block', background: swatch, borderRadius: 3, flex: '0 0 12px' }} />
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{ color: '#F5F5F7', fontSize: 12 }}>{p.name}</span>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
                            <span style={{ color: swatch, fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>{valueFormatter(current)}</span>
                            <span style={{ color: deltaColor, fontSize: 11, fontVariantNumeric: 'tabular-nums' }}>{deltaArrow} {Math.abs(deltaPct).toFixed(1)}%</span>
                          </div>
                          <span style={{ color: '#A1A1A6', fontSize: 11, fontVariantNumeric: 'tabular-nums' }}>Total: {valueFormatter(cumulative)}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            }}
            cursor={{ fill: 'rgba(255,255,255,0.04)' }}
          />
          {/* Default Recharts legend removed — using accessible custom legend below to avoid duplicate entries */}
          {selectedClusters.map((c: any, i: number) => {
            const isSelected = selectedClusterId !== undefined && selectedClusterId !== null
              ? c.clusterId === selectedClusterId
              : true;
            return (
              <Line
                key={c.clusterId}
                type="monotone"
                dataKey={`c${c.clusterId}`}
                stroke={colors[i % colors.length]}
                strokeWidth={isSelected ? 2.5 : 1.5}
                strokeOpacity={isSelected ? 1 : 0.35}
                dot={false}
                name={c.clusterName}
                activeDot={{ r: 4, strokeWidth: 0 }}
              />
            );
          })}

          {/* If a year is selected, draw a vertical reference line and dots for each series */}
          {selectedYear !== undefined && selectedYear !== null && (
            <>
              <ReferenceLine x={String(selectedYear)} stroke="rgba(255,255,255,0.12)" strokeWidth={2} />
              {selectedClusters.map((c: any, i: number) => {
                const row = data.find((d: any) => String(d.year) === String(selectedYear));
                const val = row ? Number(row[`c${c.clusterId}`] ?? 0) : 0;
                return (
                  <ReferenceDot
                    key={`refdot-${c.clusterId}`}
                    x={String(selectedYear)}
                    y={val}
                    r={4}
                    fill={colors[i % colors.length]}
                    stroke="#000"
                    strokeWidth={1}
                  />
                );
              })}
            </>
          )}
        </LineChart>
      </ResponsiveContainer>
      </div>

      {/* pinned tooltip overlay removed: tooltip already shows similar info on hover */}

      {/* Accessible legend with keyboard toggles (optional) */}
      {showLegend !== false && (
        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }} role="list" aria-label="Chart legend">
          {selectedClusters.map((c: any, i: number) => (
            <div key={`legend-${c.clusterId}`} role="listitem">
              <button
                type="button"
                onClick={() => onToggleCluster && onToggleCluster(c.clusterId)}
                aria-pressed={true}
                style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.04)' }}
              >
                <span aria-hidden style={{ width: 12, height: 12, display: 'inline-block', background: colors[i % colors.length], borderRadius: 3 }} />
                <span style={{ fontSize: 13, color: '#E5E7EB' }}>{c.clusterName}</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
