/**
 * @file Phase2DatasetSection.tsx
 * @description Phase 2 — Dataset & Modelling Structure section.
 * Explains the modelling unit (one row = one technology cluster), the temporal
 * separation between the observation window (Relative Years 0–2) and the
 * evaluation window (Relative Years 3–10), and the three construction steps.
 * This section is explanatory only — no hypothesis results are presented here.
 *
 * @module pages
 */

import React from 'react';

const ACCENTS = {
  amber: '#b5882f',
  amberBg: 'rgba(181,136,47,0.10)',
  blue: '#5a8fbf',
  blueBg: 'rgba(90,143,191,0.08)',
  teal: '#3fb498',
  tealBg: 'rgba(63,180,152,0.08)',
};

function IconDatabase({ size = 12 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden>
      <ellipse cx="12" cy="5" rx="8" ry="3" stroke="currentColor" strokeWidth="1" />
      <path d="M4 5v7c0 1.7 3.6 3 8 3s8-1.3 8-3V5" stroke="currentColor" strokeWidth="1" />
    </svg>
  );
}

export default function Phase2DatasetSection(): JSX.Element {
  return (
    <section id="phase2-dataset" style={{ background: '#0b0b0d' }}>

      {/* ── Single coherent content wrapper ── */}
      <div style={{ maxWidth: 1200, width: '100%', margin: '0 auto', display: 'flex', flexDirection: 'column', gap: 0 }}>

        {/* ── Header ── */}
        <div style={{ textAlign: 'center', marginBottom: 48 }}>
          <div style={{ fontSize: 11, textTransform: 'uppercase' as const, letterSpacing: '0.22em', color: '#BFC7D5', marginBottom: 10, display: 'inline-flex', alignItems: 'center', gap: 8 }}>
            <span style={{ color: '#BFC7D5', display: 'inline-flex' }}><IconDatabase size={12} /></span>
            <span>PHASE 2 · DATASET</span>
          </div>
          <h2 style={{ margin: '0 0 16px', fontSize: 'clamp(1.6rem, 3.5vw, 2.6rem)', fontWeight: 700, color: '#F5F7FA', lineHeight: 1.05 }}>
            One row, one <span style={{ color: ACCENTS.amber }}>technology cluster</span>.
          </h2>
          <p style={{ margin: '0 auto 8px', color: '#C7CFDB', fontWeight: 300, lineHeight: 1.65, maxWidth: 560, fontSize: '0.9375rem' }}>
            Each cluster becomes one observation for modelling.
          </p>
          <p style={{ margin: '0 auto', color: '#BFC7D5', fontWeight: 300, lineHeight: 1.65, maxWidth: 580, fontSize: '0.875rem' }}>
            Early signals are measured first, and later outcomes are evaluated separately to avoid information leakage.
          </p>
        </div>

        {/* ── Temporal separation card ── */}
        <div style={{ marginBottom: 32 }}>
          <div style={{ display: 'flex', alignItems: 'stretch', maxWidth: 860, margin: '0 auto', borderRadius: 14, overflow: 'hidden', border: '1px solid #1c1c1e' }}>

            {/* Observation window */}
            <div style={{ flex: 1, background: 'rgba(181,136,47,0.05)', padding: '22px 26px', borderRight: '1px solid #1c1c1e' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <div style={{ width: 7, height: 7, borderRadius: '50%', background: ACCENTS.amber, flexShrink: 0 }} />
                <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase' as const, letterSpacing: '0.14em', color: ACCENTS.amber }}>EARLY SIGNALS (YEARS 0–2)</div>
              </div>
              <div style={{ fontSize: 'clamp(1.5rem, 2.8vw, 2.1rem)', fontWeight: 700, color: ACCENTS.amber, lineHeight: 1, marginBottom: 10 }}>
                Years 0–2
              </div>
              <div style={{ fontSize: 13, color: '#C7CFDB', lineHeight: 1.55 }}>
                We measure only the signals available at the start.
              </div>
            </div>

            {/* Arrow connector */}
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '0 20px', background: '#0d0d0f', flexShrink: 0 }}>
              <svg width="22" height="22" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path d="M5 12h14" stroke="#2c2c2e" strokeWidth="1.5" strokeLinecap="round" />
                <path d="M13 6l6 6-6 6" stroke="#2c2c2e" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
              </svg>
            </div>

            {/* Evaluation window */}
            <div style={{ flex: 1, background: 'rgba(90,143,191,0.05)', padding: '22px 26px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                <div style={{ width: 7, height: 7, borderRadius: '50%', background: ACCENTS.blue, flexShrink: 0 }} />
                <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase' as const, letterSpacing: '0.14em', color: ACCENTS.blue }}>FUTURE OUTCOMES (YEARS 3–10)</div>
              </div>
              <div style={{ fontSize: 'clamp(1.5rem, 2.8vw, 2.1rem)', fontWeight: 700, color: ACCENTS.blue, lineHeight: 1, marginBottom: 10 }}>
                Years 3–10
              </div>
              <div style={{ fontSize: 13, color: '#C7CFDB', lineHeight: 1.55 }}>
                We then evaluate how the same cluster performs in the following years.
              </div>
            </div>

          </div>

          {/* Under-card anchor note */}
          <div style={{ textAlign: 'center', marginTop: 14, fontSize: 13, color: '#BFC7D5', letterSpacing: '0.02em', fontWeight: 400 }}>
            Both windows are aligned to a common starting point (anchor) for each cluster.
          </div>
        </div>

        {/* ── Supporting cards ── */}
        <div style={{ maxWidth: 860, margin: '0 auto', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 12 }}>

          {/* Common starting point */}
          <div style={{ background: '#0e0e10', border: '1px solid #1a1a1c', borderRadius: 12, padding: '18px 20px' }}>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase' as const, letterSpacing: '0.18em', color: ACCENTS.amber, marginBottom: 8 }}>
              COMMON STARTING POINT (ANCHOR)
            </div>
            <p style={{ margin: 0, fontSize: 13, color: '#C7CFDB', lineHeight: 1.6 }}>
              Year 0 is the first active year for a cluster. All early signals and later outcomes are measured relative to this same anchor.
            </p>
          </div>

          {/* One row per cluster */}
          <div style={{ background: '#0e0e10', border: '1px solid #1a1a1c', borderRadius: 12, padding: '18px 20px' }}>
            <div style={{ fontSize: 11, fontWeight: 700, textTransform: 'uppercase' as const, letterSpacing: '0.18em', color: ACCENTS.teal, marginBottom: 8 }}>
              ONE ROW PER CLUSTER
            </div>
            <p style={{ margin: 0, fontSize: 13, color: '#C7CFDB', lineHeight: 1.6 }}>
              Each cluster appears once in the modelling table, with early signals linked to later outcomes.
            </p>
          </div>

        </div>

        {/* ── Footnote ── */}
        <div style={{ maxWidth: 860, margin: '12px auto 0', textAlign: 'center' }}>
          <p style={{ margin: 0, fontSize: 12, color: '#6e6e73', lineHeight: 1.5 }}>
            Only clusters observed through at least Relative Year 10 are included.
          </p>
        </div>

      </div>
    </section>
  );
}
