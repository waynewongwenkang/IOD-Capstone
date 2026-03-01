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
  showLegend?: boolean;
  onYearSelect?: (year: string | number) => void;
  selectedYear?: string | number;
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
  showLegend = true,
  onYearSelect,
  selectedYear,
}: Props) {
  return (
    <div style={{ height: 380, position: 'relative' }} className="w-full">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart
          data={data}
          margin={{ top: 10, right: 20, left: 0, bottom: 0 }}
          onClick={(e: any) => {
            const label = e?.activeLabel;
            if (label !== undefined && label !== null) onYearSelect && onYearSelect(label);
          }}
        >
          <CartesianGrid stroke="#262626" strokeDasharray="3 3" />
          <XAxis dataKey="year" tick={{ fill: '#A1A1A6' }} />
          <YAxis tick={{ fill: '#A1A1A6' }} />
          <Tooltip
            content={({ active, payload, label }: any) => {
              if (!active || !payload || !payload.length) return null;
              return (
                <div
                  style={{
                    background: '#1d1d1f',
                    border: '1px solid #3a3a3c',
                    borderRadius: 10,
                    fontSize: 12,
                    padding: '8px 10px',
                    color: '#F5F5F7',
                    minWidth: 160,
                  }}
                >
                  <div style={{ color: '#A1A1A6', marginBottom: 6 }}>{label}</div>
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
                    const cumulative =
                      dataIndex >= 0
                        ? data
                            .slice(0, dataIndex + 1)
                            .reduce((s: number, dd: any) => s + (Number(dd[dataKey]) || 0), 0)
                        : Number(p.value || 0);
                    const current = Number(p.value || 0);
                    const prev =
                      dataIndex > 0 ? Number(data[dataIndex - 1]?.[dataKey] ?? 0) : 0;
                    let deltaPct = 0;
                    if (prev === 0) {
                      deltaPct = current === 0 ? 0 : 100;
                    } else {
                      deltaPct = ((current - prev) / prev) * 100;
                    }
                    const deltaColor =
                      deltaPct > 0 ? '#30d158' : deltaPct < 0 ? '#ff453a' : '#A1A1A6';
                    const deltaArrow = deltaPct > 0 ? '▲' : deltaPct < 0 ? '▼' : '';

                    return (
                      <div
                        key={dataKey}
                        style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}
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
                          }}
                        />
                        <div style={{ display: 'flex', flexDirection: 'column' }}>
                          <span style={{ color: '#F5F5F7', fontSize: 12 }}>{p.name}</span>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'baseline' }}>
                            <span
                              style={{
                                color: swatch,
                                fontSize: 12,
                                fontVariantNumeric: 'tabular-nums',
                              }}
                            >
                              {valueFormatter(current)}
                            </span>
                            <span
                              style={{
                                color: deltaColor,
                                fontSize: 11,
                                fontVariantNumeric: 'tabular-nums',
                              }}
                            >
                              {deltaArrow} {Math.abs(deltaPct).toFixed(1)}%
                            </span>
                          </div>
                          <span
                            style={{
                              color: '#A1A1A6',
                              fontSize: 11,
                              fontVariantNumeric: 'tabular-nums',
                            }}
                          >
                            Total: {valueFormatter(cumulative)}
                          </span>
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
        <div className="flex gap-2 mt-2" role="list" aria-label="Chart legend">
          {selectedClusters.map((c: any, i: number) => (
            <div key={`legend-${c.clusterId}`} role="listitem">
              <button
                type="button"
                onClick={() => onToggleCluster && onToggleCluster(c.clusterId)}
                aria-pressed={true}
                className="flex items-center gap-2 px-2 py-1 rounded"
                style={{ border: '1px solid rgba(255,255,255,0.04)' }}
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
                <span className="text-sm text-[#F5F5F7]">{c.clusterName}</span>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
