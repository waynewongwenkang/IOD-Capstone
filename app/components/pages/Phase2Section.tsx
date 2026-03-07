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

import HypothesesBlock from '@/app/components/phases/ProjectIntro/HypothesesBlock';
import { getPhase2Summary } from '@/lib/phase2-service';

const FEATURES = [
  {
    name: 'Early Growth Rate',
    def: 'Annual patent count growth over the first 3 years (Relative Years 0–2) of the cluster.',
    icon: '↗',
    iconColor: '#30d158',
  },
  {
    name: 'Growth Volatility',
    def: 'Standard deviation of year-over-year growth within the early window.',
    icon: '±',
    iconColor: '#ffd60a',
  },
  {
    name: 'Initial Cluster Size',
    def: 'Number of patents in year 1 of the cluster — proxy for starting momentum.',
    icon: '#',
    iconColor: '#2997ff',
  },
  {
    name: 'Early Citation Intensity',
    def: 'Forward citations per patent accumulated within a fixed post-publication window.',
    icon: '⟳',
    iconColor: '#2997ff',
  },
  {
    name: 'Citation-Weighted Impact',
    def: 'Sum of (patents × citations) per year, measuring cluster-level influence trajectory.',
    icon: '★',
    iconColor: '#ffd60a',
  },
  {
    name: 'Citation Dispersion',
    def: 'Concentration of citations across patents — high dispersion may signal broad influence.',
    icon: '⊕',
    iconColor: '#30d158',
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
export default async function Phase2Section() {
  const phase2Result = await getPhase2Summary();
  const summary = phase2Result.success ? phase2Result.data : null;

  const totalClusters = summary?.totalClusters ?? null;
  const sustainedCount = summary?.sustainedCount ?? null;
  const notSustainedCount = summary?.notSustainedCount ?? null;
  const survivalRate =
    totalClusters && sustainedCount
      ? ((sustainedCount / totalClusters) * 100).toFixed(1) + '%'
      : null;

  return (
    <section id="phase2" style={{ background: '#000000' }}>
      {/* ── HERO PANEL ── */}
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '80px 24px 60px',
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
              background: 'rgba(255,214,10,0.15)',
              color: '#ffd60a',
              borderRadius: '980px',
              padding: '5px 16px',
              fontSize: '12px',
              fontWeight: 600,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              marginBottom: '24px',
            }}
          >
            Phase 2 · Complete
          </span>

          <h2
            style={{
              fontSize: 'clamp(2.2rem, 7vw, 5rem)',
              fontWeight: 600,
              letterSpacing: '-0.025em',
              lineHeight: 1.05,
              color: '#f5f5f7',
              marginBottom: '24px',
            }}
          >
            Drivers of
            <br />
            <span style={{ color: '#ffd60a' }}>Sustained Growth.</span>
          </h2>

          <p
            style={{
              fontSize: 'clamp(1rem, 2vw, 1.2rem)',
              fontWeight: 300,
              lineHeight: 1.65,
              color: '#a1a1a6',
              maxWidth: '640px',
              margin: '0 auto 40px',
            }}
          >
            Growth outcomes are assigned retrospectively. Six early-stage signals are extracted
            using only the <strong style={{ color: '#f5f5f7', fontWeight: 500 }}>first 3 years</strong> of each technology cluster’s history (Relative Years 0–2).
            An interpretable model then evaluates whether these early signals predict <strong style={{ color: '#f5f5f7', fontWeight: 500 }}>sustained technological growth</strong> in later years.
          </p>

          {/* Leakage prevention badge */}
          <div
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              background: 'rgba(255,69,58,0.1)',
              border: '1px solid rgba(255,69,58,0.25)',
              borderRadius: '10px',
              padding: '10px 20px',
              fontSize: '13px',
              color: '#ff453a',
            }}
          >
            <svg width="14" height="14" viewBox="0 0 14 14" fill="none">
              <circle cx="7" cy="7" r="6" stroke="currentColor" strokeWidth="1.5" />
              <path d="M7 4v3.5M7 10h.01" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            No future data — early observation window strictly limited to <strong style={{ color: '#f5f5f7' }}>Years 0–2</strong>. All features are computed before outcome evaluation to prevent information leakage.
          </div>

          {/* 8-Year Horizon Validation note */}
          <div
            style={{
              marginTop: '24px',
              display: 'inline-flex',
              flexDirection: 'column',
              gap: '6px',
              background: 'rgba(255,214,10,0.08)',
              border: '1px solid rgba(255,214,10,0.2)',
              borderRadius: '10px',
              padding: '14px 20px',
              maxWidth: '560px',
              textAlign: 'left',
            }}
          >
            <span
              style={{
                fontSize: '11px',
                letterSpacing: '0.1em',
                textTransform: 'uppercase',
                color: '#ffd60a',
                fontWeight: 700,
              }}
            >
              8-Year Horizon Validity
            </span>
            <span style={{ fontSize: '13px', color: '#a1a1a6', lineHeight: 1.6 }}>
              Sustained growth is evaluated over an <strong style={{ color: '#f5f5f7' }}>8-year horizon following the early window</strong>. This horizon preserves coverage for modern technology clusters while still capturing meaningful long-term growth dynamics.
            </span>
          </div>
        </div>

          {/* ── HYPOTHESES (moved from Intro) ── */}
          <section className="bg-[#000000] px-6 pb-24 pt-20">
            <div className="mx-auto max-w-5xl">
              <HypothesesBlock />
            </div>
          </section>
      </div>

      {/* ── FEATURE CARDS ── */}
      <div style={{ background: '#1d1d1f', padding: '48px 24px', minHeight: 'calc(100vh - 52px)', display: 'flex', alignItems: 'center' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto', width: '100%' }}>
          <p
            style={{
              fontSize: '11px',
              letterSpacing: '0.3em',
              textTransform: 'uppercase',
              color: '#a1a1a6',
              textAlign: 'center',
              marginBottom: '16px',
            }}
          >
            Early-Stage Features
          </p>
          <h3
            style={{
              fontSize: 'clamp(1.8rem, 4vw, 2.5rem)',
              fontWeight: 600,
              letterSpacing: '-0.02em',
              color: '#f5f5f7',
              textAlign: 'center',
              marginBottom: '12px',
            }}
          >
            Six signals. First three years only.
          </h3>
          <p
            style={{
              fontSize: '15px',
              color: '#a1a1a6',
              textAlign: 'center',
              marginBottom: '48px',
            }}
          >
            All features are computed within the early window. No future information permitted.
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(270px, 1fr))',
              gap: '16px',
            }}
          >
            {FEATURES.map((f) => (
              <div
                key={f.name}
                style={{
                  background: '#2c2c2e',
                  border: '1px solid #3a3a3c',
                  borderRadius: '16px',
                  padding: '28px',
                }}
              >
                <span
                  style={{
                    fontSize: '20px',
                    color: f.iconColor,
                    display: 'block',
                    marginBottom: '12px',
                  }}
                >
                  {f.icon}
                </span>
                <h4
                  style={{
                    fontSize: '15px',
                    fontWeight: 600,
                    color: '#f5f5f7',
                    marginBottom: '8px',
                  }}
                >
                  {f.name}
                </h4>
                <p style={{ fontSize: '13px', color: '#a1a1a6', lineHeight: 1.6 }}>
                  {f.def}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── MODELLING PRINCIPLES ── */}
      <div style={{ background: '#000000', padding: '48px 24px', minHeight: 'calc(100vh - 52px)', display: 'flex', alignItems: 'center' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto', width: '100%' }}>
          <p
            style={{
              fontSize: '11px',
              letterSpacing: '0.3em',
              textTransform: 'uppercase',
              color: '#a1a1a6',
              textAlign: 'center',
              marginBottom: '16px',
            }}
          >
            Modelling
          </p>
          <h3
            style={{
              fontSize: 'clamp(1.8rem, 4vw, 2.5rem)',
              fontWeight: 600,
              letterSpacing: '-0.02em',
              color: '#f5f5f7',
              textAlign: 'center',
              marginBottom: '40px',
            }}
          >
            Interpretable over optimal.
          </h3>
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
              gap: '16px',
            }}
          >
            {[
              {
                title: 'Interpretability First',
                body: 'Simpler statistical models are preferred. Every driver must be traceable to a feature definition and an early-stage time window.',
                accent: '#2997ff',
              },
              {
                title: 'Data-Driven Labels',
                body: 'Sustained vs. short-lived growth labels are derived from the empirical distribution of cluster trajectories — no arbitrary thresholds.',
                accent: '#2997ff',
              },
              {
                title: 'Hypotheses Tested',
                body: 'H1 (citation influence) and H2 (early citation intensity) are explicitly evaluated as predictors within the model.',
                accent: '#2997ff',
              },
            ].map((p) => (
              <div
                key={p.title}
                style={{
                  background: '#1d1d1f',
                  border: '1px solid #3a3a3c',
                  borderRadius: '16px',
                  padding: '28px',
                  borderTop: `3px solid ${p.accent}`,
                }}
              >
                <h4
                  style={{
                    fontSize: '15px',
                    fontWeight: 600,
                    color: '#f5f5f7',
                    marginBottom: '10px',
                  }}
                >
                  {p.title}
                </h4>
                <p style={{ fontSize: '14px', color: '#a1a1a6', lineHeight: 1.6 }}>
                  {p.body}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── THREE-MODEL ARCHITECTURE ── */}
      <div
        style={{
          background: '#1d1d1f',
          padding: '48px 24px',
          minHeight: 'calc(100vh - 52px)',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <div style={{ maxWidth: '1200px', margin: '0 auto', width: '100%' }}>
          <p
            style={{
              fontSize: '11px',
              letterSpacing: '0.3em',
              textTransform: 'uppercase',
              color: '#a1a1a6',
              textAlign: 'center',
              marginBottom: '16px',
            }}
          >
            Three-Model Architecture
          </p>
          <h3
            style={{
              fontSize: 'clamp(1.8rem, 4vw, 2.5rem)',
              fontWeight: 600,
              letterSpacing: '-0.02em',
              color: '#f5f5f7',
              textAlign: 'center',
              marginBottom: '12px',
            }}
          >
            The Technology Trilemma.
          </h3>
          <p
            style={{
              fontSize: '15px',
              color: '#a1a1a6',
              textAlign: 'center',
              marginBottom: '48px',
              maxWidth: '620px',
              margin: '0 auto 48px',
            }}
          >
            Three distinct outcomes capture different dimensions of technological success.
            The strategies that optimise each objective conflict — they cannot all be won simultaneously.
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '16px',
            }}
          >
            {[
              {
                label: 'Survival',
                model: 'Logistic Regression',
                target: 'sustained_growth (0 / 1)',
                question: 'Did the cluster sustain patent activity over 8 years following its birth?',
                metrics: 'Accuracy: 78.3%  ·  ROC-AUC: 0.845',
                accent: '#30d158',
              },
              {
                label: 'Empire',
                model: 'Ridge Regression',
                target: 'Y_total_impact (log citations)',
                question: 'Did the cluster generate massive total forward citation impact?',
                metrics: 'R² = −0.03 (magnitude hard to predict)  ·  MAE: 0.54',
                accent: '#ff9f0a',
              },
              {
                label: 'Diamond',
                model: 'Ridge Regression',
                target: 'Y_avg_quality (citation percentile)',
                question: 'Did the cluster maintain high average citation quality in later years?',
                metrics: 'R² = 0.57  ·  MAE: 0.04',
                accent: '#2997ff',
              },
            ].map((m) => (
              <div
                key={m.label}
                style={{
                  background: '#2c2c2e',
                  border: '1px solid #3a3a3c',
                  borderRadius: '18px',
                  padding: '28px',
                  borderTop: `3px solid ${m.accent}`,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '10px',
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                  <span
                    style={{
                      fontSize: '19px',
                      fontWeight: 700,
                      color: m.accent,
                      letterSpacing: '-0.02em',
                    }}
                  >
                    {m.label}
                  </span>
                  <span
                    style={{
                      fontSize: '11px',
                      color: '#6e6e73',
                      background: '#3a3a3c',
                      borderRadius: '6px',
                      padding: '3px 8px',
                    }}
                  >
                    {m.model}
                  </span>
                </div>
                <p style={{ fontSize: '13px', color: '#a1a1a6', lineHeight: 1.6 }}>
                  {m.question}
                </p>
                <div
                  style={{
                    fontSize: '11px',
                    color: '#6e6e73',
                    fontFamily: "'SF Mono', 'JetBrains Mono', monospace",
                    background: 'rgba(0,0,0,0.3)',
                    borderRadius: '6px',
                    padding: '6px 10px',
                  }}
                >
                  Target: {m.target}
                </div>
                <p style={{ fontSize: '12px', color: '#6e6e73' }}>{m.metrics}</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── LIVE LABEL DISTRIBUTION ── */}
      <div
        style={{
          background: '#000000',
          padding: '48px 24px',
          minHeight: 'calc(100vh - 52px)',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <div style={{ maxWidth: '1200px', margin: '0 auto', width: '100%' }}>
          <p
            style={{
              fontSize: '11px',
              letterSpacing: '0.3em',
              textTransform: 'uppercase',
              color: '#a1a1a6',
              textAlign: 'center',
              marginBottom: '16px',
            }}
          >
            Label Distribution
          </p>
          <h3
            style={{
              fontSize: 'clamp(1.8rem, 4vw, 2.5rem)',
              fontWeight: 600,
              letterSpacing: '-0.02em',
              color: '#f5f5f7',
              textAlign: 'center',
              marginBottom: '12px',
            }}
          >
            {summary ? 'Outcome across 200 clusters.' : 'Analysis complete.'}
          </h3>
          <p
            style={{
              fontSize: '14px',
              color: '#a1a1a6',
              textAlign: 'center',
              marginBottom: '48px',
              maxWidth: '560px',
              margin: '0 auto 48px',
            }}
          >
            Labels derived from empirical distribution — late-window mean (years 3–10) vs
            early-window mean (years 0–2). No fixed thresholds applied.
          </p>

          {summary ? (
            <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap', justifyContent: 'center' }}>
              {[
                { value: totalClusters, label: 'Clusters Analysed', accent: '#f5f5f7' },
                { value: sustainedCount, label: 'Sustained Growth', accent: '#30d158' },
                { value: notSustainedCount, label: 'Tapered / Short-lived', accent: '#ff453a' },
                { value: survivalRate, label: 'Survival Rate', accent: '#ffd60a' },
              ].map((s) => (
                <div
                  key={s.label}
                  style={{
                    background: '#1d1d1f',
                    border: '1px solid #3a3a3c',
                    borderRadius: '14px',
                    padding: '24px 28px',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: '4px',
                    minWidth: 160,
                    flex: '1 1 0',
                  }}
                >
                  <span
                    style={{
                      fontSize: 32,
                      fontWeight: 700,
                      letterSpacing: '-0.03em',
                      color: s.accent,
                      fontVariantNumeric: 'tabular-nums',
                      lineHeight: 1,
                    }}
                  >
                    {s.value ?? '—'}
                  </span>
                  <span style={{ fontSize: 12, color: '#6e6e73', letterSpacing: '0.02em' }}>
                    {s.label}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div
              style={{
                textAlign: 'center',
                color: '#6e6e73',
                fontSize: '14px',
                padding: '40px',
                border: '1px solid #3a3a3c',
                borderRadius: '14px',
                background: '#1d1d1f',
              }}
            >
              Label distribution data will appear here once the Phase 2 summary is available.
            </div>
          )}
        </div>
      </div>

      {/* ── GRAND CONCLUSION / TRILEMMA ── */}
      <div
        style={{
          background: '#1d1d1f',
          padding: '48px 24px',
          minHeight: 'calc(100vh - 52px)',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <div style={{ maxWidth: '1200px', margin: '0 auto', width: '100%' }}>
          <p
            style={{
              fontSize: '11px',
              letterSpacing: '0.3em',
              textTransform: 'uppercase',
              color: '#a1a1a6',
              textAlign: 'center',
              marginBottom: '16px',
            }}
          >
            Grand Conclusion
          </p>
          <h3
            style={{
              fontSize: 'clamp(1.8rem, 4vw, 2.5rem)',
              fontWeight: 600,
              letterSpacing: '-0.02em',
              color: '#f5f5f7',
              textAlign: 'center',
              marginBottom: '12px',
            }}
          >
            Three objectives. Three strategies.
          </h3>
          <p
            style={{
              fontSize: '14px',
              color: '#a1a1a6',
              textAlign: 'center',
              marginBottom: '48px',
              maxWidth: '580px',
              margin: '0 auto 48px',
            }}
          >
            Bootstrap-validated coefficients and hypothesis tests reveal that the optimal
            strategies for Survival, Empire, and Diamond are mutually exclusive.
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(290px, 1fr))',
              gap: '16px',
            }}
          >
            {[
              {
                goal: 'To Survive',
                driver: 'Slope — Momentum',
                feature: 'early_growth_slope',
                evidence: 'Coefficient +0.921 · p = 0.002 (***)',
                explanation:
                  'Clusters that grow fast in their first three years are significantly more likely to sustain that growth. Speed of adoption is the primary predictor of longevity.',
                accent: '#30d158',
              },
              {
                goal: 'To Build an Empire',
                driver: 'Scale — Mass',
                feature: 'early_scale',
                evidence: 'Coefficient −0.672 (Survival) · +Empire coefficient',
                explanation:
                  'Starting large predicts high total citation impact but actually hurts survival probability. Big clusters tend to saturate and taper rather than keep growing.',
                accent: '#ff9f0a',
              },
              {
                goal: 'To Build a Diamond',
                driver: 'Quality — Citations',
                feature: 'early_quality_z',
                evidence: 'Only robust bootstrap predictor of future quality',
                explanation:
                  'Technical excellence is path-dependent. Early citation quality (cohort-normalized z-score) is the only feature that reliably predicts future quality. Speed and scale cannot compensate for a low-quality start.',
                accent: '#2997ff',
              },
            ].map((c) => (
              <div
                key={c.goal}
                style={{
                  background: '#2c2c2e',
                  border: '1px solid #3a3a3c',
                  borderLeft: `4px solid ${c.accent}`,
                  borderRadius: '14px',
                  padding: '28px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                <div>
                  <p
                    style={{
                      fontSize: '11px',
                      letterSpacing: '0.1em',
                      textTransform: 'uppercase',
                      color: c.accent,
                      fontWeight: 700,
                      marginBottom: '4px',
                    }}
                  >
                    {c.goal}
                  </p>
                  <h4
                    style={{
                      fontSize: '18px',
                      fontWeight: 700,
                      color: '#f5f5f7',
                      letterSpacing: '-0.02em',
                    }}
                  >
                    {c.driver}
                  </h4>
                </div>
                <p style={{ fontSize: '13px', color: '#a1a1a6', lineHeight: 1.6 }}>
                  {c.explanation}
                </p>
                <div
                  style={{
                    fontSize: '11px',
                    color: '#6e6e73',
                    background: 'rgba(0,0,0,0.3)',
                    borderRadius: '6px',
                    padding: '6px 10px',
                    fontFamily: "'SF Mono', 'JetBrains Mono', monospace",
                  }}
                >
                  {c.feature}  ·  {c.evidence}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* SectionNav removed */}
    </section>
  );
}
