/**
 * @file SupportingInsightsBlock.tsx
 * @description Phase 2 L2 supporting insights — tabbed compact tables for
 *   relative importance, anchor stability, and broader non-focal signal patterns.
 * @module UI/Phase2
 * @created 2026-03-24
 * @modified 2026-03-24
 *
 * @inputs
 * - SupportingInsightsData from getSupportingInsightsData()
 *   - coefficients: phase2_coefficients.csv (standardised betas, 3 outcomes)
 *   - anchorRanks:  phase2_anchor_results.csv (feature rank per outcome, pivoted)
 *   - broadSignals: phase2_signal_summary.csv (Exploratory rows, |coef| ≥ 0.05)
 *
 * @assumptions
 * - No p-values or significance labels are shown in L2
 * - Focal (predictor, outcome) pairs are highlighted, not re-stated as conclusions
 */

'use client';

import React, { useState } from 'react';
import type { CSSProperties } from 'react';
import type {
  SupportingInsightsData,
  SupportingCoefficient,
  AnchorRankRow,
  BroadSignalRow,
} from '@/lib/phase2-findings-service';

// ── Constants ─────────────────────────────────────────────────────────────────

const MONO: CSSProperties = { fontFamily: "'SF Mono', 'JetBrains Mono', monospace" };

const FEATURE_LABELS: Record<string, string> = {
  early_scale: 'Early scale',
  early_growth_slope: 'Growth slope',
  early_acceleration: 'Acceleration',
  early_volatility: 'Volatility',
  early_quality_z: 'Early quality',
};

const TARGET_LABELS: Record<string, string> = {
  sustained_growth: 'Survival',
  Y_total_impact: 'Impact',
  Y_avg_quality: 'Quality',
  survival: 'Survival',
  impact: 'Impact',
  quality: 'Quality',
};

/**
 * Focal (predictor → focal outcome) mapping.
 * Used to highlight the primary cell in each column per hypothesis.
 */
const FOCAL_OUTCOME: Record<string, string> = {
  early_growth_slope: 'survival',
  early_scale: 'impact',
  early_quality_z: 'quality',
};

type TabKey = 'importance' | 'stability' | 'signals';

const TABS: Array<{ key: TabKey; label: string }> = [
  { key: 'importance', label: 'Relative importance' },
  { key: 'stability', label: 'Stability' },
  { key: 'signals', label: 'Broader signals' },
];

// ── Style constants ───────────────────────────────────────────────────────────

const TH: CSSProperties = {
  textAlign: 'left',
  padding: '8px 14px',
  fontSize: 10,
  fontWeight: 700,
  color: '#48484a',
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
  borderBottom: '1px solid #1c1c1e',
};

const TD: CSSProperties = {
  padding: '13px 14px',
  fontSize: 13,
  color: '#6e6e73',
  borderBottom: '1px solid #0d0d0f',
};

// ── Formatting helpers ────────────────────────────────────────────────────────

function fmtStd(v: number | null): string {
  if (v === null) return '—';
  return (v >= 0 ? '+' : '') + v.toFixed(3);
}

function patternLabel(coeff: number | null): string {
  if (coeff === null) return '—';
  const abs = Math.abs(coeff);
  const dir = coeff > 0 ? 'positive' : 'negative';
  if (abs >= 0.5) return `Strong ${dir}`;
  if (abs >= 0.2) return `Moderate ${dir}`;
  return `Weak ${dir}`;
}

// ── Tab content components ────────────────────────────────────────────────────

function ImportanceTable({ rows }: { rows: SupportingCoefficient[] }) {
  return (
    <>
      <p style={{ fontSize: 13, color: '#6e6e73', marginBottom: 22, lineHeight: 1.6 }}>
        Standardised coefficients from the three baseline models, rescaled to unit variance for cross-feature comparison.
        Highlighted cells are the focal predictor–outcome pairs for each hypothesis.
      </p>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th style={{ ...TH, width: '28%' }}>Feature</th>
            <th style={TH}>Survival (Logit)</th>
            <th style={TH}>Impact (OLS)</th>
            <th style={TH}>Quality (OLS)</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => {
            const focalOutcome = FOCAL_OUTCOME[row.feature];
            return (
              <tr key={row.feature}>
                <td style={{ ...TD, color: '#c8c8d0', fontWeight: 500 }}>
                  {FEATURE_LABELS[row.feature] ?? row.feature}
                </td>
                <td
                  style={{
                    ...TD,
                    ...MONO,
                    color:
                      focalOutcome === 'survival'
                        ? '#22c55e'
                        : row.survivalStd !== null && row.survivalStd > 0
                          ? '#8c8c8f'
                          : '#48484a',
                  }}
                >
                  {fmtStd(row.survivalStd)}
                </td>
                <td
                  style={{
                    ...TD,
                    ...MONO,
                    color:
                      focalOutcome === 'impact'
                        ? '#f59e0b'
                        : row.impactStd !== null && row.impactStd > 0
                          ? '#8c8c8f'
                          : '#48484a',
                  }}
                >
                  {fmtStd(row.impactStd)}
                </td>
                <td
                  style={{
                    ...TD,
                    ...MONO,
                    color:
                      focalOutcome === 'quality'
                        ? '#38bdf8'
                        : row.qualityStd !== null && row.qualityStd > 0
                          ? '#8c8c8f'
                          : '#48484a',
                  }}
                >
                  {fmtStd(row.qualityStd)}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </>
  );
}

function StabilityTable({ rows }: { rows: AnchorRankRow[] }) {
  function rankCell(
    rank: number | null,
    sign: string | null,
    isFocal: boolean,
  ) {
    return (
      <td
        style={{
          ...TD,
          ...MONO,
          color: isFocal ? '#a1a1a6' : '#48484a',
        }}
      >
        {rank !== null ? `#${rank} ${sign === 'positive' ? '+' : '−'}` : '—'}
      </td>
    );
  }

  return (
    <>
      <p style={{ fontSize: 13, color: '#6e6e73', marginBottom: 22, lineHeight: 1.6 }}>
        Rank of each feature by absolute coefficient magnitude within each model. Rank 1 = largest coefficient.
        Direction shown as +/−. Focal ranks are highlighted.
      </p>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th style={{ ...TH, width: '28%' }}>Feature</th>
            <th style={TH}>Survival rank</th>
            <th style={TH}>Impact rank</th>
            <th style={TH}>Quality rank</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.predictor}>
              <td style={{ ...TD, color: '#c8c8d0', fontWeight: 500 }}>
                {FEATURE_LABELS[row.predictor] ?? row.predictor}
              </td>
              {rankCell(row.survivalRank, row.survivalSign, FOCAL_OUTCOME[row.predictor] === 'survival')}
              {rankCell(row.impactRank, row.impactSign, FOCAL_OUTCOME[row.predictor] === 'impact')}
              {rankCell(row.qualityRank, row.qualitySign, FOCAL_OUTCOME[row.predictor] === 'quality')}
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

function SignalsTable({ rows }: { rows: BroadSignalRow[] }) {
  if (rows.length === 0) {
    return (
      <p style={{ fontSize: 13, color: '#6e6e73', paddingTop: 12 }}>
        No notable non-focal associations found above threshold.
      </p>
    );
  }
  return (
    <>
      <p style={{ fontSize: 13, color: '#6e6e73', marginBottom: 22, lineHeight: 1.6 }}>
        Secondary associations not targeted by the three hypotheses.
        Focal predictor–outcome pairs are excluded. Threshold: |coefficient|&nbsp;≥&nbsp;0.05.
      </p>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr>
            <th style={{ ...TH, width: '22%' }}>Predictor</th>
            <th style={{ ...TH, width: '18%' }}>Outcome</th>
            <th style={{ ...TH, ...MONO, width: '20%' }}>Coefficient</th>
            <th style={TH}>Pattern observed</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              <td style={{ ...TD, color: '#c8c8d0', fontWeight: 500 }}>
                {FEATURE_LABELS[row.predictor] ?? row.predictor}
              </td>
              <td style={TD}>{TARGET_LABELS[row.target] ?? row.target}</td>
              <td style={{ ...TD, ...MONO }}>
                {row.coefficient !== null
                  ? (row.coefficient >= 0 ? '+' : '') + row.coefficient.toFixed(3)
                  : '—'}
              </td>
              <td style={{ ...TD, color: '#6e6e73' }}>{patternLabel(row.coefficient)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

interface SupportingInsightsBlockProps {
  data: SupportingInsightsData;
}

export default function SupportingInsightsBlock({ data }: SupportingInsightsBlockProps) {
  const [activeTab, setActiveTab] = useState<TabKey>('importance');

  return (
    <section
      id="phase2-supporting"
      style={{
        background: '#000000',
        borderTop: '1px solid #1c1c1e',
        padding: '56px 24px 72px',
      }}
    >
      <div style={{ maxWidth: 1200, margin: '0 auto' }}>

        {/* Section header */}
        <div style={{ marginBottom: 38 }}>
          <p
            style={{
              fontSize: 11,
              letterSpacing: '0.28em',
              textTransform: 'uppercase',
              color: '#48484a',
              margin: '0 0 12px',
            }}
          >
            Supporting insights
          </p>
          <p style={{ fontSize: 14, color: '#6e6e73', margin: 0, lineHeight: 1.6 }}>
            Context checks for relative importance, stability, and broader signal patterns.
          </p>
        </div>

        {/* Tab selector */}
        <div
          style={{
            display: 'flex',
            borderBottom: '1px solid #1c1c1e',
            marginBottom: 32,
          }}
        >
          {TABS.map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              style={{
                background: 'none',
                border: 'none',
                borderBottom: activeTab === tab.key ? '1px solid #a1a1a6' : '1px solid transparent',
                padding: '0 0 12px',
                marginRight: 32,
                marginBottom: -1,
                fontSize: 13,
                fontWeight: activeTab === tab.key ? 500 : 400,
                color: activeTab === tab.key ? '#d2d2d7' : '#48484a',
                cursor: 'pointer',
                transition: 'color 0.15s ease, border-color 0.15s ease',
                whiteSpace: 'nowrap',
              }}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Tab content */}
        {activeTab === 'importance' && <ImportanceTable rows={data.coefficients} />}
        {activeTab === 'stability' && <StabilityTable rows={data.anchorRanks} />}
        {activeTab === 'signals' && <SignalsTable rows={data.broadSignals} />}

      </div>
    </section>
  );
}
