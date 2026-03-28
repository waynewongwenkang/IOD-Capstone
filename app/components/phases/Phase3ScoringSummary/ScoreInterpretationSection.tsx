/**
 * @file ScoreInterpretationSection.tsx
 * @description Phase 3 subsection — Score Interpretation.
 *
 * Explains what tends to drive Growth Potential Score using the early-stage
 * relationships established in Phase 2.  Interpretive, not mechanical:
 * no coefficients, no regression tables, no causal wording.
 *
 * Server Component — no interactivity required.
 *
 * @module components/phases/Phase3ScoringSummary
 */

import React from 'react';

// ── Design tokens ─────────────────────────────────────────────────────────────

const BG            = '#000000';
const SURFACE       = '#111113';
const SURFACE_ALT   = '#1d1d1f';
const BORDER        = '#2c2c2e';
const BORDER_ACCENT = '#3a3a3c';

const TEXT_PRIMARY   = '#f5f5f7';
const TEXT_SECONDARY = '#d1d1d6';
const TEXT_MID       = '#8e8e93';
const TEXT_MUTED     = '#6e6e73';
const ACCENT_BLUE    = '#2997ff';
const GPS_GREEN      = '#30d158';

// ── Signal data ───────────────────────────────────────────────────────────────

const SIGNALS = [
  {
    signal:     'Early growth',
    detail:     'Stronger early momentum tends to support higher survival positioning.',
    percentile: 'Survival Percentile',
  },
  {
    signal:     'Early scale',
    detail:     'Larger early presence tends to support higher impact positioning.',
    percentile: 'Impact Percentile',
  },
  {
    signal:     'Early quality',
    detail:     'Stronger early citation quality tends to support higher quality positioning.',
    percentile: 'Quality Percentile',
  },
] as const;

// ── Component ─────────────────────────────────────────────────────────────────

export default function ScoreInterpretationSection() {
  return (
    <div
      style={{
        background:    BG,
        padding:       '48px 24px',
        minHeight:     'calc(100vh - 52px)',
        display:       'flex',
        flexDirection: 'column',
        justifyContent:'center',
      }}
    >
      <div style={{ maxWidth: '1200px', margin: '0 auto', width: '100%' }}>

        {/* ── Header ──────────────────────────────────────────────────────── */}
        <div style={{ marginBottom: '32px' }}>
          <p
            style={{
              fontSize: 11, fontWeight: 700, letterSpacing: '0.28em',
              textTransform: 'uppercase', color: ACCENT_BLUE, marginBottom: '8px',
            }}
          >
            Score Interpretation
          </p>
          <h3
            style={{
              fontSize: 'clamp(1.4rem, 3vw, 1.9rem)', fontWeight: 600,
              letterSpacing: '-0.025em', lineHeight: 1.1,
              color: TEXT_PRIMARY, marginBottom: '10px',
            }}
          >
            What Drives Growth Potential Score
          </h3>
          <p style={{ fontSize: '14px', color: TEXT_SECONDARY, lineHeight: 1.55, maxWidth: '560px' }}>
            Phase 3 rankings are driven by the early-stage relationships established in Phase 2.
          </p>
        </div>

        {/* ── Two-column grid ──────────────────────────────────────────────── */}
        <div
          style={{
            display:             'grid',
            gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.1fr)',
            gap:                 '36px',
            alignItems:          'start',
          }}
        >

          {/* ── LEFT — explanation ──────────────────────────────────────── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>

            <p
              style={{
                fontSize: 11, fontWeight: 700, letterSpacing: '0.09em',
                textTransform: 'uppercase', color: TEXT_MID, marginBottom: '4px',
              }}
            >
              Core early-stage signals
            </p>

            {SIGNALS.map((s) => (
              <div
                key={s.signal}
                style={{
                  background:   SURFACE,
                  border:       `1px solid ${BORDER}`,
                  borderRadius: 12,
                  padding:      '14px 18px',
                  borderLeft:   `3px solid ${ACCENT_BLUE}`,
                }}
              >
                <p
                  style={{
                    fontSize: 14, fontWeight: 600, color: TEXT_PRIMARY,
                    marginBottom: '5px', letterSpacing: '-0.01em',
                  }}
                >
                  {s.signal}
                </p>
                <p style={{ fontSize: 13, color: TEXT_SECONDARY, lineHeight: 1.5, margin: 0 }}>
                  {s.detail}
                </p>
              </div>
            ))}

            {/* Bottom note */}
            <p
              style={{
                fontSize: 13, color: TEXT_MID, lineHeight: 1.55,
                borderTop: `1px solid ${BORDER}`, paddingTop: '14px', marginTop: '4px',
              }}
            >
              Growth Potential Score reflects the combined contribution of survival, impact,
              and quality — not a single dominant signal.
            </p>

          </div>

          {/* ── RIGHT — signal → score flow ─────────────────────────────── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>

            <p
              style={{
                fontSize: 11, fontWeight: 700, letterSpacing: '0.09em',
                textTransform: 'uppercase', color: TEXT_MID, marginBottom: '4px',
              }}
            >
              How the score responds to signals
            </p>

            {/* Three mapping rows */}
            {SIGNALS.map((s) => (
              <div
                key={s.signal}
                style={{
                  display:        'flex',
                  alignItems:     'center',
                  gap:            '10px',
                  background:     SURFACE_ALT,
                  border:         `1px solid ${BORDER_ACCENT}`,
                  borderRadius:   10,
                  padding:        '11px 16px',
                }}
              >
                {/* Signal */}
                <span
                  style={{
                    fontSize: 13, fontWeight: 500, color: TEXT_SECONDARY,
                    flex: 1, minWidth: 0,
                  }}
                >
                  {s.signal}
                </span>

                {/* Arrow */}
                <span style={{ fontSize: 14, color: TEXT_MUTED, flexShrink: 0 }}>→</span>

                {/* Percentile output */}
                <span
                  style={{
                    fontSize: 13, fontWeight: 600, color: TEXT_PRIMARY,
                    flex: 1, textAlign: 'right' as const,
                  }}
                >
                  {s.percentile}
                </span>
              </div>
            ))}

            {/* Aggregation divider */}
            <div
              style={{
                display:        'flex',
                alignItems:     'center',
                gap:            '8px',
                padding:        '4px 0',
              }}
            >
              <div style={{ flex: 1, height: 1, background: BORDER_ACCENT }} />
              <span style={{ fontSize: 11, color: TEXT_MUTED, flexShrink: 0, letterSpacing: '0.04em' }}>
                average of three
              </span>
              <div style={{ flex: 1, height: 1, background: BORDER_ACCENT }} />
            </div>

            {/* GPS output row */}
            <div
              style={{
                display:        'flex',
                alignItems:     'center',
                gap:            '10px',
                background:     '#0d0d0f',
                border:         `1px solid rgba(48,209,88,0.25)`,
                borderRadius:   10,
                padding:        '13px 16px',
              }}
            >
              <span
                style={{
                  fontSize: 13, fontWeight: 500, color: TEXT_SECONDARY,
                  flex: 1,
                }}
              >
                Survival + Impact + Quality percentiles
              </span>
              <span style={{ fontSize: 14, color: TEXT_MUTED, flexShrink: 0 }}>→</span>
              <span
                style={{
                  fontSize: 14, fontWeight: 700, color: GPS_GREEN,
                  flex: 1, textAlign: 'right' as const, letterSpacing: '-0.01em',
                }}
              >
                Growth Potential Score
              </span>
            </div>

            {/* Framing note */}
            <p
              style={{
                fontSize: 12, color: TEXT_MUTED, lineHeight: 1.55,
                marginTop: '6px',
              }}
            >
              Scores support relative comparison across emerging clusters — not prediction.
              Established in Phase 2 and applied here without future outcome data.
            </p>

          </div>

        </div>
      </div>
    </div>
  );
}
