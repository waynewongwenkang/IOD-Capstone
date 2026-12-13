/**
 * @file ScoringValidationModal.tsx
 * @description Compact "Model Scoring Matrix" trigger + popup for Phase 3 Outputs.
 *
 * Displays a small inline trigger showing held-out validation status for each
 * model component (Survival, Impact, Quality). Clicking opens a modal with the
 * exact held-out metrics from the baseline 1976 anchor (70/30 train/test split).
 *
 * Metrics are fixed — do not infer or recalculate values.
 *
 * Client Component — manages open/close state only.
 *
 * @module components/phases/Phase3ScoringSummary
 */

'use client';

import React, { useState, useEffect, useCallback } from 'react';

export interface ScoringValidationMetrics {
  heldOutSurvivalRocAuc?: number | null;
  heldOutImpactR2?: number | null;
  heldOutQualityR2?: number | null;
  inSampleSurvivalRocAuc?: number | null;
  phase2RunId?: string;
  phase3RunId?: string;
  taxonomyTrack?: string;
  methodologyLabel?: string;
  validationSplit?: string;
}

// ── Design tokens ──────────────────────────────────────────────────────────────

const BG_OVERLAY  = 'rgba(0,0,0,0.72)';
const BG_MODAL    = '#111113';
const BG_CARD     = '#1a1a1d';
const BORDER_DIM  = '#2c2c2e';
const BORDER_MID  = '#3a3a3c';

const TEXT_PRIMARY  = '#f5f5f7';
const TEXT_BODY     = '#d1d1d6';
const TEXT_SUPPORT  = '#a1a1a6';
const TEXT_MUTED    = '#6e6e73';

const ACCENT_BLUE  = '#2997ff';
const GREEN        = '#30d158';
const YELLOW       = '#ffd60a';

const MONO = '"SF Mono","JetBrains Mono","Fira Code",monospace';

function formatMetric(value: number | null | undefined, digits = 6): string {
  return typeof value === 'number' && Number.isFinite(value) ? value.toFixed(digits) : 'Unavailable';
}

function buildModels(metrics?: ScoringValidationMetrics) {
  const heldOutSurv = metrics?.heldOutSurvivalRocAuc;
  const heldOutImp = metrics?.heldOutImpactR2;
  const heldOutQual = metrics?.heldOutQualityR2;
  const inSampleSurv = metrics?.inSampleSurvivalRocAuc;

  return [
    {
      id: 'survival',
      label: 'Survival',
      status: (typeof heldOutSurv === 'number' && heldOutSurv >= 0.7 ? 'green' : 'yellow') as 'green' | 'yellow',
      interpretation:
        typeof heldOutSurv === 'number'
          ? 'Held-out 80/20 discrimination from active Phase 2 run; full 1976 in-sample AUC shown separately'
          : 'Active-run survival validation metric unavailable',
      metrics: [
        { label: 'Held-out ROC-AUC (80/20)', value: formatMetric(heldOutSurv) },
        { label: 'In-sample ROC-AUC (1976)', value: formatMetric(inSampleSurv) },
      ],
    },
    {
      id: 'impact',
      label: 'Impact',
      status: (typeof heldOutImp === 'number' && heldOutImp >= 0.7 ? 'green' : 'yellow') as 'green' | 'yellow',
      interpretation:
        typeof heldOutImp === 'number'
          ? 'Held-out 80/20 Ridge regression R² from active Phase 2 run'
          : 'Active-run impact validation metric unavailable',
      metrics: [
        { label: 'Held-out R² (80/20)', value: formatMetric(heldOutImp) },
      ],
    },
    {
      id: 'quality',
      label: 'Quality',
      status: 'yellow' as const,
      interpretation:
        typeof heldOutQual === 'number'
          ? 'Moderate held-out 80/20 Ridge R²; subject to Path A lifetime citation leakage'
          : 'Active-run quality validation metric unavailable',
      metrics: [
        { label: 'Held-out R² (80/20)', value: formatMetric(heldOutQual) },
      ],
    },
  ];
}

// ── Helpers ───────────────────────────────────────────────────────────────────

function statusColor(s: 'green' | 'yellow'): string {
  return s === 'green' ? GREEN : YELLOW;
}

// ── Sub-components ────────────────────────────────────────────────────────────

function MetricRow({ label, value }: { label: string; value: string }) {
  return (
    <div
      style={{
        display:        'flex',
        justifyContent: 'space-between',
        alignItems:     'center',
        padding:        '4px 0',
        borderBottom:   `1px solid ${BORDER_DIM}`,
      }}
    >
      <span style={{ fontSize: 12, color: TEXT_SUPPORT }}>{label}</span>
      <span style={{ fontSize: 12, fontFamily: MONO, color: TEXT_BODY, letterSpacing: '-0.02em' }}>
        {value}
      </span>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export default function ScoringValidationModal({
  validationMetrics,
}: {
  validationMetrics?: ScoringValidationMetrics;
}) {
  const [open, setOpen] = useState(false);
  const models = buildModels(validationMetrics);
  const methodologyLines = [
    'Baseline anchor year: 1976',
    `Validation split: ${validationMetrics?.validationSplit ?? '80/20, non-temporal'}`,
    `Active Phase 2 run: ${validationMetrics?.phase2RunId ?? 'Unavailable'}`,
    `Active Phase 3 run: ${validationMetrics?.phase3RunId ?? 'Unavailable'} (Track: ${validationMetrics?.taxonomyTrack ?? 'Unavailable'})`,
    '2021–2023 cohort scoring applies full 1976-anchor models; held-out (80/20) and in-sample (1976) metrics are reported separately below',
  ];
  const takeaway =
    'Metrics reflect the active canonical Taxonomy C Path A baseline. Survival outputs are not calibrated real-world probabilities, and all Path A models inherit lifetime citation leakage and 1976-to-2021 covariate shift.';

  // Close on Escape
  const handleKey = useCallback((e: KeyboardEvent) => {
    if (e.key === 'Escape') setOpen(false);
  }, []);

  useEffect(() => {
    if (open) {
      document.addEventListener('keydown', handleKey);
      document.body.style.overflow = 'hidden';
    } else {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    }
    return () => {
      document.removeEventListener('keydown', handleKey);
      document.body.style.overflow = '';
    };
  }, [open, handleKey]);

  return (
    <>
      {/* ── Compact trigger ───────────────────────────────────────────────── */}
      <button
        onClick={() => setOpen(true)}
        aria-haspopup="dialog"
        aria-expanded={open}
        style={{
          display:     'inline-flex',
          alignItems:  'center',
          gap:         10,
          background:  'rgba(255,255,255,0.04)',
          border:      `1px solid ${BORDER_MID}`,
          borderRadius: 10,
          padding:     '8px 14px',
          cursor:      'pointer',
          fontFamily:  'inherit',
          transition:  'border-color 0.2s, background 0.2s',
        }}
        onMouseEnter={(e) => {
          (e.currentTarget as HTMLButtonElement).style.borderColor = ACCENT_BLUE;
          (e.currentTarget as HTMLButtonElement).style.background = 'rgba(41,151,255,0.06)';
        }}
        onMouseLeave={(e) => {
          (e.currentTarget as HTMLButtonElement).style.borderColor = BORDER_MID;
          (e.currentTarget as HTMLButtonElement).style.background = 'rgba(255,255,255,0.04)';
        }}
      >
        <span style={{ fontSize: 12, fontWeight: 600, color: TEXT_SUPPORT, letterSpacing: '0.02em' }}>
          Model Scoring Matrix
        </span>

        <span style={{ width: 1, height: 14, background: BORDER_MID, flexShrink: 0 }} />

        {models.map((m) => (
          <span
            key={m.id}
            style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
          >
            <span
              style={{
                width:        6,
                height:       6,
                borderRadius: '50%',
                background:   statusColor(m.status),
                flexShrink:   0,
              }}
            />
            <span style={{ fontSize: 12, color: TEXT_MUTED }}>{m.label}</span>
          </span>
        ))}

        <span style={{ fontSize: 11, color: ACCENT_BLUE, marginLeft: 2 }}>↗</span>
      </button>

      {/* ── Modal overlay ─────────────────────────────────────────────────── */}
      {open && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Model Scoring Matrix"
          onClick={(e) => { if (e.target === e.currentTarget) setOpen(false); }}
          style={{
            position:       'fixed',
            inset:          0,
            zIndex:         200,
            background:     BG_OVERLAY,
            display:        'flex',
            alignItems:     'center',
            justifyContent: 'center',
            padding:        '20px 16px',
          }}
        >
          <div
            style={{
              background:   BG_MODAL,
              border:       `1px solid ${BORDER_MID}`,
              borderRadius: 20,
              width:        '100%',
              maxWidth:     760,
              maxHeight:    'calc(100vh - 40px)',
              overflowY:    'auto',
              padding:      '28px 28px 24px',
            }}
          >

            {/* ── Modal header ──────────────────────────────────────────── */}
            <div
              style={{
                display:        'flex',
                justifyContent: 'space-between',
                alignItems:     'flex-start',
                marginBottom:   20,
              }}
            >
              <div>
                <h4
                  style={{
                    fontSize:      'clamp(1.1rem, 2.5vw, 1.35rem)',
                    fontWeight:    600,
                    letterSpacing: '-0.02em',
                    color:         TEXT_PRIMARY,
                    margin:        0,
                    marginBottom:  6,
                  }}
                >
                  Model Scoring Matrix
                </h4>
                <p style={{ fontSize: 13, color: TEXT_SUPPORT, margin: 0 }}>
                  {validationMetrics?.methodologyLabel ?? 'Historical Methodology Reproduction — Path A'} · Baseline 1976 anchor
                </p>
              </div>
              <button
                onClick={() => setOpen(false)}
                aria-label="Close"
                style={{
                  background:  'none',
                  border:      `1px solid ${BORDER_DIM}`,
                  borderRadius: 8,
                  color:       TEXT_MUTED,
                  cursor:      'pointer',
                  fontFamily:  'inherit',
                  fontSize:    18,
                  lineHeight:  1,
                  padding:     '4px 10px',
                  flexShrink:  0,
                  marginLeft:  16,
                }}
              >
                ×
              </button>
            </div>

            {/* ── Methodology block ─────────────────────────────────────── */}
            <div
              style={{
                background:   BG_CARD,
                border:       `1px solid ${BORDER_DIM}`,
                borderRadius: 12,
                padding:      '14px 16px',
                marginBottom: 20,
              }}
            >
              <p
                style={{
                  fontSize:      11,
                  fontWeight:    700,
                  letterSpacing: '0.1em',
                  textTransform: 'uppercase',
                  color:         TEXT_MUTED,
                  marginBottom:  10,
                }}
              >
                Split methodology
              </p>
              <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: 6 }}>
                {methodologyLines.map((line) => (
                  <li
                    key={line}
                    style={{ display: 'flex', gap: 8, alignItems: 'flex-start' }}
                  >
                    <span style={{ fontSize: 11, color: TEXT_MUTED, flexShrink: 0, marginTop: 1 }}>—</span>
                    <span style={{ fontSize: 13, color: TEXT_BODY, lineHeight: 1.5 }}>{line}</span>
                  </li>
                ))}
              </ul>
            </div>

            {/* ── Three model cards ─────────────────────────────────────── */}
            <div
              style={{
                display:             'grid',
                gridTemplateColumns: 'repeat(3, minmax(0,1fr))',
                gap:                 12,
                marginBottom:        20,
              }}
            >
              {models.map((m) => {
                const accent = statusColor(m.status);
                return (
                  <div
                    key={m.id}
                    style={{
                      background:   BG_CARD,
                      border:       `1px solid ${BORDER_DIM}`,
                      borderTop:    `2px solid ${accent}`,
                      borderRadius: 12,
                      padding:      '14px 14px 12px',
                    }}
                  >
                    {/* Card header */}
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 6 }}>
                      <span
                        style={{
                          width:        7,
                          height:       7,
                          borderRadius: '50%',
                          background:   accent,
                          flexShrink:   0,
                        }}
                      />
                      <span
                        style={{
                          fontSize:      11,
                          fontWeight:    700,
                          letterSpacing: '0.08em',
                          textTransform: 'uppercase',
                          color:         accent,
                        }}
                      >
                        {m.label}
                      </span>
                    </div>

                    {/* Interpretation */}
                    <p
                      style={{
                        fontSize:     12,
                        color:        TEXT_SUPPORT,
                        lineHeight:   1.5,
                        marginBottom: 10,
                      }}
                    >
                      {m.interpretation}
                    </p>

                    {/* Metrics */}
                    <div style={{ display: 'flex', flexDirection: 'column' }}>
                      {m.metrics.map((metric) => (
                        <MetricRow key={metric.label} label={metric.label} value={metric.value} />
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* ── Takeaway note ─────────────────────────────────────────── */}
            <div
              style={{
                borderTop:  `1px solid ${BORDER_DIM}`,
                paddingTop: 14,
              }}
            >
              <p style={{ fontSize: 13, color: TEXT_SUPPORT, lineHeight: 1.6, margin: 0 }}>
                {takeaway}
              </p>
            </div>

          </div>
        </div>
      )}
    </>
  );
}
