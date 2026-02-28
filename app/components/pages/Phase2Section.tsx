/**
 * @file Phase2Section.tsx
 * @description Phase 2 landing section — Drivers of Sustained Growth.
 * Covers growth labelling, early-stage feature extraction, and interpretable modelling.
 *
 * @module pages
 * @inputs None — static content
 * @outputs JSX Phase 2 section with id="phase2"
 *
 * @assumptions
 * - Phase 2 is in progress
 * - Features use only the first EARLY_WINDOW_YEARS of each cluster&apos;s history
 * - No future information is permitted (leakage prevention)
 */

import React from 'react';
// navigation removed — no SectionNav
import HypothesesBlock from '@/app/components/phases/ProjectIntro/HypothesesBlock';

const FEATURES = [
  {
    name: 'Early Growth Rate',
    def: 'Annual patent count growth over the first 5 years of the cluster.',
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
 * Displays Phase 2 methodology: labelling logic, feature definitions,
 * and modelling principles. Apple dark-card aesthetic.
 *
 * @returns {JSX.Element}
 */
export default function Phase2Section() {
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
            Phase 2 · In Progress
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
            Growth labels are assigned retrospectively. Six early-stage features are extracted
            using only the{' '}
            <strong style={{ color: '#f5f5f7', fontWeight: 500 }}>first 5 years</strong> of each
            cluster's history. An interpretable model then identifies which signals predict
            sustained long-term growth.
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
            No future data — early window enforced. Zero leakage.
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
            Six signals. First five years only.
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

      {/* SectionNav removed */}
    </section>
  );
}
