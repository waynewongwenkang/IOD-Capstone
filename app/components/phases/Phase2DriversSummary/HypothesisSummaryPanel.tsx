/**
 * @file HypothesisSummaryPanel.tsx
 * @description "Rules of the Game" panel — Phase 2 hypothesis summary.
 *
 * Reads from phase2_hypothesis_summary.csv (contract filename), which maps each
 * early-stage predictor to a hypothesis, target outcome, coefficient, and
 * stability classification tier.
 *
 * Renders two views:
 *   - Classification badge grid: groups predictors by stability tier
 *     (Universal / Conditional / Weak-Noise)
 *   - Detailed row table with coefficient sign and classification pill
 *
 * Server Component — receives pre-fetched hypothesisSummary rows.
 *
 * @module components/phases/Phase2DriversSummary
 *
 * @inputs  Phase2HypothesisSummaryRow[]  (from phase2_hypothesis_summary.csv)
 *
 * Leakage note: all fields are post-hoc interpretive outputs from Phase 2.
 * They are NOT fed back into Phase 1 or Phase 3 feature engineering.
 */

import React from 'react';
import type { Phase2HypothesisSummaryRow } from '@/types';

interface Props {
  rows: Phase2HypothesisSummaryRow[];
}

// ── Design tokens ─────────────────────────────────────────────────────────────

const BORDER   = '#3a3a3c';
const CARD_BG  = '#2c2c2e';
const TEXT_PRI = '#f5f5f7';
const TEXT_SEC = '#a1a1a6';

// ── Stability tier config ─────────────────────────────────────────────────────

type Tier = 'universal' | 'conditional' | 'weak';

function resolveTier(classification: string): Tier {
  const c = classification.toLowerCase();
  if (c.includes('universal')) return 'universal';
  if (c.includes('conditional') || c.includes('moderate')) return 'conditional';
  return 'weak';
}

const TIER_CONFIG: Record<Tier, { label: string; color: string; bg: string; border: string }> = {
  universal: {
    label: 'Universal',
    color: '#30d158',
    bg:    'rgba(48,209,88,0.12)',
    border:'rgba(48,209,88,0.30)',
  },
  conditional: {
    label: 'Moderate / Conditional',
    color: '#ffd60a',
    bg:    'rgba(255,214,10,0.12)',
    border:'rgba(255,214,10,0.30)',
  },
  weak: {
    label: 'Weak / Era-Dependent',
    color: '#a1a1a6',
    bg:    'rgba(110,110,115,0.10)',
    border:'rgba(110,110,115,0.25)',
  },
};

// ── Feature labels ────────────────────────────────────────────────────────────

const FEATURE_LABELS: Record<string, string> = {
  early_scale:           'Early Scale',
  early_growth_slope:    'Growth Momentum',
  early_acceleration:    'Acceleration',
  early_volatility:      'Volatility',
  early_quality_z:       'Early Quality',
  early_quality_percentile: 'Quality Percentile',
};

function featureLabel(f: string) {
  return FEATURE_LABELS[f] ?? f;
}

// ── Target labels ─────────────────────────────────────────────────────────────

const TARGET_LABELS: Record<string, string> = {
  sustained_growth: 'Survival',
  Y_total_impact:   'Total Impact',
  Y_avg_quality:    'Future Quality',
};

function targetLabel(t: string) {
  return TARGET_LABELS[t] ?? t;
}

// ── Sub-components ────────────────────────────────────────────────────────────

function ClassificationPill({ classification }: { classification: string }) {
  const tier = resolveTier(classification);
  const cfg = TIER_CONFIG[tier];
  return (
    <span
      style={{
        display: 'inline-block',
        background: cfg.bg,
        color: cfg.color,
        border: `1px solid ${cfg.border}`,
        borderRadius: 980,
        padding: '2px 10px',
        fontSize: 11,
        fontWeight: 600,
        letterSpacing: '0.04em',
        whiteSpace: 'nowrap',
      }}
    >
      {cfg.label}
    </span>
  );
}

function CoefficientCell({ value, sign }: { value: number; sign: string }) {
  const isPositive = sign === 'positive' || value >= 0;
  return (
    <span
      style={{
        fontFamily: '"SF Mono","JetBrains Mono",monospace',
        fontSize: 12,
        color: isPositive ? '#30d158' : '#ff453a',
        fontVariantNumeric: 'tabular-nums',
      }}
    >
      {isPositive ? '+' : ''}{value.toFixed(4)}
    </span>
  );
}

// ── Tier summary header ───────────────────────────────────────────────────────

function TierSummaryRow({ rows }: { rows: Phase2HypothesisSummaryRow[] }) {
  const breakdown = Object.entries(TIER_CONFIG).map(([tier, cfg]) => {
    const count = rows.filter((r) => resolveTier(r.classification) === tier).length;
    return { tier: tier as Tier, cfg, count };
  });

  return (
    <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', marginBottom: 24 }}>
      {breakdown.map(({ tier, cfg, count }) => (
        <div
          key={tier}
          style={{
            flex: '1 1 140px',
            background: CARD_BG,
            border: `1px solid ${BORDER}`,
            borderRadius: 12,
            padding: '16px 20px',
          }}
        >
          <div
            style={{
              fontSize: 24,
              fontWeight: 700,
              color: cfg.color,
              letterSpacing: '-0.03em',
              lineHeight: 1,
              marginBottom: 4,
            }}
          >
            {count}
          </div>
          <div style={{ fontSize: 12, color: TEXT_SEC }}>{cfg.label}</div>
        </div>
      ))}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

const TH: React.CSSProperties = {
  padding: '10px 16px',
  textAlign: 'left',
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
  color: TEXT_SEC,
  borderBottom: `1px solid ${BORDER}`,
  whiteSpace: 'nowrap',
};

const TD: React.CSSProperties = {
  padding: '11px 16px',
  fontSize: 13,
  color: TEXT_PRI,
  borderBottom: `1px solid ${CARD_BG}`,
  verticalAlign: 'middle',
};

export default function HypothesisSummaryPanel({ rows }: Props) {
  if (!rows.length) {
    return (
      <div style={{ color: TEXT_SEC, fontSize: 13, textAlign: 'center', padding: '32px 0' }}>
        Hypothesis summary not yet available.
      </div>
    );
  }

  return (
    <div>
      {/* ── Tier breakdown summary ── */}
      <TierSummaryRow rows={rows} />

      {/* ── Detailed table ── */}
      <div style={{ overflowX: 'auto', borderRadius: 12, border: `1px solid ${BORDER}` }}>
        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
          <thead>
            <tr style={{ background: '#1d1d1f' }}>
              <th style={TH}>Predictor</th>
              <th style={TH}>Hypothesis</th>
              <th style={TH}>Target</th>
              <th style={{ ...TH, textAlign: 'right' }}>Coefficient</th>
              <th style={{ ...TH, textAlign: 'right' }}>SNR</th>
              <th style={{ ...TH, textAlign: 'center' }}>Stability</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row, i) => (
              <tr
                key={`${row.predictor}-${row.target}-${i}`}
                style={{ background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.02)' }}
              >
                <td style={TD}>
                  <span style={{ fontWeight: 500 }}>{featureLabel(row.predictor)}</span>
                  <br />
                  <span
                    style={{
                      fontSize: 11,
                      color: TEXT_SEC,
                      fontFamily: '"SF Mono","JetBrains Mono",monospace',
                    }}
                  >
                    {row.predictor}
                  </span>
                </td>
                <td style={{ ...TD, color: TEXT_SEC, fontSize: 12 }}>
                  {row.hypothesis ?? '—'}
                </td>
                <td style={{ ...TD, color: TEXT_SEC, fontSize: 12 }}>
                  {targetLabel(row.target)}
                </td>
                <td style={{ ...TD, textAlign: 'right' }}>
                  <CoefficientCell value={row.coefficient} sign={row.sign} />
                </td>
                <td
                  style={{
                    ...TD,
                    textAlign: 'right',
                    fontFamily: '"SF Mono","JetBrains Mono",monospace',
                    fontSize: 12,
                    color: TEXT_SEC,
                    fontVariantNumeric: 'tabular-nums',
                  }}
                >
                  {typeof row.snr === 'number' ? row.snr.toFixed(4) : '—'}
                </td>
                <td style={{ ...TD, textAlign: 'center' }}>
                  <ClassificationPill classification={row.classification} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div
          style={{
            padding: '10px 16px',
            fontSize: 11,
            color: TEXT_SEC,
            borderTop: `1px solid ${CARD_BG}`,
            background: '#1d1d1f',
            borderRadius: '0 0 12px 12px',
          }}
        >
          Source: phase2_signal_summary.csv · SNR = mean / std across valid rolling anchors (|SNR| ≥ 2 Universal, 1–2 Moderate, &lt; 1 Weak / Era-Dependent)
        </div>
      </div>
    </div>
  );
}
