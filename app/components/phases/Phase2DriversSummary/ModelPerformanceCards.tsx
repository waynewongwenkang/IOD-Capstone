/**
 * @file ModelPerformanceCards.tsx
 * @description Three model performance cards — one per outcome model:
 *   Survival (Logistic Regression) · Empire (Ridge) · Diamond (Ridge)
 *
 * Each card shows the primary metric score prominently with a plain-English
 * description, conveying statistical validity to non-technical readers.
 *
 * Server Component — receives pre-fetched performance data from the parent.
 *
 * @module components/phases/Phase2DriversSummary
 */

import React from 'react';
import type { Phase2ModelPerformance } from '@/types';

interface Props {
  performance: Phase2ModelPerformance[];
}

// Outcome taxonomy matches the Trilemma framing: Survival / Empire / Diamond
const MODEL_META: Record<
  string,
  { label: string; color: string; icon: string; outcome: string }
> = {
  survival: {
    label: 'Survival',
    color: '#30d158',
    icon: '▲',
    outcome: 'Sustained Growth',
  },
  empire: {
    label: 'Empire',
    color: '#2997ff',
    icon: '◉',
    outcome: 'Total Impact',
  },
  diamond: {
    label: 'Diamond',
    color: '#ffd60a',
    icon: '◆',
    outcome: 'Future Quality',
  },
};

function resolveModelKey(modelName: string): string {
  const n = modelName.toLowerCase();
  if (n.includes('survival') || n.includes('logistic')) return 'survival';
  if (n.includes('empire') || n.includes('impact')) return 'empire';
  if (n.includes('diamond') || n.includes('quality')) return 'diamond';
  return 'survival';
}

function formatMetricScore(value: number, metric: string): string {
  const m = metric.toLowerCase();
  if (m.includes('auc') || m === 'r2' || m.includes('r²')) {
    return value.toFixed(4);
  }
  return value < 1.1 ? (value * 100).toFixed(1) + '%' : value.toFixed(4);
}

function MetricBadge({ value, metric }: { value: number; metric: string }) {
  const display = formatMetricScore(value, metric);
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: 2,
        padding: '16px 0',
      }}
    >
      <span
        style={{
          fontSize: 36,
          fontWeight: 700,
          color: '#f5f5f7',
          letterSpacing: '-0.04em',
          lineHeight: 1,
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {display}
      </span>
      <span
        style={{
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
          color: '#a1a1a6',
          marginTop: 4,
        }}
      >
        {metric}
      </span>
    </div>
  );
}

function PerformanceCard({
  modelName,
  rows,
}: {
  modelName: string;
  rows: Phase2ModelPerformance[];
}) {
  const key = resolveModelKey(modelName);
  const meta = MODEL_META[key] ?? MODEL_META['survival'];
  // Take the first row as the primary metric; secondary rows stacked below
  const [primary, ...secondary] = rows;

  return (
    <div
      style={{
        background: '#1d1d1f',
        border: `1px solid #3a3a3c`,
        borderRadius: 18,
        padding: '28px 24px',
        display: 'flex',
        flexDirection: 'column',
        gap: 0,
        position: 'relative',
        overflow: 'hidden',
      }}
    >
      {/* Subtle accent glow */}
      <div
        aria-hidden="true"
        style={{
          position: 'absolute',
          inset: 0,
          background: `radial-gradient(ellipse 70% 50% at 50% 100%, ${meta.color}14 0%, transparent 70%)`,
          pointerEvents: 'none',
        }}
      />

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4, position: 'relative', zIndex: 1 }}>
        <span style={{ fontSize: 16, color: meta.color }}>{meta.icon}</span>
        <span
          style={{
            fontSize: 11,
            fontWeight: 700,
            letterSpacing: '0.12em',
            textTransform: 'uppercase',
            color: meta.color,
          }}
        >
          {meta.label}
        </span>
        <span style={{ fontSize: 11, color: '#a1a1a6', marginLeft: 4 }}>· {meta.outcome}</span>
      </div>

      {/* Primary metric */}
      {primary && (
        <div style={{ position: 'relative', zIndex: 1 }}>
          <MetricBadge value={primary.value} metric={primary.metric} />
          {primary.description && (
            <p style={{ fontSize: 13, color: '#a1a1a6', lineHeight: 1.5, textAlign: 'center' }}>
              {primary.description}
            </p>
          )}
        </div>
      )}

      {/* Secondary metrics */}
      {secondary.length > 0 && (
        <div
          style={{
            marginTop: 16,
            borderTop: '1px solid #2c2c2e',
            paddingTop: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
            position: 'relative',
            zIndex: 1,
          }}
        >
          {secondary.map((r) => (
            <div
              key={r.metric}
              style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}
            >
              <span style={{ fontSize: 12, color: '#a1a1a6' }}>{r.metric}</span>
              <span
                style={{
                  fontSize: 13,
                  fontWeight: 600,
                  color: '#f5f5f7',
                  fontVariantNumeric: 'tabular-nums',
                }}
              >
                {formatMetricScore(r.value, r.metric)}
              </span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

export default function ModelPerformanceCards({ performance }: Props) {
  if (!performance.length) {
    return (
      <div
        style={{
          color: '#a1a1a6',
          fontSize: 13,
          textAlign: 'center',
          padding: '32px 0',
        }}
      >
        Model performance data not yet available.
      </div>
    );
  }

  // Group rows by model name
  const grouped = new Map<string, Phase2ModelPerformance[]>();
  for (const row of performance) {
    const k = resolveModelKey(row.model);
    if (!grouped.has(k)) grouped.set(k, []);
    grouped.get(k)!.push(row);
  }

  // Enforce display order: Survival → Empire → Diamond
  const orderedKeys = ['survival', 'empire', 'diamond'].filter((k) => grouped.has(k));
  // Add any unknown model keys too
  for (const k of grouped.keys()) {
    if (!orderedKeys.includes(k)) orderedKeys.push(k);
  }

  return (
    <div
      style={{
        display: 'grid',
        gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))',
        gap: 16,
      }}
    >
      {orderedKeys.map((k) => (
        <PerformanceCard
          key={k}
          modelName={k}
          rows={grouped.get(k)!}
        />
      ))}
    </div>
  );
}
