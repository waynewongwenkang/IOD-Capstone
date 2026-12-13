/**
 * @file FindingsBlock.tsx
 * @description Phase 2 L1 primary results — three hypothesis cards with two-sided inference.
 * @module UI/Phase2
 * @created 2026-03-23
 * @modified 2026-03-23
 *
 * @inputs
 * - `FindingsData` from `getFindingsData()` — mapped from phase2_focal_inference.csv
 *
 * @outputs
 * - L1 section: three hypothesis cards (Growth vs survival, Scale vs impact, Quality vs future quality)
 * - Detail popup: Interpretation → Statistical Breakdown → Confidence Explanation
 *
 * @assumptions
 * - All inference uses two-sided p-values and confidence intervals only
 * - Modal content is grounded in actual Phase 2 export values
 */

'use client';

import React, { useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { CSSProperties } from 'react';
import type { FindingsData, FindingsTestGroup, AnchorRankRow, AnchorStabilitySummaryRow } from '@/lib/phase2-findings-service';

const MONO: CSSProperties = {
  fontFamily: "'SF Mono', 'JetBrains Mono', monospace",
};

// ── Description for each hypothesis ──────────────────────────────────────────

// Exact hypothesis statements — aligned with notebook and specification
const TEST_DESCRIPTIONS: Record<string, string> = {
  'Growth vs survival': 'Higher early growth is associated with a greater probability of sustained growth.',
  'Scale vs impact': 'Larger early cluster size is associated with greater long-term impact.',
  'Quality vs future quality': 'Higher early quality is associated with stronger later average quality.',
};

// Tooltip explanations for each L2 signal label
const SIGNAL_TOOLTIPS: Record<string, string> = {
  'Strong signal': 'Focal predictor ranks first in the support model with a large standardised coefficient (|β| ≥ 0.5).',
  'Moderate signal': 'Focal predictor ranks in the top two with a moderate standardised coefficient (|β| ≥ 0.2).',
  'Weak signal': 'Standardised coefficient is small or the predictor does not rank at the top of the support model.',
};

// ── Signal label with inline hover tooltip ───────────────────────────────────
function SignalLabel({ label, color }: { label: string; color: string }) {
  const [show, setShow] = useState(false);
  const tip = SIGNAL_TOOLTIPS[label];
  return (
    <span style={{ position: 'relative', display: 'inline-block' }}>
      <span
        style={{ fontSize: 13, fontWeight: 500, color, cursor: 'help' }}
        onMouseEnter={() => setShow(true)}
        onMouseLeave={() => setShow(false)}
      >
        {label}
      </span>
      {show && tip ? (
        <span
          role="tooltip"
          style={{
            position: 'absolute',
            bottom: 'calc(100% + 8px)',
            left: 0,
            background: '#1c1c1e',
            border: '1px solid #3a3a3c',
            borderRadius: 8,
            padding: '8px 12px',
            fontSize: 12,
            color: '#a1a1a6',
            lineHeight: 1.55,
            whiteSpace: 'normal',
            width: 240,
            zIndex: 9998,
            boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
            pointerEvents: 'none',
          }}
        >
          {tip}
        </span>
      ) : null}
    </span>
  );
}

// ── Small helpers ─────────────────────────────────────────────────────────────

type ModalState = FindingsTestGroup | null;

// ── Table row derivation helpers (pure frontend, no new backend fields) ─────────────────

function buildBaselineRead(group: FindingsTestGroup): { verbal: string; numeric: string; isUncertain: boolean } {
  const { direction, isSignificant, coefficientRawLabel, confidenceInterval95 } = group.baseline;
  const ciLabel = confidenceInterval95?.label ?? '';
  const numeric = `\u03b2\u00a0=\u00a0${coefficientRawLabel}${ciLabel ? `\u00a0\u00b7\u00a095%\u00a0CI\u00a0${ciLabel}` : ''}`;
  if (direction === 'Positive' && isSignificant) return { verbal: 'Positive and statistically significant', numeric, isUncertain: false };
  if (direction === 'Negative' && isSignificant) return { verbal: 'Negative and statistically significant', numeric, isUncertain: false };
  return { verbal: 'Estimate is uncertain', numeric, isUncertain: true };
}

// ── L2 signal strength: derived from standardised coefficient magnitude + rank ─────────
// Strong: |std_beta| ≥ 0.5 and rank=1; Moderate: |std_beta| ≥ 0.2 and rank≤2; else Weak
function buildSignalStrength(group: FindingsTestGroup): { label: string; color: string } {
  const { focalRank, coefficientStd } = group.support;
  const rank = focalRank ?? 99;
  const absStd = Math.abs(coefficientStd ?? 0);
  if (absStd >= 0.5 && rank <= 1) return { label: 'Strong signal', color: '#30d158' };
  if (absStd >= 0.2 && rank <= 2) return { label: 'Moderate signal', color: '#f59e0b' };
  return { label: 'Weak signal', color: '#E6EBF2' };
}

// ── Conclusion badge colors (higher-contrast variants) ───────────────────────
const CONCLUSION_COLORS: Record<string, { text: string; bg: string }> = {
  // brighter backgrounds for improved prominence
  'Stable across anchors':   { text: '#30d158', bg: 'rgba(48,209,88,0.14)' },
  'Partially stable':        { text: '#f59e0b', bg: 'rgba(245,158,11,0.12)' },
  'Unstable across anchors': { text: '#ff453a', bg: 'rgba(255,69,58,0.14)' },
  'Anchor-sensitive':        { text: '#ff453a', bg: 'rgba(255,69,58,0.14)' },
  'Varies by anchor year':   { text: '#ff453a', bg: 'rgba(255,69,58,0.14)' },
};

// Display name normaliser — maps CSV testName values to short standardised UI labels
const TEST_DISPLAY_NAMES: Record<string, string> = {
  Momentum: 'Growth',
};

// Per-test presentation copy — UI layer only; methodology and data are unchanged
const ANCHOR_COPY: Record<string, { explanation: string; badgeLabel?: string; drillInterpretation: string }> = {
  Momentum: {
    badgeLabel: 'Varies by anchor year',
    explanation:
      'The result is not consistent across history: in some anchor years the effect is positive, while in others it weakens or disappears.',
    drillInterpretation:
      'The baseline result is real, but it is not historically stable. The sign and significance change across anchor years, so this should be treated as a context-dependent pattern rather than a universal one.',
  },
  Scale: {
    explanation:
      'The relationship stays positive across anchor years, so early scale looks like a dependable predictor of later impact.',
    drillInterpretation:
      'This effect remains positive across anchor years with limited variation in size, which supports the view that early scale is a robust predictor of later impact.',
  },
  Quality: {
    explanation:
      'The relationship also stays positive across anchor years, so early quality looks like a dependable predictor of later quality.',
    drillInterpretation:
      'This effect also remains positive across anchor years with limited variation, supporting the view that early quality is a robust predictor of later quality.',
  },
};

// ── AnchorStabilitySection ────────────────────────────────────────────────────
function AnchorStabilitySection({
  rows,
  anchorFailures,
}: {
  rows: AnchorStabilitySummaryRow[];
  anchorFailures?: Array<{ anchor_year: number; test_id: string; error: string }>;
}) {
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [hoveredBtn, setHoveredBtn] = useState<string | null>(null);

  const toggle = (id: string) => setExpandedId((prev) => (prev === id ? null : id));

  const hasData = rows.length > 0;

  return (
    <div
      id="phase2-anchor-stability"
      style={{
        background: '#0a0a0c',
        minHeight: 'calc(100vh - 52px)',
        padding: '64px 80px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div style={{ maxWidth: 1440, width: '100%' }}>

        {/* Header */}
        <div style={{ marginBottom: 36 }}>
          <p style={{ fontSize: 11, letterSpacing: '0.3em', textTransform: 'uppercase', color: '#6e6e73', margin: '0 0 12px' }}>
            Phase 2 — Robustness
          </p>
          <h3 style={{ fontSize: 'clamp(1.4rem, 2.2vw, 2rem)', fontWeight: 600, color: '#f5f5f7', margin: '0 0 10px', letterSpacing: '-0.02em' }}>
            Anchor Stability
          </h3>
          <p style={{ fontSize: 14, color: '#a1a1a6', margin: '0 0 18px', lineHeight: 1.5 }}>
            Do the findings still hold when the calendar window moves?
          </p>
          <p style={{ fontSize: 13, color: '#6e6e73', margin: 0, lineHeight: 1.65, maxWidth: 760 }}>
            This check repeats the same test across different anchor years to see whether each relationship
            is stable or whether it depends on a specific historical starting point.
          </p>
          {anchorFailures && anchorFailures.length > 0 && (
            <p style={{ fontSize: 12, color: '#fca5a5', margin: '10px 0 0', lineHeight: 1.5 }}>
              <strong>Omitted / Failed Rolling Anchors ({anchorFailures.length}):</strong>{' '}
              {anchorFailures.map((f) => `Anchor ${f.anchor_year} (${f.test_id}): ${f.error}`).join(' · ')}
            </p>
          )}
        </div>

        {/* Overall takeaway */}
        <div
          style={{
            marginBottom: 40,
            paddingLeft: 16,
            borderLeft: '2px solid #2997ff',
          }}
        >
          <p style={{ fontSize: 10, letterSpacing: '0.12em', textTransform: 'uppercase', color: '#2997ff', margin: '0 0 8px', fontWeight: 700 }}>
            Overall takeaway
          </p>
          <p style={{ fontSize: 15, color: '#e8e8ed', fontWeight: 600, margin: '0 0 6px', lineHeight: 1.45, letterSpacing: '-0.01em' }}>
            Scale and quality remain stable when the calendar window moves, but growth does not.
          </p>
          <p style={{ fontSize: 13, color: '#8e8e93', margin: 0, lineHeight: 1.6 }}>
            This means the scale and quality findings are historically repeatable, while the growth
            result depends more heavily on which anchor year is chosen.
          </p>
        </div>

        {!hasData ? (
          <div style={{ padding: '48px 0' }}>
            <p style={{ fontSize: 13, color: '#3a3a3c', fontStyle: 'italic', margin: 0 }}>
              Anchor inference data not found. Re-run the Phase 2 notebook export to generate{' '}
              <span style={{ fontFamily: "'SF Mono','JetBrains Mono',monospace" }}>phase2_anchor_inference.csv</span>.
            </p>
          </div>
        ) : (
          <div>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 14, tableLayout: 'fixed' as any }}>
              <colgroup>
                {/* fr proportions: 1.0 / 0.9 / 1.1 / 1.0 / 1.2 / 2.8 = 8.0 total */}
                <col style={{ width: '12.5%' }} />
                <col style={{ width: '11.25%' }} />
                <col style={{ width: '13.75%' }} />
                <col style={{ width: '12.5%' }} />
                <col style={{ width: '15%' }} />
                <col style={{ width: '35%' }} />
              </colgroup>
              <thead>
                <tr style={{ borderBottom: '1px solid #1e1e22' }}>
                  {(['Test', 'Significance', 'Direction', '\u03b2 Range', 'Conclusion', 'Explanation'] as const).map((h) => (
                    <th
                      key={h}
                      style={{
                        textAlign: 'left',
                        padding: '0 16px 14px 0',
                        fontSize: 10,
                        fontWeight: 700,
                        color: '#6e6e73',
                        letterSpacing: '0.12em',
                        textTransform: 'uppercase',
                        whiteSpace: 'nowrap',
                      }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => {
                  const isOpen = expandedId === row.hypothesisId;
                  const isRowHovered = hoveredId === row.hypothesisId;
                  const copy = ANCHOR_COPY[row.testName];
                  const badgeText = copy?.badgeLabel ?? row.conclusion;
                  const concColors = CONCLUSION_COLORS[badgeText] ?? { text: '#a1a1a6', bg: 'transparent' };
                  return (
                    <React.Fragment key={row.hypothesisId}>
                      {/* Summary row */}
                      <tr
                        style={{
                          borderBottom: isOpen ? 'none' : '1px solid #141418',
                          verticalAlign: 'middle',
                          cursor: 'pointer',
                          background: isRowHovered ? 'rgba(255,255,255,0.025)' : 'transparent',
                          transition: 'background 0.15s ease',
                        }}
                        onClick={() => toggle(row.hypothesisId)}
                        onMouseEnter={() => setHoveredId(row.hypothesisId)}
                        onMouseLeave={() => setHoveredId(null)}
                      >
                        {/* Test */}
                        <td style={{ padding: '22px 16px 22px 0' }}>
                          <span style={{ fontSize: 14, color: '#e8e8ed', fontWeight: 700 }}>{TEST_DISPLAY_NAMES[row.testName] ?? row.testName}</span>
                        </td>

                        {/* Significance */}
                        <td style={{ padding: '22px 16px 22px 0' }}>
                          <span style={{ fontSize: 13, color: '#b0b0bc', fontWeight: 500, ...MONO, whiteSpace: 'nowrap' }}>
                            {row.significanceText}
                          </span>
                        </td>

                        {/* Direction */}
                        <td style={{ padding: '22px 16px 22px 0' }}>
                          <span style={{ fontSize: 13, color: '#b0b0bc', fontWeight: 500 }}>{row.directionLabel}</span>
                        </td>

                        {/* β Range */}
                        <td style={{ padding: '22px 16px 22px 0' }}>
                          <span style={{ fontSize: 13, color: '#b0b0bc', fontWeight: 500, ...MONO }}>{row.betaRangeText}</span>
                        </td>

                        {/* Conclusion badge */}
                        <td style={{ padding: '22px 16px 22px 0' }}>
                          <span
                            style={{
                              fontSize: 11,
                              fontWeight: 600,
                              color: concColors.text,
                              background: concColors.bg,
                              borderRadius: 6,
                              padding: '7px 12px',
                              letterSpacing: '0.01em',
                              whiteSpace: 'nowrap',
                              display: 'inline-block',
                            }}
                          >
                            {badgeText}
                          </span>
                        </td>

                        {/* Explanation + styled disclosure button — no ellipsis */}
                        <td style={{ padding: '22px 0 22px 32px' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 20 }}>
                            <span
                              style={{
                                fontSize: 13,
                                color: '#c0c0cc',
                                lineHeight: 1.55,
                                flex: 1,
                              }}
                            >
                              {copy?.explanation ?? row.explanation}
                            </span>
                            <button
                              type="button"
                              aria-expanded={isOpen}
                              aria-label={isOpen ? 'Collapse anchor detail' : 'Expand anchor detail'}
                              onClick={(e) => {
                                e.stopPropagation();
                                toggle(row.hypothesisId);
                              }}
                              onMouseEnter={() => setHoveredBtn(row.hypothesisId)}
                              onMouseLeave={() => setHoveredBtn(null)}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                width: 28,
                                height: 28,
                                borderRadius: '50%',
                                border: hoveredBtn === row.hypothesisId
                                  ? '1px solid #3a3a3c'
                                  : '1px solid #2a2a2e',
                                background: hoveredBtn === row.hypothesisId
                                  ? 'rgba(255,255,255,0.06)'
                                  : 'rgba(255,255,255,0.03)',
                                cursor: 'pointer',
                                flexShrink: 0,
                                transition: 'border-color 0.15s ease, background 0.15s ease',
                                outline: 'none',
                              }}
                            >
                              <svg
                                width="10"
                                height="10"
                                viewBox="0 0 10 10"
                                fill="none"
                                style={{
                                  transform: isOpen ? 'rotate(90deg)' : 'rotate(0deg)',
                                  transition: 'transform 0.2s ease',
                                  display: 'block',
                                }}
                              >
                                <path
                                  d="M3 1.5 L7 5 L3 8.5"
                                  stroke={hoveredBtn === row.hypothesisId ? '#9090a0' : '#6e6e73'}
                                  strokeWidth="1.5"
                                  strokeLinecap="round"
                                  strokeLinejoin="round"
                                />
                              </svg>
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Inline drill-down: interpretation strip + raw anchor table */}
                      {isOpen ? (
                        <tr style={{ borderBottom: '1px solid #141418' }}>
                          <td colSpan={6} style={{ padding: '0 0 28px 0' }}>
                            <div style={{ background: '#0d0d11', borderRadius: 8, border: '1px solid #1e1e26', overflow: 'hidden' }}>
                              {copy?.drillInterpretation ? (
                                <div style={{ padding: '14px 24px', borderBottom: '1px solid #18181e', background: '#111116' }}>
                                  <span style={{ fontSize: 12, color: '#a1a1a6', lineHeight: 1.65, fontStyle: 'italic' }}>
                                    {copy.drillInterpretation}
                                  </span>
                                </div>
                              ) : null}
                              <div style={{ padding: '4px 24px 18px' }}>
                                <div style={{ padding: '14px 0 10px' }}>
                                  <p style={{ fontSize: 10, fontWeight: 700, color: '#6e6e73', letterSpacing: '0.12em', textTransform: 'uppercase', margin: '0 0 4px' }}>
                                    Anchor-by-anchor results
                                  </p>
                                  <p style={{ fontSize: 11, color: '#3a3a40', margin: 0, lineHeight: 1.5 }}>
                                    Each row shows the estimated coefficient and 95% confidence interval for one anchor year.
                                  </p>
                                </div>
                                <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 12 }}>
                                  <thead>
                                    <tr style={{ borderBottom: '1px solid #1e1e26' }}>
                                      {(['Anchor Year', '\u03b2', '95% CI', 'Significant'] as const).map((h) => (
                                        <th
                                          key={h}
                                          style={{
                                            textAlign: 'left',
                                            padding: '10px 12px 10px 0',
                                            fontSize: 10,
                                            fontWeight: 700,
                                            color: '#6e6e73',
                                            letterSpacing: '0.1em',
                                            textTransform: 'uppercase',
                                          }}
                                        >
                                          {h}
                                        </th>
                                      ))}
                                    </tr>
                                  </thead>
                                  <tbody>
                                    {row.rawRows.map((r) => (
                                      <tr key={r.anchorYear} style={{ borderBottom: '1px solid #16161c' }}>
                                        <td style={{ padding: '9px 12px 9px 0', color: '#a1a1a6', ...MONO }}>{r.anchorYear}</td>
                                        <td style={{ padding: '9px 12px 9px 0', color: '#e0e0e6', fontWeight: 500, ...MONO }}>{r.beta.toFixed(4)}</td>
                                        <td style={{ padding: '9px 12px 9px 0', color: '#a1a1a6', ...MONO }}>[{r.ciLower.toFixed(4)},{'\u00a0'}{r.ciUpper.toFixed(4)}]</td>
                                        <td style={{ padding: '9px 0', whiteSpace: 'nowrap' }}>
                                          <span
                                            style={{
                                              fontSize: 11,
                                              fontWeight: 600,
                                              color: r.significant ? '#30d158' : '#8c8c8f',
                                              background: r.significant ? 'rgba(48,209,88,0.08)' : 'rgba(140,140,143,0.08)',
                                              borderRadius: 5,
                                              padding: '2px 6px',
                                            }}
                                          >
                                            {r.significant ? 'Yes' : 'No'}
                                          </span>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </div>
                          </td>
                        </tr>
                      ) : null}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>

            {/* Footer note */}
            <p style={{ fontSize: 12, color: '#5a5a5f', marginTop: 28, lineHeight: 1.55 }}>
              Results that stay significant and keep the same direction across anchor years are treated as historically stable. Results that change direction or lose significance are treated as period-dependent.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}


function StrengthTooltip({ tip }: { tip: string }) {
  const [show, setShow] = useState(false);
  const [anchorRect, setAnchorRect] = useState<DOMRect | null>(null);
  const anchorRef = useRef<HTMLSpanElement>(null);

  const handleMouseEnter = () => {
    if (anchorRef.current) {
      setAnchorRect(anchorRef.current.getBoundingClientRect());
    }
    setShow(true);
  };

  const tooltipPortal =
    show && anchorRect
      ? createPortal(
          <span
            role="tooltip"
            style={{
              position: 'fixed',
              top: anchorRect.top,
              left: anchorRect.left + anchorRect.width / 2,
              transform: 'translate(-50%, calc(-100% - 8px))',
              background: '#1c1c1e',
              border: '1px solid #3a3a3c',
              borderRadius: 8,
              padding: '8px 12px',
              fontSize: 11,
              color: '#a1a1a6',
              lineHeight: 1.6,
              whiteSpace: 'normal',
              width: 220,
              zIndex: 99999,
              boxShadow: '0 4px 20px rgba(0,0,0,0.5)',
              pointerEvents: 'none',
            }}
          >
            {tip}
          </span>,
          document.body,
        )
      : null;

  return (
    <span style={{ position: 'relative', display: 'inline-block' }}>
      <span
        ref={anchorRef}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={() => setShow(false)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: 14,
          height: 14,
          borderRadius: '50%',
          background: '#2a2a2c',
          color: '#6e6e73',
          fontSize: 9,
          fontWeight: 700,
          cursor: 'help',
        }}
      >
        i
      </span>
      {tooltipPortal}
    </span>
  );
}

type TabId = 'l1' | 'l2';

// ── AnalysisModal — tabbed popup: L1 Statistical Validity | L2 Signal Strength ─
function AnalysisModal({ group, onClose }: { group: FindingsTestGroup; onClose: () => void }) {
  const [activeTab, setActiveTab] = useState<TabId>('l1');
  const [techOpen, setTechOpen] = useState(false);
  const [modelDetailsOpen, setModelDetailsOpen] = useState(false);

  // ── L1: direction and reliability from raw beta and 95% CI ──────────────
  const beta = group.baseline.coefficientRaw ?? null;
  const ci = group.baseline.confidenceInterval95 ?? null;
  const ciLower = ci?.lower ?? null;
  const ciUpper = ci?.upper ?? null;

  const direction: string =
    beta === null ? 'Unavailable' : beta > 0 ? 'Positive' : beta < 0 ? 'Negative' : 'Zero';
  const reliable = (ciLower !== null && ciLower > 0) || (ciUpper !== null && ciUpper < 0);
  const reliabilityText = reliable ? 'Reliable' : 'Not reliable';
  const ciLabel = ci?.label ?? (ciLower === null || ciUpper === null ? 'n/a' : `[${ciLower}, ${ciUpper}]`);

  let l1Interpretation = 'The estimated range crosses zero, so the direction of the effect is uncertain.';
  if (reliable && direction === 'Positive') {
    l1Interpretation = 'The effect is consistently positive, with the estimated range fully above zero.';
  } else if (reliable && direction === 'Negative') {
    l1Interpretation = 'The effect is consistently negative, with the estimated range fully below zero.';
  }
  const reliabilityHelper = reliable
    ? 'Reliable because the 95% confidence interval does not cross zero.'
    : 'Not reliable because the 95% confidence interval crosses zero.';

  // ── L2: strength classification using the standardized support-layer coefficient ─
  // NOTE: coefficientStd comes from phase2_coefficients_standardized.csv via support layer.
  //       It must NOT be confused with the raw inferential beta used in L1.
  const coefficientStd = group.support.coefficientStd ?? null;
  const focalRank = group.support.focalRank ?? 99;
  const absStd = Math.abs(coefficientStd ?? 0);
  const [strengthLabel, strengthColor]: [string, string] =
    absStd >= 0.5 && focalRank <= 1 ? ['Strong', '#30d158'] :
    absStd >= 0.2 && focalRank <= 2 ? ['Moderate', '#f59e0b'] :
    ['Weak', '#a1a1a6'];

  // L2 beta display uses the standardized coefficient, not the L1 raw inferential beta.
  const l2BetaDisplay = coefficientStd === null
    ? 'n/a'
    : `${coefficientStd >= 0 ? '+' : ''}${coefficientStd.toFixed(3)}`;

  const l2Interpretation =
    strengthLabel === 'Strong' ? 'This factor has a large effect on the outcome.' :
    strengthLabel === 'Moderate' ? 'This factor has a meaningful but not dominant effect on the outcome.' :
    'This factor has a relatively small effect on the outcome.';
  const strengthTooltipText = 'Strong: |\u03b2_std| \u2265 0.5  \u00b7  Moderate: |\u03b2_std| \u2265 0.2  \u00b7  Weak: |\u03b2_std| < 0.2';

  // ── L2 model details derivations ──────────────────────────────────────
  const l2ModelName =
    group.support.method === 'L2 LogisticRegression'
      ? 'Logistic Regression (L2 regularized)'
      : 'Ridge Regression';
  const l2TotalPredictors = group.support.predictorRows.length;
  const l2StrengthRule =
    strengthLabel === 'Strong'
      ? 'Strong because |β| exceeds the strong threshold (≥ 0.5) and it is the top-ranked predictor.'
      : strengthLabel === 'Moderate'
      ? 'Moderate because |β| falls within the moderate threshold band (0.2 – 0.5).'
      : 'Weak because |β| is below the moderate threshold (< 0.2).';

  // ── Debug logging (to be removed after verification) ─────────────────
  if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development' && window.location.search.includes('debug_findings=1')) {
    console.log('[AnalysisModal] hypothesis:', group.id, group.testName);
    console.log('[AnalysisModal] predictor:', group.focalSignal, '| target:', group.target);
    console.log('[AnalysisModal] L1 source: phase2_focal_inference.csv');
    console.log('[AnalysisModal] L1 raw inferential beta:', beta);
    console.log('[AnalysisModal] L2 source: phase2_coefficients_standardized.csv');
    console.log('[AnalysisModal] L2 standardized beta (coefficientStd):', coefficientStd);
    console.log('[AnalysisModal] L2 focalRank:', group.support.focalRank);
    console.log('[AnalysisModal] L2 strengthLabel:', strengthLabel);
  }

  // ── L1 Technical detail rows (L1 tab only — inferential outputs) ─────────
  const l1TechRows: { label: string; value: string; mono: boolean }[] = [
    { label: 'Coefficient (\u03b2)', value: group.baseline.coefficientRawLabel, mono: true },
    { label: 'Standard error', value: group.baseline.stdErrorLabel, mono: true },
    { label: 'Test statistic', value: group.baseline.statisticLabel, mono: true },
    { label: 'p-value (two-sided)', value: group.baseline.pValueTwoSidedLabel, mono: true },
    { label: '95% CI', value: ci?.label ?? 'n/a', mono: true },
  ];

  const tabBtnStyle = (tab: TabId): CSSProperties => ({
    background: 'none',
    border: 'none',
    padding: '9px 16px',
    cursor: 'pointer',
    fontSize: 12,
    fontWeight: activeTab === tab ? 600 : 400,
    color: activeTab === tab ? '#f5f5f7' : '#6e6e73',
    borderBottom: activeTab === tab ? `2px solid ${group.color}` : '2px solid transparent',
    marginBottom: -1,
    letterSpacing: '0.01em',
    transition: 'color 0.15s ease',
    whiteSpace: 'nowrap' as const,
  });

  return (
    <div
      style={{
        position: 'fixed',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        zIndex: 9999,
      }}
    >
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.72)' }}
      />

      {/* Panel */}
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`${group.testName} analysis`}
        style={{
          position: 'relative',
          width: 'min(620px, 92vw)',
          maxHeight: '85vh',
          overflowY: 'auto',
          background: '#111113',
          border: '1px solid #2a2a2c',
          borderTop: `2px solid ${group.color}`,
          borderRadius: 18,
          padding: '28px 28px 24px',
          boxShadow: '0 16px 60px rgba(0,0,0,0.6)',
          color: '#f5f5f7',
        }}
      >
        {/* Close button */}
        <button
          type="button"
          onClick={onClose}
          style={{
            position: 'absolute',
            top: 16,
            right: 16,
            background: 'transparent',
            border: '1px solid #3a3a3c',
            color: '#a1a1a6',
            borderRadius: 980,
            padding: '5px 10px',
            cursor: 'pointer',
            fontSize: 12,
          }}
        >
          Close
        </button>

        {/* Header */}
        <div style={{ marginBottom: 20 }}>
          <span
            style={{
              fontSize: 10,
              fontWeight: 700,
              color: group.color,
              background: `${group.color}18`,
              borderRadius: 6,
              padding: '3px 8px',
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
            }}
          >
            {group.id}
          </span>
          <h4 style={{ margin: '10px 0 4px', fontSize: 20, fontWeight: 700, color: '#f5f5f7' }}>
            {group.testName}
          </h4>
          <p style={{ margin: 0, fontSize: 13, color: '#6e6e73', lineHeight: 1.5 }}>
            {TEST_DESCRIPTIONS[group.testName] ?? ''}
          </p>
        </div>

        {/* Tab navigation */}
        <div style={{ display: 'flex', borderBottom: '1px solid #2a2a2c', marginBottom: 20 }}>
          <button type="button" style={tabBtnStyle('l1')} onClick={() => setActiveTab('l1')}>
            L1 Statistical Validity
          </button>
          <button type="button" style={tabBtnStyle('l2')} onClick={() => setActiveTab('l2')}>
            L2 Signal Strength
          </button>
        </div>

        {/* ── Tab 1: L1 Statistical Validity ─────────────────────────────── */}
        {activeTab === 'l1' && (
          <div>
            <div style={{ marginBottom: 16 }}>
              {/* Direction */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid #1c1c1e' }}>
                <span style={{ fontSize: 12, color: '#8c8c8f' }}>Direction</span>
                <span style={{ fontSize: 13, color: '#d2d2d7' }}>{direction}</span>
              </div>
              {/* Reliability + helper note */}
              <div style={{ padding: '10px 0', borderBottom: '1px solid #1c1c1e' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ fontSize: 12, color: '#8c8c8f' }}>Reliability</span>
                  <span style={{ fontSize: 13, color: '#d2d2d7' }}>{reliabilityText}</span>
                </div>
                <p style={{ margin: '4px 0 0', fontSize: 11, color: '#48484a', lineHeight: 1.5, textAlign: 'right' }}>
                  {reliabilityHelper}
                </p>
              </div>
              {/* 95% CI */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0' }}>
                <span style={{ fontSize: 12, color: '#8c8c8f' }}>95% CI</span>
                <span style={{ fontSize: 13, color: '#d2d2d7', ...MONO }}>{ciLabel}</span>
              </div>
            </div>

            {/* Interpretation callout */}
            <p
              style={{
                fontSize: 13,
                color: '#d2d2d7',
                lineHeight: 1.6,
                margin: 0,
                padding: '12px 14px',
                background: '#1a1a1c',
                borderRadius: 8,
                borderLeft: `2px solid ${group.color}40`,
              }}
            >
              {l1Interpretation}
            </p>
          </div>
        )}

        {/* ── Tab 2: L2 Signal Strength ───────────────────────────────────── */}
        {activeTab === 'l2' && (
          <div>
            {/* Main view — strength + standardized beta + interpretation */}
            <div style={{ marginBottom: 16 }}>
              {/* Strength */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0', borderBottom: '1px solid #1c1c1e' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 12, color: '#8c8c8f' }}>Strength</span>
                  <StrengthTooltip tip={strengthTooltipText} />
                </div>
                <span style={{ fontSize: 13, fontWeight: 500, color: strengthColor }}>{strengthLabel}</span>
              </div>
              {/* Effect size — L2 standardized coefficient only, never the L1 raw inferential beta */}
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '10px 0' }}>
                <span style={{ fontSize: 12, color: '#8c8c8f' }}>Effect size (standardized β)</span>
                <span style={{ fontSize: 13, color: '#d2d2d7', ...MONO }}>{l2BetaDisplay}</span>
              </div>
            </div>

            {/* Interpretation callout */}
            <p
              style={{
                fontSize: 13,
                color: '#d2d2d7',
                lineHeight: 1.6,
                margin: 0,
                padding: '12px 14px',
                background: '#1a1a1c',
                borderRadius: 8,
                borderLeft: `2px solid ${strengthColor}40`,
              }}
            >
              {l2Interpretation}
            </p>

            {/* ── L2 Model Details (collapsed) ──────────────────────────── */}
            <div style={{ marginTop: 20, borderTop: '1px solid #1c1c1e', paddingTop: 12 }}>
              <button
                type="button"
                onClick={() => setModelDetailsOpen((open) => !open)}
                style={{
                  background: 'none',
                  border: 'none',
                  padding: 0,
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  gap: 6,
                  color: '#48484a',
                  fontSize: 11,
                  fontWeight: 600,
                  letterSpacing: '0.08em',
                  textTransform: 'uppercase',
                }}
              >
                <span
                  style={{
                    fontSize: 8,
                    display: 'inline-block',
                    transform: modelDetailsOpen ? 'rotate(90deg)' : 'rotate(0deg)',
                    transition: 'transform 0.15s ease',
                  }}
                >
                  &#9654;
                </span>
                Model Details
              </button>
              {modelDetailsOpen && (
                <div style={{ marginTop: 10 }}>
                  {([
                    { label: 'Model', value: l2ModelName, mono: false },
                    { label: 'Predictor', value: group.focalSignal, mono: true },
                    { label: 'Outcome', value: group.target, mono: true },
                    { label: 'Standardized coefficient (β)', value: l2BetaDisplay, mono: true },
                    { label: 'Strength rule', value: l2StrengthRule, mono: false },
                    ...(group.support.focalRank !== null
                      ? [{ label: 'Rank (by |β|)', value: `${group.support.focalRank} of ${l2TotalPredictors}`, mono: true }]
                      : []),
                  ] as { label: string; value: string; mono: boolean }[]).map(({ label, value, mono }) => (
                    <div
                      key={label}
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        padding: '6px 0',
                        borderBottom: '1px solid #161618',
                        gap: 12,
                      }}
                    >
                      <span style={{ fontSize: 11, color: '#6e6e73', flexShrink: 0 }}>{label}</span>
                      <span style={{ fontSize: 12, color: '#8c8c8f', textAlign: 'right', ...(mono ? MONO : {}) }}>{value}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ── Technical Details — L1 inferential outputs only, hidden on L2 tab ── */}
        {activeTab === 'l1' && (
          <div style={{ marginTop: 20, borderTop: '1px solid #1c1c1e', paddingTop: 12 }}>
            <button
              type="button"
              onClick={() => setTechOpen((open) => !open)}
              style={{
                background: 'none',
                border: 'none',
                padding: 0,
                cursor: 'pointer',
                display: 'flex',
                alignItems: 'center',
                gap: 6,
                color: '#48484a',
                fontSize: 11,
                fontWeight: 600,
                letterSpacing: '0.08em',
                textTransform: 'uppercase',
              }}
            >
              <span
                style={{
                  fontSize: 8,
                  display: 'inline-block',
                  transform: techOpen ? 'rotate(90deg)' : 'rotate(0deg)',
                  transition: 'transform 0.15s ease',
                }}
              >
                &#9654;
              </span>
              Technical Details
            </button>
            {techOpen && (
              <div style={{ marginTop: 10 }}>
                {l1TechRows.map(({ label, value, mono }) => (
                  <div
                    key={label}
                    style={{
                      display: 'flex',
                      justifyContent: 'space-between',
                      alignItems: 'center',
                      padding: '6px 0',
                      borderBottom: '1px solid #161618',
                    }}
                  >
                    <span style={{ fontSize: 11, color: '#6e6e73' }}>{label}</span>
                    <span style={{ fontSize: 12, color: '#8c8c8f', ...(mono ? MONO : {}) }}>{value}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

interface FindingsBlockProps {
  data: FindingsData;
  anchorRanks: AnchorRankRow[];
  anchorStability: AnchorStabilitySummaryRow[];
}

export default function FindingsBlock({ data, anchorStability }: FindingsBlockProps) {
  const [modalState, setModalState] = useState<ModalState>(null);
  const [hoveredButtonId, setHoveredButtonId] = useState<string | null>(null);

  return (
    <>
      <section
        id="phase2-findings"
      style={{
        background: '#000000',
        minHeight: 'calc(100vh - 52px)',
        padding: '64px 24px',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div style={{ maxWidth: 1200, width: '100%' }}>

        {/* Header */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <p style={{ fontSize: 11, letterSpacing: '0.3em', textTransform: 'uppercase', color: '#BFC7D5', margin: '0 0 14px' }}>
            Phase 2 Findings
          </p>
          <h3 style={{ fontSize: 'clamp(1.5rem, 2.8vw, 2rem)', fontWeight: 600, letterSpacing: '-0.02em', color: '#F5F7FA', margin: '0 0 12px' }}>
            Three tests. Three different conclusions.
          </h3>
          <p style={{ fontSize: 14, color: '#C7CFDB', margin: '0 auto', maxWidth: 600, lineHeight: 1.6 }}>
            Each hypothesis is summarised first by baseline inference, then by supporting pattern checks.
          </p>
        </div>

        {/* Methodological Transparency & Provenance Banner (O06C.3) */}
        <div
          role="note"
          aria-label="Phase 2 Analytical Provenance and Limitations"
          style={{
            background: 'rgba(255, 214, 10, 0.08)',
            border: '1px solid rgba(255, 214, 10, 0.35)',
            borderRadius: 12,
            padding: '14px 18px',
            marginBottom: 28,
          }}
        >
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginBottom: 6 }}>
            <span style={{ fontSize: 11, fontWeight: 700, color: '#ffd60a', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
              {data.provenance?.methodologyLabel ?? 'Historical Methodology Reproduction — Path A'}
            </span>
            {data.provenance?.phase2RunId && (
              <span style={{ fontSize: 11, color: '#a1a1a6', ...MONO }}>
                Run: {data.provenance.phase2RunId} · Track: {data.provenance.taxonomyTrack}
              </span>
            )}
          </div>
          <p style={{ margin: 0, fontSize: 12, color: '#d1d5db', lineHeight: 1.55 }}>
            Associations reproduce the historical Phase 2 specification on canonical v2 TF-IDF clusters and do not establish causation or prospective predictive validity. Known limitations: lifetime citation leakage, raw patent volume confounding, non-temporal 80/20 validation, recent-year citation censoring, and retrospectively constructed subject taxonomy.
          </p>
        </div>

        {/* Findings table — 4 columns: Hypothesis · L1 Finding · L2 Signal · Analysis */}
        <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
          <thead>
            <tr style={{ borderBottom: '1px solid #2a2a2c' }}>
              {(['Hypothesis', 'Finding', 'Signal', ''] as const).map((heading) => (
                <th
                  key={heading}
                  style={{
                    textAlign: 'left',
                    padding: '10px 16px 10px 12px',
                    fontSize: 10,
                    fontWeight: 700,
                    color: '#BFC7D5',
                    letterSpacing: '0.1em',
                    textTransform: 'uppercase',
                  }}
                >
                  {heading}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.tests.map((group, i) => {
              const br = buildBaselineRead(group);
              const sig = buildSignalStrength(group);

              return (
                <tr
                  key={group.id}
                  style={{
                    borderBottom: i < data.tests.length - 1 ? '1px solid #1a1a1c' : 'none',
                    verticalAlign: 'top',
                  }}
                >
                  {/* Col 1 — Hypothesis: name + statement */}
                  <td
                    style={{
                      padding: '28px 20px 28px 16px',
                      borderLeft: `2px solid ${group.color}40`,
                      width: '28%',
                    }}
                  >
                    <span style={{ fontSize: 15, fontWeight: 700, color: group.color, display: 'block', marginBottom: 8 }}>
                      {group.testName}
                    </span>
                    <span style={{ fontSize: 12, color: '#C7CFDB', lineHeight: 1.65, display: 'block' }}>
                      {TEST_DESCRIPTIONS[group.testName] ?? ''}
                    </span>
                  </td>

                  {/* Col 2 — L1 Finding: verbal inference + β·CI (no confidence badge) */}
                  <td style={{ padding: '28px 20px', width: '32%' }}>
                    <span
                      style={{
                        fontSize: 14,
                        fontWeight: 600,
                        color: '#E6EBF2',
                        display: 'block',
                        marginBottom: 6,
                      }}
                    >
                      {br.verbal}
                    </span>
                    <span
                      style={{
                        fontSize: 12,
                        color: '#D8DEE8',
                        display: 'block',
                        letterSpacing: '0.02em', // slight spacing to aid readability
                        opacity: 0.98,
                        ...MONO,
                      }}
                    >
                      {br.numeric}
                    </span>
                  </td>

                  {/* Col 3 — L2 Signal: one label from standardised coefficient + rank, with hover tooltip */}
                  <td style={{ padding: '28px 20px', width: '16%', verticalAlign: 'middle', overflow: 'visible' }}>
                    <SignalLabel label={sig.label} color={sig.color} />
                  </td>

                  {/* Col 4 — Analysis link */}
                  <td style={{ padding: '28px 16px 28px 0', whiteSpace: 'nowrap', verticalAlign: 'middle', textAlign: 'right' }}>
                    <button
                      type="button"
                      onClick={() => setModalState(group)}
                      onMouseEnter={() => setHoveredButtonId(group.id)}
                      onMouseLeave={() => setHoveredButtonId(null)}
                      style={{
                        background: 'none',
                        border: 'none',
                        padding: 0,
                        color: hoveredButtonId === group.id ? '#F5F7FA' : '#D8DEE8',
                        fontSize: 13,
                        cursor: 'pointer',
                        letterSpacing: '0.01em',
                        transition: 'color 0.15s ease',
                      }}
                    >
                      View analysis&nbsp;&rarr;
                    </button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        {/* L2-regularisation note */}
        <div style={{ marginTop: 24, paddingTop: 16, borderTop: '1px solid #2a2a2c' }}>
          <p style={{ fontSize: 11, fontWeight: 600, color: '#E6EBF2', margin: '0 0 4px' }}>
            Why use L2-regularized models?
          </p>
          <p style={{ fontSize: 12, color: '#C7CFDB', margin: 0, lineHeight: 1.6, maxWidth: 780 }}>
            L2-regularized models are used to test signal strength more stably when early-stage features overlap. In simple terms, they reduce distortion from multicollinearity so stronger signals can be assessed more reliably.
          </p>
        </div>

      </div>

      {modalState ? <AnalysisModal group={modalState} onClose={() => setModalState(null)} /> : null}
      </section>

      {/* Anchor stability — standalone section */}
      <AnchorStabilitySection
        rows={anchorStability}
        anchorFailures={data.provenance?.anchorFailures}
      />
    </>
  );
}

