'use client';

/**
 * @file AnchorResultsChart.client.tsx
 * @description Historical Signal Explorer — Phase 2 anchor results.
 *
 * Renders a line chart showing how each early-stage predictor's regression
 * coefficient evolved across 40 anchor years (1976–2015) for a selected
 * target outcome. Each line represents one predictor; the X axis is anchor
 * year, Y axis is standardised coefficient.
 *
 * Data source: phase2_anchor_results.csv (~600 rows)
 *   anchor_year × predictor × target → coefficient, sign, absolute_value, rank
 *
 * Features:
 * - Target selector (sustained_growth / Y_total_impact / Y_avg_quality)
 * - Tooltip showing coefficient + rank for hovered year
 * - Reference line at y = 0 (no effect)
 * - Predictors colour-coded consistently with the rest of Phase 2 UI
 *
 * Client Component — uses recharts and useState for target selection.
 *
 * @module components/phases/Phase2DriversSummary
 */

import React, { useState, useMemo } from 'react';
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
} from 'recharts';
import type { Phase2AnchorResult } from '@/types';

interface Props {
  anchorResults: Phase2AnchorResult[];
}

// ── Constants ─────────────────────────────────────────────────────────────────

const TARGETS = [
  { value: 'sustained_growth', label: 'Survival' },
  { value: 'Y_total_impact',   label: 'Total Impact' },
  { value: 'Y_avg_quality',    label: 'Future Quality' },
] as const;

type TargetValue = (typeof TARGETS)[number]['value'];

const PREDICTOR_COLORS: Record<string, string> = {
  early_scale:           '#ffb86b', // muted amber
  early_growth_slope:    '#7bd389', // muted green
  early_acceleration:    '#7fb7ff', // muted blue
  early_volatility:      '#ffd57a', // muted gold
  early_quality_z:       '#7ad0e6', // muted cyan
};

const PREDICTOR_LABELS: Record<string, string> = {
  early_scale:           'Early Scale',
  early_growth_slope:    'Growth Momentum',
  early_acceleration:    'Acceleration',
  early_volatility:      'Volatility',
  early_quality_z:       'Early Quality',
};

function predictorLabel(p: string) {
  return PREDICTOR_LABELS[p] ?? p;
}

function predictorColor(p: string) {
  return PREDICTOR_COLORS[p] ?? '#a1a1a6';
}

// ── Tooltip ───────────────────────────────────────────────────────────────────

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function CustomTooltip({ active, payload, label }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div
      style={{
        background: '#1d1d1f',
        border: '1px solid #3a3a3c',
        borderRadius: 10,
        padding: '10px 14px',
        fontSize: 13,
        color: '#f5f5f7',
        minWidth: 190,
      }}
    >
      <div style={{ color: '#a1a1a6', marginBottom: 6, fontWeight: 500 }}>
        Anchor year: {label}
      </div>
      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
      {payload.map((p: any) => (
        <div
          key={p.dataKey}
          style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 2 }}
        >
          <span style={{ color: p.color }}>{predictorLabel(p.dataKey)}</span>
          <span
            style={{
              fontFamily: '"SF Mono","JetBrains Mono",monospace',
              color: Number(p.value) >= 0 ? '#30d158' : '#ff453a',
            }}
          >
            {Number(p.value) >= 0 ? '+' : ''}{Number(p.value).toFixed(4)}
          </span>
        </div>
      ))}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function AnchorResultsChart({ anchorResults }: Props) {
  const [target, setTarget] = useState<TargetValue>('sustained_growth');

  // Derive sorted list of unique predictors present in the data
  const predictors = useMemo(
    () => [...new Set(anchorResults.map((r) => r.predictor))].sort(),
    [anchorResults],
  );

  // Pivot: { anchor_year -> { [predictor]: coefficient } }
  const chartData = useMemo(() => {
    const filtered = anchorResults.filter((r) => r.target === target);
    const byYear: Record<number, Record<string, number>> = {};
    for (const row of filtered) {
      if (!byYear[row.anchor_year]) byYear[row.anchor_year] = {};
      byYear[row.anchor_year][row.predictor] = row.coefficient;
    }
    return Object.entries(byYear)
      .sort(([a], [b]) => Number(a) - Number(b))
      .map(([year, coefs]) => ({ year: Number(year), ...coefs }));
  }, [anchorResults, target]);

  if (!anchorResults.length) {
    return (
      <div style={{ color: '#a1a1a6', fontSize: 13, textAlign: 'center', padding: '40px 0' }}>
        Anchor results not yet available.
      </div>
    );
  }

  return (
    <div>
      {/* ── Target selector ── */}
      <div style={{ display: 'flex', gap: 8, marginBottom: 20, flexWrap: 'wrap' }}>
        {TARGETS.map((t) => (
          <button
            key={t.value}
            onClick={() => setTarget(t.value)}
            style={{
              background: target === t.value ? '#ffd60a' : 'transparent',
              color: target === t.value ? '#000000' : '#a1a1a6',
              border: `1px solid ${target === t.value ? '#ffd60a' : '#3a3a3c'}`,
              borderRadius: 980,
              padding: '6px 18px',
              fontSize: 13,
              fontWeight: target === t.value ? 600 : 400,
              cursor: 'pointer',
              transition: 'all 0.2s ease',
            }}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* ── Line chart ── */}
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={chartData} margin={{ top: 8, right: 24, left: 0, bottom: 8 }}>
          <CartesianGrid stroke="#262626" strokeDasharray="3 3" />
          <XAxis
            dataKey="year"
            tick={{ fill: '#a1a1a6', fontSize: 12 }}
            tickFormatter={(v) => String(v)}
            label={{ value: 'Anchor year', position: 'insideBottom', offset: -4, fill: '#6e6e73', fontSize: 11 }}
          />
          <YAxis
            tick={{ fill: '#a1a1a6', fontSize: 12 }}
            tickFormatter={(v) => v.toFixed(1)}
            label={{
              value: 'Std. coefficient',
              angle: -90,
              position: 'insideLeft',
              offset: 12,
              fill: '#6e6e73',
              fontSize: 11,
            }}
          />
          <ReferenceLine y={0} stroke="#3a3a3c" strokeWidth={1.5} />
          <Tooltip content={<CustomTooltip />} />
          <Legend
            formatter={(value) => (
              <span style={{ color: '#f5f5f7', fontSize: 12 }}>{predictorLabel(value)}</span>
            )}
          />
          {predictors.map((p) => (
            <Line
              key={p}
              type="monotone"
              dataKey={p}
              stroke={predictorColor(p)}
              strokeWidth={2}
              dot={false}
              activeDot={{ r: 4, strokeWidth: 0 }}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>

      <div
        style={{
          marginTop: 12,
          fontSize: 11,
          color: '#6e6e73',
          textAlign: 'center',
        }}
      >
        Source: phase2_anchor_results.csv · Each line shows a predictor&apos;s standardised coefficient
        across 40 rolling anchor years · Coefficients near zero indicate low predictive stability
      </div>
    </div>
  );
}
