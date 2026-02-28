/**
 * @file HypothesisTestsTable.tsx
 * @description Statistical significance table for Phase 2 feature-level
 * hypothesis tests.
 *
 * Displays feature name, coefficient, p-value, significance stars, and the
 * evidence verdict ("Reject H0" / "Fail to Reject H0") in a clean tabular
 * layout consistent with the Apple-inspired design language.
 *
 * Server Component — receives pre-fetched hypothesis test data.
 *
 * @module components/phases/Phase2DriversSummary
 */

import React from 'react';
import type { Phase2HypothesisTest } from '@/types';

interface Props {
  hypothesisTests: Phase2HypothesisTest[];
}

/** Human-readable feature labels */
const FEATURE_LABELS: Record<string, string> = {
  early_scale: 'Early Scale',
  early_growth_slope: 'Growth Momentum',
  early_acceleration: 'Acceleration',
  early_volatility: 'Volatility',
  early_quality_z: 'Early Quality',
};

function featureLabel(f: string) {
  return FEATURE_LABELS[f] ?? f;
}

function SignificancePill({ sig }: { sig: string }) {
  let color = '#6e6e73';    // ns
  let bg = 'rgba(110,110,115,0.12)';
  if (sig.startsWith('***')) { color = '#30d158'; bg = 'rgba(48,209,88,0.12)'; }
  else if (sig.startsWith('**')) { color = '#ffd60a'; bg = 'rgba(255,214,10,0.12)'; }
  else if (sig.startsWith('*')) { color = '#2997ff'; bg = 'rgba(41,151,255,0.12)'; }

  return (
    <span
      style={{
        display: 'inline-block',
        background: bg,
        color,
        fontWeight: 700,
        fontSize: 12,
        letterSpacing: '0.05em',
        borderRadius: 6,
        padding: '2px 8px',
        fontFamily: '"SF Mono", "JetBrains Mono", monospace',
      }}
    >
      {sig || 'ns'}
    </span>
  );
}

function EvidenceBadge({ evidence }: { evidence: string }) {
  const isReject = evidence.toLowerCase().includes('reject h0') && !evidence.toLowerCase().includes('fail');
  return (
    <span
      style={{
        fontSize: 12,
        color: isReject ? '#30d158' : '#6e6e73',
        fontWeight: isReject ? 600 : 400,
      }}
    >
      {evidence || '—'}
    </span>
  );
}

const TH_STYLE: React.CSSProperties = {
  padding: '10px 16px',
  textAlign: 'left',
  fontSize: 11,
  fontWeight: 700,
  letterSpacing: '0.1em',
  textTransform: 'uppercase',
  color: '#6e6e73',
  borderBottom: '1px solid #3a3a3c',
  whiteSpace: 'nowrap',
};

const TD_STYLE: React.CSSProperties = {
  padding: '12px 16px',
  fontSize: 13,
  color: '#f5f5f7',
  borderBottom: '1px solid #2c2c2e',
  verticalAlign: 'middle',
};

export default function HypothesisTestsTable({ hypothesisTests }: Props) {
  if (!hypothesisTests.length) {
    return (
      <div
        style={{ color: '#6e6e73', fontSize: 13, textAlign: 'center', padding: '32px 0' }}
      >
        Hypothesis test data not yet available.
      </div>
    );
  }

  return (
    <div style={{ overflowX: 'auto', borderRadius: 12, border: '1px solid #3a3a3c' }}>
      <table style={{ width: '100%', borderCollapse: 'collapse' }}>
        <thead>
          <tr style={{ background: '#1d1d1f' }}>
            <th style={TH_STYLE}>Feature</th>
            <th style={{ ...TH_STYLE, textAlign: 'right' }}>Coefficient</th>
            <th style={{ ...TH_STYLE, textAlign: 'right' }}>P-Value</th>
            <th style={{ ...TH_STYLE, textAlign: 'center' }}>Significance</th>
            <th style={TH_STYLE}>Evidence</th>
          </tr>
        </thead>
        <tbody>
          {hypothesisTests.map((row, i) => (
            <tr
              key={row.feature}
              style={{
                background: i % 2 === 0 ? 'transparent' : 'rgba(255,255,255,0.02)',
              }}
            >
              <td style={TD_STYLE}>
                <span style={{ fontWeight: 500 }}>{featureLabel(row.feature)}</span>
                <br />
                <span
                  style={{
                    fontSize: 11,
                    color: '#6e6e73',
                    fontFamily: '"SF Mono", "JetBrains Mono", monospace',
                  }}
                >
                  {row.feature}
                </span>
              </td>
              <td
                style={{
                  ...TD_STYLE,
                  textAlign: 'right',
                  fontFamily: '"SF Mono", "JetBrains Mono", monospace',
                  color: row.coefficient >= 0 ? '#30d158' : '#ff453a',
                }}
              >
                {row.coefficient >= 0 ? '+' : ''}
                {row.coefficient.toFixed(4)}
              </td>
              <td
                style={{
                  ...TD_STYLE,
                  textAlign: 'right',
                  fontFamily: '"SF Mono", "JetBrains Mono", monospace',
                  color: row.pValue < 0.01 ? '#30d158' : row.pValue < 0.05 ? '#ffd60a' : '#a1a1a6',
                }}
              >
                {row.pValue < 0.001
                  ? '< 0.001'
                  : row.pValue.toFixed(4)}
              </td>
              <td style={{ ...TD_STYLE, textAlign: 'center' }}>
                <SignificancePill sig={row.significance} />
              </td>
              <td style={TD_STYLE}>
                <EvidenceBadge evidence={row.evidence} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div
        style={{
          padding: '10px 16px',
          fontSize: 11,
          color: '#6e6e73',
          borderTop: '1px solid #2c2c2e',
          background: '#1d1d1f',
          borderRadius: '0 0 12px 12px',
        }}
      >
        *** p &lt; 0.01 &nbsp;·&nbsp; ** p &lt; 0.05 &nbsp;·&nbsp; * p &lt; 0.1 &nbsp;·&nbsp; ns = not significant
      </div>
    </div>
  );
}
