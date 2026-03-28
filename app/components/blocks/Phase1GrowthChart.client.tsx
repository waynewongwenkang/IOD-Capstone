/**
 * @file Phase1GrowthChart.client.tsx
 * @description Phase 1 growth line chart — intro / Phase 1 section ONLY.
 *
 * Intentionally a separate file from ShadcnDashboardChart.client.tsx so that
 * the intro-page chart and the dashboard chart can be fine-tuned independently.
 *
 * This component renders a Recharts LineChart for the top-N clusters'
 * patent-count growth series. It supports optional year selection (crosshair),
 * custom tooltip with YoY delta, and an accessible legend.
 *
 * @module components/blocks
 */
"use client";

import React from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
  ReferenceLine,
  ReferenceDot,
} from 'recharts';

interface Props {
  data: any[];
  selectedClusters: any[];
  colors: string[];
  onToggleCluster?: (id: number) => void;
  /** Called when a legend pill or line is clicked — selects that cluster for drilldown */
  onClusterSelect?: (clusterId: number) => void;
  showLegend?: boolean;
  onYearSelect?: (year: string | number) => void;
  selectedYear?: string | number;
  /** Year → total-all-clusters count, used in tooltip share calculation */
  yearTotals?: Record<number, number>;
}

function valueFormatter(value: number) {
  return value.toLocaleString();
}

/**
 * Phase1GrowthChart
 *
 * Growth line chart for the Phase 1 intro section.
 * Fine-tune this component without affecting the dashboard.
 */
export default function Phase1GrowthChart({
  data,
  selectedClusters,
  colors,
  onToggleCluster,
  onClusterSelect,
  showLegend = true,
  onYearSelect,
  selectedYear,
  yearTotals,
}: Props) {
  return (
    <div style={{ height: 'min(380px, calc(100vh - 300px))', position: 'relative' }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 10, right: 20, left: 0, bottom: 0 }}
          onClick={(e: any) => {
            const label = e?.activeLabel;
            if (label !== undefined && label !== null) {
              // Set the selected year
              onYearSelect && onYearSelect(label);
              // Also select the top-hovered cluster from the active payload
              const firstKey = (e?.activePayload?.[0]?.dataKey as string | undefined);
              if (firstKey?.startsWith('c') && onClusterSelect) {
                const cid = parseInt(firstKey.slice(1), 10);
                if (!isNaN(cid)) onClusterSelect(cid);
              }
            }
          }}
        >
          <CartesianGrid stroke="#262626" strokeDasharray="3 3" />
          <XAxis dataKey="year" tick={{ fill: '#D1D5DB', fontSize: 12 }} />
          <YAxis tick={{ fill: '#D1D5DB', fontSize: 12 }} />
          <Tooltip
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
                  {/* Year-wide total row */}
                  {(() => {
                    const yr = Number(label);
                    const yt = yearTotals?.[yr];
                    if (!yt) return null;
                    return (
                      <div style={{ fontSize: 11, color: '#9aa0a6', marginBottom: 6, borderBottom: '1px solid #3a3a3c', paddingBottom: 6 }}>
                        All clusters · <span style={{ color: '#A1A1A6', fontVariantNumeric: 'tabular-nums' }}>{yt.toLocaleString()}</span> patents
                      </div>
                    );
                  })()}
                  {payload.map((p: any) => {
                    const dataKey: string = p.dataKey;
                    const clusterIndex = selectedClusters.findIndex(
                      (c: any) => `c${c.clusterId}` === dataKey
                    );
                    const swatch =
                      colors[clusterIndex >= 0 ? clusterIndex % colors.length : 0] ||
                      p.stroke ||
                      p.color ||
                      '#F5F5F7';
                    const dataIndex = data.findIndex(
                      (d: any) => String(d.year) === String(label)
                    );
                    const current = Number(p.value || 0);
                    const prev =
                      dataIndex > 0 ? Number(data[dataIndex - 1]?.[dataKey] ?? 0) : 0;
                    const yoyAbs = current - prev;
                    let yoyPct = 0;
                    if (prev === 0) {
                      yoyPct = current === 0 ? 0 : 100;
                    } else {
                      yoyPct = ((current - prev) / prev) * 100;
                    }
                    const deltaColor =
                      yoyAbs > 0 ? '#30d158' : yoyAbs < 0 ? '#ff453a' : '#A1A1A6';
                    const deltaArrow = yoyAbs > 0 ? '▲' : yoyAbs < 0 ? '▼' : '';
                    const yr = Number(label);
                    const totalAll = yearTotals?.[yr] ?? 0;
                    const share = totalAll > 0 ? (current / totalAll) * 100 : null;

                      return (
                      <div
                        key={dataKey}
                        style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 6 }}
                      >
                        <span
                          aria-hidden
                          style={{
                            width: 12,
                            height: 12,
                            display: 'inline-block',
                            background: swatch,
                            borderRadius: 3,
                            flex: '0 0 12px',
                            marginTop: 2,
                          }}
                        />
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
                          <span style={{ color: '#F5F5F7', fontSize: 13 }}>{p.name}</span>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
                            <span style={{ color: swatch, fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
                              {valueFormatter(current)}
                            </span>
                            <span style={{ color: deltaColor, fontSize: 11, fontVariantNumeric: 'tabular-nums' }}>
                              {deltaArrow} {yoyAbs >= 0 ? '+' : ''}{yoyAbs.toLocaleString()} ({Math.abs(yoyPct).toFixed(1)}% YoY)
                            </span>
                          </div>
                          {share !== null && (
                            <span style={{ color: '#D1D5DB', fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>
                              {share.toFixed(1)}% share this year
                            </span>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              );
            }}
            cursor={{ fill: 'rgba(255,255,255,0.04)' }}
          />

          {selectedClusters.map((c: any, i: number) => (
            <Line
              key={c.clusterId}
              type="monotone"
              dataKey={`c${c.clusterId}`}
              stroke={colors[i % colors.length]}
              strokeWidth={2}
              dot={false}
              name={c.clusterName}
            />
          ))}

          {selectedYear !== undefined && selectedYear !== null && (
            <>
              <ReferenceLine
                x={String(selectedYear)}
                stroke="rgba(255,255,255,0.12)"
                strokeWidth={2}
              />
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

      {showLegend !== false && (
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }} role="list" aria-label="Chart legend">
          {selectedClusters.map((c: any, i: number) => (
            <div key={`legend-${c.clusterId}`} role="listitem">
              <button
                type="button"
                onClick={() => {
                  onClusterSelect && onClusterSelect(c.clusterId);
                  onToggleCluster && onToggleCluster(c.clusterId);
                }}
                aria-pressed={true}
                style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.04)' }}
              >
                <span
                  aria-hidden
                  style={{
                    width: 12,
                    height: 12,
                    display: 'inline-block',
                    background: colors[i % colors.length],
                    borderRadius: 3,
                  }}
                />
                <span style={{ fontSize: 13, color: '#E5E7EB' }}>{c.clusterName}</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
