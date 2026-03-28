"use client";
import React, { useState } from 'react';

interface Props {
  featureKey: string;
  featureTitle: string;
}

const POPUP_CONTENT: Record<string, { title: string; code: string; meaning: string; formula: string; interpretation: string; example?: string }> = {
  early_scale: {
    title: 'Early cluster size',
    code: 'early_scale',
    meaning: 'Total patent volume in Relative Years 0–2.',
    formula: 'early_scale = log(1 + total patents in Years 0–2)',
    interpretation: 'Higher values mean the cluster built a larger early patent base.',
    example: 'Year 0 patents = 2\nYear 1 patents = 3\nYear 2 patents = 5\nTotal patents = 10\nearly_scale = log(1 + 10) = log(11)'
  },
  early_growth_slope: {
    title: 'Early growth rate',
    code: 'early_growth_slope',
    meaning: 'Whether yearly patent counts rise, fall, or stay flat across Relative Years 0–2.',
    formula: 'Slope of yearly patent counts over t = 0, 1, 2',
    interpretation: 'Higher values mean patenting activity is increasing over time.',
    example: 'Year 0 = 2 patents\nYear 1 = 4 patents\nYear 2 = 6 patents\nThis shows a steady upward pattern, so the growth rate is positive.'
  },
  early_acceleration: {
    title: 'Growth acceleration',
    code: 'early_acceleration',
    meaning: 'Whether the cluster’s year-to-year growth is strengthening or weakening within Relative Years 0–2.',
    formula:
      'growth_1 = count_1 - count_0\ngrowth_2 = count_2 - count_1\nearly_acceleration = growth_2 - growth_1',
    interpretation: 'Positive values suggest momentum is building; negative values suggest growth is losing force.',
    example: 'Year 0 = 2\nYear 1 = 4\nYear 2 = 8\ngrowth_1 = 4 - 2 = 2\ngrowth_2 = 8 - 4 = 4\nearly_acceleration = 4 - 2 = 2\nThis is positive, so growth is strengthening.'
  },
  early_volatility: {
    title: 'Growth volatility',
    code: 'early_volatility',
    meaning: 'How stable or uneven yearly patent counts are across Relative Years 0–2.',
    formula: 'Standard deviation of count_0, count_1, count_2',
    interpretation: 'Higher values mean early activity is more uneven.',
    example: 'Cluster A: 4, 5, 6 -> low volatility\nCluster B: 1, 8, 2 -> high volatility\nCluster B is much more uneven, so it has higher volatility.'
  },
  early_quality_z: {
    title: 'Early patent quality (z-score)',
    code: 'early_quality_z',
    meaning: 'Whether early patents are cited above or below their expected cohort baseline.',
    formula: 'Average citation z-score for patents in Relative Years 0–2',
    interpretation: 'Higher values mean stronger early citation performance relative to peers.',
    example: 'Patent 1 = 0.8\nPatent 2 = 1.2\nPatent 3 = -0.1\nearly_quality_z = (0.8 + 1.2 - 0.1) / 3 = 0.63\nThis is above zero, so early patent quality is above baseline.'
  },
};

export default function FeatureFormulaPopup({ featureKey, featureTitle }: Props) {
  const [open, setOpen] = useState(false);
  const [hoverClose, setHoverClose] = useState(false);
  const data = POPUP_CONTENT[featureKey] ?? {
    title: featureTitle,
    code: featureKey,
    meaning: '',
    formula: '',
    interpretation: '',
  };

  return (
    <>
      {/* trigger: subtle link positioned for card (relies on parent position:relative) */}
      <button
        onClick={() => setOpen(true)}
        aria-label={`View formula for ${data.title}`}
        style={{
          position: 'absolute',
          top: 10,
          right: 10,
          background: 'transparent',
          border: 'none',
          color: 'rgba(255,255,255,0.85)',
          fontSize: 12,
          padding: 6,
          cursor: 'pointer',
          borderRadius: 6,
          boxShadow: 'none',
        }}
      >
        <span style={{ display: 'inline-flex', alignItems: 'center', gap: 6 }}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" aria-hidden>
            <circle cx="12" cy="12" r="10" stroke="rgba(255,255,255,0.12)" strokeWidth="1.5" />
            <path d="M11 10h1v4h1" stroke="rgba(255,255,255,0.9)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="12" cy="7" r="1" fill="rgba(255,255,255,0.9)" />
          </svg>
        </span>
      </button>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 1400,
          }}
          onClick={() => setOpen(false)}
        >
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.38)' }} />

          <div
              onClick={(e) => e.stopPropagation()}
            style={{
              width: 'min(720px, calc(100% - 48px))',
              background: '#1f1f20',
              border: '1px solid rgba(255,255,255,0.09)',
              padding: 20,
              borderRadius: 12,
              color: '#eef0f1',
              boxShadow: '0 20px 60px rgba(0,0,0,0.72)',
              maxHeight: '80vh',
              overflow: 'auto',
            }}
          >
            <div style={{ display: 'flex', alignItems: 'start', justifyContent: 'space-between', gap: 12 }}>
              <div>
                <h3 style={{ margin: 0, fontSize: 18, fontWeight: 700, color: '#ffffff' }}>{data.title}</h3>
                <div style={{ fontFamily: "'SF Mono', 'JetBrains Mono', monospace", color: '#c0c6c8', marginTop: 6 }}>{data.code}</div>
              </div>

              <button
                onClick={() => setOpen(false)}
                onMouseEnter={() => setHoverClose(true)}
                onMouseLeave={() => setHoverClose(false)}
                aria-label="Close"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: hoverClose ? '#ffffff' : '#cfcfd1',
                  fontSize: 14,
                  cursor: 'pointer',
                  padding: '6px 8px',
                  borderRadius: 6,
                  transition: 'color 150ms ease, background 150ms ease',
                }}
              >
                Close
              </button>
            </div>

            <div style={{ marginTop: 14, color: '#d1d1d6', fontSize: 13 }}>
              <div style={{ marginBottom: 10 }}>
                <div style={{ fontWeight: 700, color: '#b0b7ba', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em' }}>What it means</div>
                <div style={{ marginTop: 6, color: '#e1e2e3' }}>{data.meaning}</div>
              </div>

              <div style={{ marginBottom: 10 }}>
                <div style={{ fontWeight: 700, color: '#b0b7ba', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em' }}>How it is calculated</div>
                <pre style={{ marginTop: 6, background: '#0b0b0c', padding: 10, borderRadius: 8, fontFamily: "'SF Mono', 'JetBrains Mono', monospace", fontSize: 13, color: '#f3f4f5', whiteSpace: 'pre-wrap' }}>{data.formula}</pre>
              </div>

              {data.example && (
                <div style={{ marginBottom: 10 }}>
                  <div style={{ fontWeight: 700, color: '#b0b7ba', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Simple example</div>
                  <pre style={{ marginTop: 6, background: '#0b0b0c', padding: 10, borderRadius: 8, fontFamily: "'SF Mono', 'JetBrains Mono', monospace", fontSize: 13, color: '#f3f4f5', whiteSpace: 'pre-wrap' }}>{data.example}</pre>
                </div>
              )}

              <div>
                <div style={{ fontWeight: 700, color: '#b0b7ba', fontSize: 11, textTransform: 'uppercase', letterSpacing: '0.08em' }}>How to interpret it</div>
                <div style={{ marginTop: 6, color: '#e1e2e3' }}>{data.interpretation}</div>
              </div>
            </div>

          </div>
        </div>
      )}
    </>
  );
}
