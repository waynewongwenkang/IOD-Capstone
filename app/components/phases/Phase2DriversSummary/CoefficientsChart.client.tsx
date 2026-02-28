'use client';

/**
 * @file CoefficientsChart.client.tsx
 * @description "The Trilemma" — grouped horizontal bar chart showing how each
 * early-stage feature influences each of the three model outcomes:
 *   Survival (Logistic Regression coefficient)
 *   Empire   (Ridge Regression coefficient)
 *   Diamond  (Ridge Regression coefficient)
 *
 * A positive coefficient means the feature pushes the outcome higher;
 * negative means it suppresses it.  The chart gives a visual snapshot of
 * trade-offs across outcomes for the same feature.
 *
 * @module components/phases/Phase2DriversSummary
 */

import React from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Cell,
} from 'recharts';
import type { Phase2ModelCoefficient } from '@/types';

interface Props {
  coefficients: Phase2ModelCoefficient[];
}

const SURVIVAL_COLOR = '#30d158'; // Apple green — positive growth signal
const EMPIRE_COLOR = '#2997ff';   // Apple blue  — scale / impact
const DIAMOND_COLOR = '#ffd60a';  // Apple yellow — quality

/** Human-readable feature labels */
const FEATURE_LABELS: Record<string, string> = {
  early_scale: 'Early Scale',
  early_growth_slope: 'Growth Momentum',
  early_acceleration: 'Acceleration',
  early_volatility: 'Volatility',
  early_quality_z: 'Early Quality',
};

function label(f: string) {
  return FEATURE_LABELS[f] ?? f;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function CustomTooltip({ active, payload, label: lbl }: any) {
  if (!active || !payload?.length) return null;
  return (
    <div
      style={{
        background: '#1d1d1f',
        border: '1px solid #3a3a3c',
        borderRadius: 10,
        padding: '10px 14px',
        fontSize: 12,
        color: '#f5f5f7',
        minWidth: 180,
      }}
    >
      <div style={{ color: '#a1a1a6', marginBottom: 6, fontWeight: 500 }}>{lbl}</div>
      {/* eslint-disable-next-line @typescript-eslint/no-explicit-any */}
      {payload.map((p: any) => (
        <div key={p.name} style={{ display: 'flex', justifyContent: 'space-between', gap: 16, marginBottom: 2 }}>
          <span style={{ color: p.color }}>{p.name}</span>
          <span style={{ fontVariantNumeric: 'tabular-nums' }}>
            {Number(p.value).toFixed(3)}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function CoefficientsChart({ coefficients }: Props) {
  if (!coefficients.length) {
    return (
      <div style={{ color: '#6e6e73', fontSize: 13, textAlign: 'center', padding: '40px 0' }}>
        Model coefficients not yet available.
      </div>
    );
  }

  const data = coefficients.map((c) => ({
    feature: label(c.feature),
    Survival: c.survival,
    Empire: c.empire,
    Diamond: c.diamond,
  }));

  return (
    <div style={{ width: '100%' }}>
      <ResponsiveContainer width="100%" height={320}>
        <BarChart
          data={data}
          layout="vertical"
          margin={{ top: 8, right: 32, left: 16, bottom: 8 }}
        >
          <CartesianGrid stroke="#262626" strokeDasharray="3 3" horizontal={false} />
          <XAxis
            type="number"
            tick={{ fill: '#a1a1a6', fontSize: 11 }}
            tickFormatter={(v) => v.toFixed(1)}
          />
          <YAxis
            type="category"
            dataKey="feature"
            tick={{ fill: '#f5f5f7', fontSize: 12 }}
            width={120}
          />
          <ReferenceLine x={0} stroke="#3a3a3c" strokeWidth={1.5} />
          <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(255,255,255,0.04)' }} />
          <Legend
            wrapperStyle={{ fontSize: 12, color: '#a1a1a6', paddingTop: 12 }}
            iconType="circle"
            iconSize={8}
          />
          <Bar dataKey="Survival" fill={SURVIVAL_COLOR} radius={[0, 4, 4, 0]} maxBarSize={18}>
            {data.map((d) => (
              <Cell
                key={d.feature}
                fill={d.Survival >= 0 ? SURVIVAL_COLOR : `${SURVIVAL_COLOR}88`}
              />
            ))}
          </Bar>
          <Bar dataKey="Empire" fill={EMPIRE_COLOR} radius={[0, 4, 4, 0]} maxBarSize={18}>
            {data.map((d) => (
              <Cell
                key={d.feature}
                fill={d.Empire >= 0 ? EMPIRE_COLOR : `${EMPIRE_COLOR}88`}
              />
            ))}
          </Bar>
          <Bar dataKey="Diamond" fill={DIAMOND_COLOR} radius={[0, 4, 4, 0]} maxBarSize={18}>
            {data.map((d) => (
              <Cell
                key={d.feature}
                fill={d.Diamond >= 0 ? DIAMOND_COLOR : `${DIAMOND_COLOR}88`}
              />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
      <p style={{ fontSize: 11, color: '#6e6e73', textAlign: 'center', marginTop: 8 }}>
        Standardised coefficients · positive = increases outcome · negative = suppresses outcome
      </p>
    </div>
  );
}
