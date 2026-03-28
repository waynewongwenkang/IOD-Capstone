/**
 * @file Phase2Section.tsx
 * @description Phase 2 landing section — Drivers of Sustained Growth.
 * Covers growth labelling, early-stage feature extraction, three-model architecture,
 * and the Technology Trilemma conclusion.
 *
 * @module pages
 * @inputs
 * - lib/phase2-service.getPhase2Summary() — live Phase 2 summary
 *   (phase2_features_complete.parquet, model CSVs, hypothesis tests)
 * @outputs JSX Phase 2 section with id="phase2"
 *
 * @assumptions
 * - Phase 2 is complete
 * - Early observation window = relative years 0–2 (3 years) per cluster
 *   (distinct from EARLY_WINDOW_YEARS = 5, which is used in Phase 3 scoring)
 * - Labels derived from late-window mean (years 3–10) vs early mean — no fixed thresholds
 * - No future information is permitted (leakage prevention)
 */

import React from 'react';

import FindingsBlock from '@/app/components/phases/Phase2/FindingsBlock';
// SupportingInsightsBlock removed from Phase 2 page per request
import FeatureEngineeringDashboard from '@/app/components/phases/Phase2/FeatureEngineeringDashboard';
import Phase2DatasetSection from '@/app/components/pages/Phase2DatasetSection';
import { getFindingsData, getSupportingInsightsData } from '@/lib/phase2-findings-service';
import { getPhase2Summary } from '@/lib/phase2-service';
import FeatureFormulaPopup from '@/app/components/ui/FeatureFormulaPopup.client';

  // NOTE: Phase 2 notebook-grounded features — keep aligned with notebook schema
  const FEATURES = [
    {
      step: '01',
      title: 'Early cluster size',
      variable: 'early_scale',
      definition: 'Captures how large the cluster is within its first three years.',
      rationale:
        'A larger early footprint may reflect broader experimentation, stronger initial adoption, or faster early take-up.',
      signal:
        'Early breadth of activity — whether the cluster begins with enough volume to suggest meaningful initial take-up.',
      construction: 'Log-transform the total number of patents observed in Relative Years 0–2.',
      formula: 'early_scale = log(1 + total patents in Years 0–2)',
      accent: '#ffb86b', // muted amber
      icon: 'layers',
    },
    {
      step: '02',
      title: 'Early growth rate',
      variable: 'early_growth_slope',
      definition: 'Measures the linear trend in yearly patent counts across the first three years.',
      rationale:
        'This distinguishes clusters that are actively expanding early from those that are merely large at a single point in time.',
      signal: 'Early directional momentum — whether the cluster is already trending upward during its first three years.',
      construction: 'Estimate the slope across yearly patent counts in Relative Years 0, 1, and 2.',
      formula: 'early_growth_slope = slope(count_t), for t = 0,1,2',
      accent: '#7bd389', // muted green
      icon: 'trend',
    },
    {
      step: '03',
      title: 'Growth acceleration',
      variable: 'early_acceleration',
      definition: 'Captures whether cluster growth is speeding up or slowing down within the early window.',
      rationale: 'Acceleration reveals momentum dynamics that simple size or slope alone may miss.',
      construction:
        'Measure the change between consecutive yearly growth increments across Relative Years 0–2.',
      signal: 'Change in momentum — whether growth is intensifying or fading even at a very early stage.',
      formula:
        'growth_1 = count_1 - count_0\ngrowth_2 = count_2 - count_1\nearly_acceleration = growth_2 - growth_1',
      accent: '#7fb7ff', // muted blue
      icon: 'flash',
    },
    {
      step: '04',
      title: 'Growth volatility',
      variable: 'early_volatility',
      definition: 'Measures how uneven or unstable yearly patent counts are across the first three years.',
      rationale:
        'Clusters with similar totals may still differ sharply in stability, regularity, and predictability.',
      signal: 'Stability of emergence — whether early activity is steady and repeatable or uneven and erratic.',
      construction: 'Compute the standard deviation of yearly patent counts in Relative Years 0–2.',
      formula: 'early_volatility = sd(count_0, count_1, count_2)',
      accent: '#ffd57a', // muted gold
      icon: 'zigzag',
    },
    {
      step: '05',
      title: 'Early patent quality (z-score)',
      variable: 'early_quality_z',
      definition: "Measures whether the cluster’s early patents are cited above or below their cohort baseline.",
      rationale:
        'This adds an early signal of technological influence or technical quality beyond raw patent volume.',
      signal: 'Early technological influence — whether the cluster’s patents appear more impactful than their cohort baseline.',
      construction:
        'Compute cohort-normalized patent-level citation scores, then average them across patents in the early window.',
      formula:
        'citation_z = normalized citation score by cohort\nearly_quality_z = mean(citation_z)\nfor patents in Years 0–2',
      accent: '#7ad0e6', // muted cyan/steel
      icon: 'star',
    },
  ] as const;

/**
 * Phase2Section
 *
 * Async Server Component. Loads Phase 2 summary via getPhase2Summary().
 * Displays methodology, three-model architecture, live label distribution,
 * and the Grand Conclusion (Technology Trilemma).
 *
 * Falls back gracefully when phase2_summary.json is not yet available.
 *
 * @returns {Promise<JSX.Element>}
 */

/** Themed SVG icon per feature variable — top-right accent anchor on feature cards. */
function FeatureIcon({ variable, accent }: { variable: string; accent: string }) {
  if (variable === 'early_scale') return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="3" y="14.5" width="18" height="2.5" rx="1.25" fill={accent} opacity="0.9" />
      <rect x="3" y="10"   width="13" height="2.5" rx="1.25" fill={accent} opacity="0.55" />
      <rect x="3" y="5.5"  width="8"  height="2.5" rx="1.25" fill={accent} opacity="0.3" />
    </svg>
  );
  if (variable === 'early_growth_slope') return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <polyline points="3,18 8,11 13,14 21,5"  stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <polyline points="16,5 21,5 21,10"        stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
  if (variable === 'early_acceleration') return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M13 2L4 14h7l-1 8 9-12h-7l2-8z" stroke={accent} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
  if (variable === 'early_volatility') return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <polyline points="2,12 5.5,6 9.5,16 13.5,8 17.5,14 22,10" stroke={accent} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
  if (variable === 'early_quality_z') return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M12 2l2.4 6.5H21l-5.4 4 2 6.5L12 15l-5.6 4 2-6.5L3 8.5h6.6L12 2z" fill={accent} opacity="0.85" />
    </svg>
  );
  return null;
}

export default async function Phase2Section() {
  const [phase2Result, findingsData, supportingData] = await Promise.all([
    getPhase2Summary(),
    getFindingsData(),
    getSupportingInsightsData(),
  ]);
  const summary = phase2Result.success ? phase2Result.data : null;

  const totalClusters = summary?.totalClusters ?? null;
  const sustainedCount = summary?.sustainedCount ?? null;
  const notSustainedCount = summary?.notSustainedCount ?? null;
  const survivalRate =
    totalClusters && sustainedCount
      ? ((sustainedCount / totalClusters) * 100).toFixed(1) + '%'
      : null;

  return (
    <div id="phase2" style={{ background: '#000000' }}>
      {/* ── HERO PANEL ── */}
      <div
        style={{
          minHeight: 'calc(100vh - 52px)',
          padding: '48px 24px',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          textAlign: 'center',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'radial-gradient(ellipse 70% 50% at 50% 100%, rgba(255,214,10,0.06) 0%, transparent 70%)',
            pointerEvents: 'none',
          }}
        />

        <div style={{ position: 'relative', zIndex: 10, maxWidth: '1200px' }}>
          <span
            style={{
              display: 'inline-block',
              background: 'rgba(48,209,88,0.15)',
              color: '#30d158',
              borderRadius: '980px',
              padding: '5px 16px',
              fontSize: '12px',
              fontWeight: 600,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              marginBottom: '24px',
            }}
          >
            PHASE 2 · COMPLETED
          </span>

          <h2
            style={{
              fontSize: 'clamp(2.2rem, 7vw, 5rem)',
              fontWeight: 600,
              letterSpacing: '-0.025em',
              lineHeight: 1.05,
              color: '#f5f5f7',
              marginBottom: '16px',
            }}
          >
            Visual intuition
            <br />
            <span style={{ color: '#ffd60a' }}>from early signals</span>
          </h2>

          <p
            style={{
              fontSize: 'clamp(0.95rem, 1.5vw, 1.05rem)',
              fontWeight: 300,
              lineHeight: 1.5,
              color: '#a1a1a6',
              maxWidth: '560px',
              margin: '0 auto 28px',
              fontStyle: 'italic',
            }}
          >
            Explore interpretable early signals and guided lenses that highlight patterns associated with longer-term growth.
          </p>

          <p
            style={{
              fontSize: 'clamp(1rem, 1.9vw, 1.15rem)',
              fontWeight: 300,
              lineHeight: 1.75,
              color: '#a1a1a6',
              maxWidth: '560px',
              margin: '0 auto 40px',
              textWrap: 'balance',
            }}
          >
            We identify which early signals determine whether a technology cluster will sustain
            growth over time.
            <br />
            <br />
            Using signals from the first 3 years, we evaluate their ability to predict long-term
            success across multiple time horizons.
          </p>

          {/* ── Three compact framing cards ── */}
          <p
            style={{
              fontSize: '11px',
              fontWeight: 500,
              color: '#6e6e73',
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              textAlign: 'center',
              marginBottom: '16px',
            }}
          >
            How the model works
          </p>
          <div style={{ display: 'flex', justifyContent: 'center', gap: '16px', flexWrap: 'wrap' }}>
            {([
              { label: 'Unit of Analysis', value: 'Technology cluster', accent: '#ffd60a' },
              { label: 'Signals Measured (Years 0–2)', value: 'Relative Years 0–2', accent: '#2997FF' },
              { label: 'Growth Evaluated (Years 3–10)', value: 'Relative Years 3–10', accent: '#30D158' },
            ] as const).map(({ label, value, accent }) => (
              <div
                key={label}
                style={{
                  background: 'rgba(28,28,30,0.7)',
                  border: `1px solid ${accent}33`,
                  borderRadius: '14px',
                  padding: '16px 28px',
                  minWidth: '200px',
                  textAlign: 'center',
                }}
              >
                <div style={{ fontSize: '11px', fontWeight: 600, color: accent, letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '6px' }}>
                  {label}
                </div>
                <div style={{ fontSize: '15px', fontWeight: 500, color: '#f5f5f7' }}>{value}</div>
              </div>
            ))}
          </div>

          {/* ── Bridging footer ── */}
          <p
            style={{
              marginTop: '28px',
              fontSize: '13px',
              fontWeight: 400,
              color: '#6e6e73',
              letterSpacing: '0.01em',
              lineHeight: 1.6,
            }}
          >
            Early-stage signals are tested against long-term outcomes to identify which factors consistently drive sustained growth.
          </p>

          <p
            style={{
              marginTop: '16px',
              fontSize: '12px',
              fontWeight: 400,
              color: '#48484a',
              letterSpacing: '0.01em',
              lineHeight: 1.5,
            }}
          >
            Scroll to explore key drivers and their stability over time
          </p>
        </div>
      </div>

      {/* ── DATASET & LABEL CONSTRUCTION (subsection; separate from hero) ── */}
      <Phase2DatasetSection />

      {/* ── FEATURE CARDS ── */}
      <section id="phase2-early-features" style={{ background: '#000000' }}>
        <div style={{ maxWidth: 1200, width: '100%', margin: '0 auto', padding: '48px 24px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>

          {/* Eyebrow */}
          <p style={{ fontSize: '11px', letterSpacing: '0.3em', textTransform: 'uppercase', color: '#BFC7D5', textAlign: 'center', marginBottom: '12px' }}>
            Early-Stage Features
          </p>

          {/* Title */}
          <h3 style={{ fontSize: 'clamp(1.7rem, 3.5vw, 2.4rem)', fontWeight: 600, letterSpacing: '-0.02em', color: '#f5f5f7', textAlign: 'center', margin: '0 0 10px' }}>
            Five early signals. One consistent window.
          </h3>

          {/* Subtitle */}
          <p style={{ fontSize: '15px', color: '#C7CFDB', textAlign: 'center', margin: '0 0 22px', lineHeight: 1.55, maxWidth: 620 }}>
            Phase 2 uses five features from{' '}
            <span style={{ color: '#E6EBF2', fontWeight: 500 }}>Relative Years 0–2</span>{' '}
            to describe each cluster before later outcomes are observed.
          </p>

          {/* Compact metadata row — single lightweight bar */}
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 16, marginBottom: 36, fontSize: 12, color: '#BFC7D5', background: 'rgba(17,17,19,0.7)', borderRadius: 8, padding: '5px 14px', border: '1px solid rgba(255,255,255,0.07)' }}>
            <span><span style={{ color: '#E6EBF2', fontWeight: 600 }}>Window</span>{' · Relative Years 0–2'}</span>
            <span style={{ width: 1, height: 10, background: '#3a3a3c', display: 'inline-block', verticalAlign: 'middle' }} />
            <span><span style={{ color: '#E6EBF2', fontWeight: 600 }}>Rule</span>{' · Measured before future outcomes'}</span>
          </div>

          {/* 5-card single row — wraps responsively on small screens */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(180px, 1fr))', gap: 18, width: '100%', alignItems: 'stretch' }}>
            {FEATURES.map((f) => {
              const capturesMap: Record<string, string> = {
                early_scale:        "the cluster’s total patent volume in Relative Years 0–2",
                early_growth_slope: "whether patent counts rise, fall, or stay flat across Relative Years 0–2",
                early_acceleration: "whether year-to-year growth is strengthening or weakening within Relative Years 0–2",
                early_volatility:   "how stable or uneven patent counts are across Relative Years 0–2",
                early_quality_z:    "Measures whether early patents are cited above or below expectation, adjusted to minimise time effects when comparing across different timelines.",
              };
              const whyMap: Record<string, string> = {
                early_scale:        "shows how much early activity the cluster has already built up",
                early_growth_slope: "shows whether activity is building over time, not just starting high",
                early_acceleration: "two clusters may both grow, but one may be building momentum while the other is flattening",
                early_volatility:   "helps distinguish steady emergence from erratic early activity",
                early_quality_z:    "Adds a quality signal beyond raw patent count.",
              };
              const captures = capturesMap[f.variable] ?? '';
              const why      = whyMap[f.variable] ?? '';

              return (
                <article
                  key={f.variable}
                  style={{
                    background:    '#1c1c1e',
                    borderRadius:  14,
                    padding:       '18px 16px 20px',
                    display:       'flex',
                    flexDirection: 'column',
                    minHeight:     224,
                    boxSizing:     'border-box',
                    position:      'relative',
                    border:        '1px solid #2a2a2c',
                  }}
                >
                  {/* Top-right accent icon (kept visual) */}
                  <div style={{ position: 'absolute', top: 14, right: 14, opacity: 0.75 }}>
                    <FeatureIcon variable={f.variable} accent={f.accent} />
                  </div>

                  {/* Formula popup trigger (subtle, overlays top-right) */}
                  <FeatureFormulaPopup featureKey={f.variable} featureTitle={f.title} />

                  {/* Badge + Title */}
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, paddingRight: 28, marginBottom: 12 }}>
                    <div style={{ minWidth: 26, height: 26, borderRadius: 7, background: 'rgba(0,0,0,0.28)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1, border: `1px solid ${f.accent}40` }}>
                      <span style={{ fontSize: 10, fontWeight: 700, color: f.accent, lineHeight: 1 }}>{f.step}</span>
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 14, fontWeight: 700, color: '#E6EBF2', lineHeight: 1.3 }}>{f.title}</div>
                      <div style={{ fontFamily: "'SF Mono', 'JetBrains Mono', monospace", fontSize: 11, color: '#BFC7D5', marginTop: 5, letterSpacing: '0.01em' }}>{f.variable}</div>
                    </div>
                  </div>

                  {/* Divider */}
                  <div style={{ height: 1, background: 'rgba(255,255,255,0.04)', marginBottom: 12 }} />

                  {/* Captures */}
                  <div style={{ marginBottom: 10 }}>
                    <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase' as const, letterSpacing: '0.12em', color: '#BFC7D5', marginBottom: 3 }}>Captures</div>
                    <div style={{ fontSize: 13, color: '#C7CFDB', lineHeight: 1.4 }}>{captures}</div>
                  </div>

                  {/* Why it matters */}
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase' as const, letterSpacing: '0.12em', color: '#BFC7D5', marginBottom: 3 }}>Why it matters</div>
                    <div style={{ fontSize: 13, color: '#C7CFDB', lineHeight: 1.4 }}>{why}</div>
                  </div>

                </article>
              );
            })}
          </div>

        </div>
      </section>

            {/* ── FEATURE ENGINEERING DASHBOARD ── */}
      <FeatureEngineeringDashboard features={summary?.features ?? []} />

      {/* ── PHASE 2 DESIGN — combined outcomes + hypotheses, fixed canvas ── */}
      {/*
       * Notebook mappings (LOCKED):
       *   H1 Momentum : early_growth_slope  → sustained_growth
       *   H2 Scale    : early_scale         → Y_total_impact
       *   H3 Quality  : early_quality_z     → Y_avg_quality
       */}
      <div
        id="phase2-later-outcomes"
        style={{
          background: '#000000',
          minHeight: 'calc(100vh - 52px)',
          padding: '48px 24px',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <div style={{ maxWidth: '1200px', margin: '0 auto', width: '100%', display: 'flex', flexDirection: 'column', gap: '28px' }}>

          {/* A. Header block */}
          <div style={{ textAlign: 'center' }}>
            <p style={{ fontSize: '11px', letterSpacing: '0.3em', textTransform: 'uppercase', color: '#BFC7D5', margin: '0 0 16px' }}>
              PHASE 2 DESIGN
            </p>
            <h3 style={{ fontSize: 'clamp(1.5rem, 2.8vw, 2rem)', fontWeight: 600, letterSpacing: '-0.02em', color: '#F5F7FA', margin: '0 0 14px' }}>
              Phase 2 tests whether early signals predict three later outcomes{' '}
              <span style={{ fontSize: '0.55em', fontWeight: 400, color: '#BFC7D5', letterSpacing: '0.01em', verticalAlign: 'middle' }}>
                (Anchor 1976)
              </span>
            </h3>
            <p style={{ fontSize: '14px', color: '#C7CFDB', margin: '0 auto', maxWidth: '580px', lineHeight: 1.6 }}>
              Early-stage features from Years 0–2 are tested against three later outcomes: sustained growth, total impact, and future quality.
            </p>
          </div>

          {/* Method Overview label */}
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 12 }}>
            <p style={{ fontSize: '15px', fontWeight: 600, color: '#E6EBF2', margin: '0', letterSpacing: '-0.01em' }}>Method Overview</p>
          </div>

          {/* ── STRUCTURED METHODOLOGY BAND (full-width row with 3 numbered columns) ── */}
          <div style={{ width: '100%', background: '#000000', borderTop: '1px solid #2a2a2c', padding: '14px 0 12px', boxSizing: 'border-box' }}>
            <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 24px', boxSizing: 'border-box' }}>
              <div style={{ display: 'flex', gap: 0, alignItems: 'stretch', justifyContent: 'space-between', flexWrap: 'wrap' }}>
                {/* Column 1 — Motivation */}
                <div style={{ flex: '1 1 0', minWidth: 220, padding: '0 20px 0 0' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#BFC7D5', margin: '0 0 10px', letterSpacing: '0.01em' }}>1 — Motivation from signal explorer</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, color: '#C7CFDB', fontSize: 13, lineHeight: 1.5 }}>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                      <span style={{ width: 8, height: 8, borderRadius: 8, background: '#22c55e', marginTop: 6, flex: '0 0 auto' }} />
                      <div>Early growth rate does not clearly separate sustained vs short-lived clusters</div>
                    </div>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                      <span style={{ width: 8, height: 8, borderRadius: 8, background: '#f59e0b', marginTop: 6, flex: '0 0 auto' }} />
                      <div>Larger early scale appears associated with higher long-term impact</div>
                    </div>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                      <span style={{ width: 8, height: 8, borderRadius: 8, background: '#38bdf8', marginTop: 6, flex: '0 0 auto' }} />
                      <div>Stronger early quality appears associated with higher future quality</div>
                    </div>
                  </div>
                </div>

                {/* Column 2 — Evaluation approach */}
                <div style={{ flex: '1 1 0', minWidth: 220, padding: '0 20px', borderLeft: '1px solid rgba(255,255,255,0.10)', borderRight: '1px solid rgba(255,255,255,0.10)' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#BFC7D5', margin: '0 0 10px', letterSpacing: '0.01em' }}>2 — Evaluation method</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, color: '#C7CFDB', fontSize: 13, lineHeight: 1.5 }}>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#BFC7D5', minWidth: 18 }}>1</div>
                      <div>Each baseline model includes all predictors, while focusing on one focal signal</div>
                    </div>
                    <div style={{ display: 'flex', gap: 10, alignItems: 'flex-start' }}>
                      <div style={{ fontSize: 12, fontWeight: 700, color: '#BFC7D5', minWidth: 18 }}>2</div>
                      <div>Supporting diagnostics assess effect strength and model reliability</div>
                    </div>
                  </div>
                </div>

                {/* Column 3 — Baseline model inputs */}
                <div style={{ flex: '1 1 0', minWidth: 220, padding: '0 0 0 20px' }}>
                  <div style={{ fontSize: 12, fontWeight: 700, color: '#BFC7D5', margin: '0 0 10px', letterSpacing: '0.01em' }}>3 — Baseline model inputs</div>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 6, color: '#C7CFDB', fontSize: 13, lineHeight: 1.5 }}>
                    <div style={{ fontFamily: "'SF Mono', 'JetBrains Mono', monospace", color: '#c8c8d0' }}>early_scale</div>
                    <div style={{ fontFamily: "'SF Mono', 'JetBrains Mono', monospace", color: '#c8c8d0' }}>early_growth_slope</div>
                    <div style={{ fontFamily: "'SF Mono', 'JetBrains Mono', monospace", color: '#c8c8d0' }}>early_acceleration</div>
                    <div style={{ fontFamily: "'SF Mono', 'JetBrains Mono', monospace", color: '#c8c8d0' }}>early_volatility</div>
                    <div style={{ fontFamily: "'SF Mono', 'JetBrains Mono', monospace", color: '#c8c8d0' }}>early_quality_z</div>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* C. Outcome definitions strip */}
          <div>
            <p style={{ fontSize: '12px', fontWeight: 700, color: '#BFC7D5', margin: '0 0 12px', letterSpacing: '0.05em', textTransform: 'uppercase' }}>
              Outcome definitions
            </p>
            <div style={{ display: 'flex', gap: 0, borderTop: '1px solid #2a2a2c', borderBottom: '1px solid #2a2a2c' }}>
              {([
                { label: 'Sustained growth', field: 'sustained_growth', desc: 'Whether the cluster continues to grow in the later window.' },
                { label: 'Total impact', field: 'Y_total_impact', desc: 'Total later impact accumulated by the cluster.' },
                { label: 'Future quality', field: 'Y_avg_quality', desc: 'Average later quality of patents in the cluster.' },
              ] as { label: string; field: string; desc: string }[]).map((item, i) => (
                <div key={item.field} style={{ flex: '1 1 0', padding: '14px 16px', borderLeft: i === 0 ? 'none' : '1px solid #2a2a2c' }}>
                  <div style={{ fontSize: 13, fontWeight: 600, color: '#E6EBF2', marginBottom: 3 }}>{item.label}</div>
                  <div style={{ fontFamily: "'SF Mono', 'JetBrains Mono', monospace", fontSize: 11, color: '#BFC7D5', marginBottom: 6 }}>{item.field}</div>
                  <div style={{ fontSize: 12, color: '#C7CFDB', lineHeight: 1.5 }}>{item.desc}</div>
                </div>
              ))}
            </div>
          </div>

          {/* B. Test Design table */}
          <div>
            <p style={{ fontSize: '15px', fontWeight: 600, color: '#E6EBF2', margin: '0 0 14px', letterSpacing: '-0.01em' }}>
              Test Design
            </p>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
              <thead>
                <tr style={{ borderBottom: '1px solid #2a2a2c' }}>
                  <th style={{ textAlign: 'left', padding: '8px 12px', fontSize: 11, fontWeight: 600, color: '#BFC7D5', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Test</th>
                  <th style={{ textAlign: 'left', padding: '8px 12px', fontSize: 11, fontWeight: 600, color: '#BFC7D5', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Why this is tested</th>
                  <th style={{ textAlign: 'left', padding: '8px 12px', fontSize: 11, fontWeight: 600, color: '#BFC7D5', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Focal signal</th>
                  <th style={{ textAlign: 'left', padding: '8px 12px', fontSize: 11, fontWeight: 600, color: '#BFC7D5', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Target</th>
                  <th style={{ textAlign: 'left', padding: '8px 12px', fontSize: 11, fontWeight: 600, color: '#BFC7D5', textTransform: 'uppercase', letterSpacing: '0.08em' }}>Baseline model</th>
                </tr>
              </thead>
              <tbody>
                <tr style={{ borderBottom: '1px solid #1c1c1e', borderLeft: '2px solid rgba(34,197,94,0.5)' }}>
                  <td style={{ padding: '18px 12px', whiteSpace: 'nowrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 24, height: 24, borderRadius: 6, background: 'rgba(34,197,94,0.08)', flexShrink: 0 }}>
                        <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><polyline points="1,9 4,5 7,7 11,2" stroke="#22c55e" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/></svg>
                      </span>
                      <span style={{ color: '#22c55e', fontWeight: 600, fontSize: 13 }}>Growth vs survival</span>
                    </div>
                  </td>
                  <td style={{ padding: '18px 12px', fontSize: 12, color: '#C7CFDB', lineHeight: 1.6, maxWidth: 340 }}>Clusters with sustained and short-lived outcomes appear mixed in the signal explorer, so early growth rate may not clearly separate the two groups.</td>
                  <td style={{ padding: '18px 12px', fontFamily: "'SF Mono', 'JetBrains Mono', monospace", fontSize: 12, color: '#C7CFDB', whiteSpace: 'nowrap' }}>early_growth_slope</td>
                  <td style={{ padding: '18px 12px', whiteSpace: 'nowrap' }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#E6EBF2', marginBottom: 3 }}>Sustained growth</div>
                    <div style={{ fontFamily: "'SF Mono', 'JetBrains Mono', monospace", fontSize: 11, color: '#BFC7D5' }}>sustained_growth</div>
                  </td>
                  <td style={{ padding: '18px 12px', fontSize: 12, color: '#C7CFDB' }}>Logit</td>
                </tr>
                <tr style={{ borderBottom: '1px solid #1c1c1e', borderLeft: '2px solid rgba(245,158,11,0.5)' }}>
                  <td style={{ padding: '18px 12px', whiteSpace: 'nowrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 24, height: 24, borderRadius: 6, background: 'rgba(245,158,11,0.08)', flexShrink: 0 }}>
                        <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><rect x="1" y="7" width="3" height="4" rx="0.5" fill="#f59e0b" opacity="0.5"/><rect x="4.5" y="4" width="3" height="7" rx="0.5" fill="#f59e0b" opacity="0.7"/><rect x="8" y="1" width="3" height="10" rx="0.5" fill="#f59e0b"/></svg>
                      </span>
                      <span style={{ color: '#f59e0b', fontWeight: 600, fontSize: 13 }}>Scale vs impact</span>
                    </div>
                  </td>
                  <td style={{ padding: '18px 12px', fontSize: 12, color: '#C7CFDB', lineHeight: 1.6, maxWidth: 340 }}>The signal explorer suggests that larger early cluster size is associated with higher long-term total impact.</td>
                  <td style={{ padding: '18px 12px', fontFamily: "'SF Mono', 'JetBrains Mono', monospace", fontSize: 12, color: '#C7CFDB', whiteSpace: 'nowrap' }}>early_scale</td>
                  <td style={{ padding: '18px 12px', whiteSpace: 'nowrap' }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#E6EBF2', marginBottom: 3 }}>Total impact</div>
                    <div style={{ fontFamily: "'SF Mono', 'JetBrains Mono', monospace", fontSize: 11, color: '#BFC7D5' }}>Y_total_impact</div>
                  </td>
                  <td style={{ padding: '18px 12px', fontSize: 12, color: '#C7CFDB' }}>OLS</td>
                </tr>
                <tr style={{ borderLeft: '2px solid rgba(56,189,248,0.5)' }}>
                  <td style={{ padding: '18px 12px', whiteSpace: 'nowrap' }}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                      <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 24, height: 24, borderRadius: 6, background: 'rgba(56,189,248,0.08)', flexShrink: 0 }}>
                        <svg width="12" height="12" viewBox="0 0 12 12" fill="none"><path d="M6 1L7.2 4.5H11L8.1 6.7L9.2 10.2L6 8.1L2.8 10.2L3.9 6.7L1 4.5H4.8Z" stroke="#38bdf8" strokeWidth="1.2" strokeLinejoin="round" fill="none"/></svg>
                      </span>
                      <span style={{ color: '#38bdf8', fontWeight: 600, fontSize: 13 }}>Quality vs future quality</span>
                    </div>
                  </td>
                  <td style={{ padding: '18px 12px', fontSize: 12, color: '#C7CFDB', lineHeight: 1.6, maxWidth: 340 }}>The signal explorer suggests that stronger early quality is associated with higher long-term average quality.</td>
                  <td style={{ padding: '18px 12px', fontFamily: "'SF Mono', 'JetBrains Mono', monospace", fontSize: 12, color: '#C7CFDB', whiteSpace: 'nowrap' }}>early_quality_z</td>
                  <td style={{ padding: '18px 12px', whiteSpace: 'nowrap' }}>
                    <div style={{ fontSize: 13, fontWeight: 600, color: '#E6EBF2', marginBottom: 3 }}>Future quality</div>
                    <div style={{ fontFamily: "'SF Mono', 'JetBrains Mono', monospace", fontSize: 11, color: '#BFC7D5' }}>Y_avg_quality</div>
                  </td>
                  <td style={{ padding: '18px 12px', fontSize: 12, color: '#C7CFDB' }}>OLS</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Shared Predictors removed — replaced by Baseline model inputs in methodology band */}

        </div>
      </div>
      {/* ── L1 PRIMARY RESULTS ── */}
      <FindingsBlock data={findingsData} anchorRanks={supportingData.anchorRanks} anchorStability={supportingData.anchorStability} />

      {/* Supporting insights section removed from Phase 2 page */}

      {/* Robustness checks removed per request */}
      {/* Phase 2 synthesis section removed per request */}
    </div>
  );
}
