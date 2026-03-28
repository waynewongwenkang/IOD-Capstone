/**
 * @file Phase1Section.tsx
 * @description Phase 1 landing section — Technology Identification & Growth Tracking.
 * Apple product-page card style. Async Server Component reads live Phase 1 summary.
 *
 * @module pages
 *
 * @inputs  Phase 1 summary via lib/phase1-service (data/outputs/phase1/phase1_summary.json)
 * @outputs JSX Phase 1 section with id="phase1"
 *
 * @assumptions
 * - Phase 1 is complete: cluster_assignments.parquet + growth_series.parquet
 * - No citation analysis in Phase 1 — clustering only
 * - No early-stage window (EARLY_WINDOW_YEARS) displayed here — that belongs to Phase 2
 */

import React from 'react';
// dynamic import removed; charts are loaded within child components

import { getPhase1Summary } from '@/lib/phase1-service';
import Phase1ClusteringSummary from '@/app/components/phases/Phase1ClusteringSummary';
import Phase1TechSettingsModal from '@/app/components/Phase1TechSettingsModal.client';

// Top5ClustersChart is loaded inside Phase1ClusteringSummary; no direct dynamic import needed here

const METHODOLOGY_STEPS = [
  {
    num: '01',
    title: 'Prepare patent text',
    bullets: ['Clean titles and abstracts', 'Standardise technical terms'],
  },
  {
    num: '02',
    title: 'Represent text numerically',
    bullets: ['Convert records into TF-IDF vectors', 'Transform patent text into numerical vectors'],
  },
  {
    num: '03',
    title: 'Reduce complexity',
    bullets: ['Apply dimensionality reduction', 'Compress sparse vectors for clustering'],
  },
  {
    num: '04',
    title: 'Form technology clusters',
    bullets: ['Cluster patents into 200 groups', 'Assign each patent to a cluster'],
  },
  {
    num: '05',
    title: 'Construct growth series',
    bullets: ['Aggregate patents by year', 'Build cluster-level time series'],
  },
];

// Minimal outline SVG icons for each methodology step — subtle, small, and matching dark theme
const ICON_SVGS: Record<string, JSX.Element> = {
  '01': (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
      <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9" stroke="#9ca3af" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M14 3v6h6" stroke="#9ca3af" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 13h8" stroke="#9ca3af" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M8 17h8" stroke="#9ca3af" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  ),
  '02': (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
      <rect x="3" y="3" width="7" height="7" stroke="#9ca3af" strokeWidth="1.2" rx="1" />
      <rect x="14" y="3" width="7" height="7" stroke="#9ca3af" strokeWidth="1.2" rx="1" />
      <rect x="3" y="14" width="7" height="7" stroke="#9ca3af" strokeWidth="1.2" rx="1" />
      <rect x="14" y="14" width="7" height="7" stroke="#9ca3af" strokeWidth="1.2" rx="1" />
    </svg>
  ),
  '03': (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
      <rect x="3" y="5" width="18" height="3" rx="1.2" stroke="#9ca3af" strokeWidth="1.2" />
      <rect x="6" y="10" width="12" height="3" rx="1.2" stroke="#9ca3af" strokeWidth="1.2" />
      <rect x="9" y="15" width="6" height="3" rx="1.2" stroke="#9ca3af" strokeWidth="1.2" />
    </svg>
  ),
  '04': (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
      <circle cx="7" cy="7" r="2" stroke="#9ca3af" strokeWidth="1.2" />
      <circle cx="17" cy="7" r="2" stroke="#9ca3af" strokeWidth="1.2" />
      <circle cx="12" cy="15" r="2" stroke="#9ca3af" strokeWidth="1.2" />
      <path d="M9 9.2L11 13" stroke="#9ca3af" strokeWidth="1.2" strokeLinecap="round" />
      <path d="M15 9.2L13 13" stroke="#9ca3af" strokeWidth="1.2" strokeLinecap="round" />
    </svg>
  ),
  '05': (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden>
      <path d="M3 17h18" stroke="#9ca3af" strokeWidth="1.2" strokeLinecap="round" />
      <polyline points="6 12 11 7 15 10 21 5" stroke="#9ca3af" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
    </svg>
  ),
};

// Accent colors for methodology step numbers — subtle, used only for the number badge and a tiny accent bar
const STEP_ACCENT_COLORS: Record<string, string> = {
  '01': '#2DD4E6', // cyan
  '02': '#2997FF', // blue (Apple blue)
  '03': '#7C3AED', // purple
  '04': '#30D158', // green (success)
  '05': '#FFB020', // amber
};

const TECHNICAL_SETTINGS = [
  {
    title: 'TF-IDF vectorization',
    items: ['Input text: cleaned patent titles and abstracts', 'Vectorizer settings: up to 100k features', 'N-grams: unigrams and bigrams'],
  },
  {
    title: 'Dimensionality reduction',
    items: ['Algorithm: truncated SVD', 'Applied before clustering to compress the text representation'],
  },
  {
    title: 'Clustering parameters',
    items: ['Algorithm: MiniBatchKMeans', 'K = 200', 'Random seed: 42'],
  },
  {
    title: 'Selected preprocessing rules',
    items: ['Lowercase text and remove punctuation', 'Merge titles, abstracts, and CPC text context for the clustering input', 'Apply reviewed patent-specific stopwords'],
  },
  {
    title: 'Custom dictionary words',
    items: ['Examples removed as legal boilerplate: apparatus, method', 'Extended with auto-generated structural stopwords from patent_auto_stopwords.txt'],
  },
] as const;

const OUTPUT_AND_VALIDATION_CARDS = [
  {
    title: 'Cluster Assignments',
    bullets: ['One cluster label assigned per patent', 'Links each patent to the technology map'],
  },
  {
    title: 'Growth Series',
    bullets: ['Annual patent counts summarised by cluster', 'Used as the longitudinal input for later analysis'],
  },
  {
    title: 'Cluster Interpretation',
    bullets: ['Representative patents reviewed within each cluster', 'Summaries used to clarify cluster themes'],
  },
  {
    title: 'Quality Review',
    bullets: ['Sample outputs reviewed for plausibility', 'Cluster themes checked for clarity'],
  },
];

/**
 * Phase1Section
 *
 * Async Server Component. Reads the live Phase 1 summary from
 * data/outputs/phase1/phase1_summary.json via getPhase1Summary().
 *
 * If the summary is not yet available (file absent), falls back to a
 * "not ready" state with a clear message. No early-signal window stat
 * is shown here — that concept belongs to Phase 2.
 *
 * @returns {Promise<JSX.Element>}
 */
export default async function Phase1Section() {
  const result = await getPhase1Summary();

  // Resolved display values — live data or graceful placeholder
  const totalClusters = result.success ? result.data.totalClusters : null;

  // Standardise on-page display values per project dataset: use 9.36M processed records
  // and canonical coverage 1976–2025 (50 yrs) to match notebooks when 2025 is included.
  const patentsDisplay = '9.36M';
  const clustersDisplay = totalClusters ? String(totalClusters) : '—';
  // Use explicit dataset coverage for display: standardise to include 2025 when present
  const DATASET_COVERAGE_START = 1976;
  const DATASET_COVERAGE_END = 2025;
  const coverageDisplay = `${DATASET_COVERAGE_END - DATASET_COVERAGE_START + 1} yrs`;
  const coverageLabel = `Historical coverage (${DATASET_COVERAGE_START}–${DATASET_COVERAGE_END})`;

  const heroStats = [
    { value: clustersDisplay, label: 'Technology clusters identified' },
    { value: patentsDisplay, label: 'Patents processed' },
    { value: coverageDisplay, label: coverageLabel },
  ];
  return (
    <>
      <div id="phase1" style={{ background: '#000000' }}>
      {/* ── HERO PANEL ── */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            minHeight: 'calc(100vh - 52px)',
            padding: '48px 24px',
            textAlign: 'center',
            position: 'relative',
          }}
        >
          {/* Background tint */}
          <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 70% 50% at 50% 100%, rgba(48,209,88,0.07) 0%, transparent 70%)', pointerEvents: 'none' }} />

        <div style={{ position: 'relative', zIndex: 10, maxWidth: '1600px' }}>
          {/* Phase badge */}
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
            Phase 1 · Complete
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
            Technology Structure
            <br />
            <span style={{ color: '#30d158' }}>Construction.</span>
          </h2>

          <p
            style={{
              fontSize: 'clamp(1rem, 2vw, 1.2rem)',
              fontWeight: 300,
              lineHeight: 1.65,
              color: '#a1a1a6',
              maxWidth: '620px',
              margin: '0 auto 16px',
            }}
          >
            Patent titles and abstracts from {patentsDisplay} records are cleaned, enriched with CPC-derived technical text, vectorised, and clustered into {clustersDisplay} technology clusters using large-scale unsupervised learning.
          </p>
          <p
            style={{
              fontSize: 'clamp(0.95rem, 1.8vw, 1.1rem)',
              fontWeight: 400,
              lineHeight: 1.6,
              color: '#a1a1a6',
              maxWidth: '520px',
              margin: '0 auto 40px',
            }}
          >
            For each group,{' '}
            <strong style={{ color: '#30d158', fontWeight: 500 }}>
              annual patent counts are aggregated into longitudinal growth series
            </strong>{' '}
            — forming the time-series foundation for all downstream analysis.
          </p>

          {/* Stats grid */}
          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))',
              gap: '16px',
              maxWidth: '720px',
              margin: '0 auto',
            }}
          >
            {heroStats.map((s) => (
              <div
                key={s.label}
                style={{
                  background: '#1d1d1f',
                  border: '1px solid #3a3a3c',
                  borderRadius: '14px',
                  padding: '24px 16px',
                  textAlign: 'center',
                }}
              >
                <p
                  style={{
                    fontSize: '2rem',
                    fontWeight: 600,
                    color: '#f5f5f7',
                    letterSpacing: '-0.02em',
                    marginBottom: '6px',
                  }}
                >
                  {s.value}
                </p>
                <p style={{ fontSize: '12px', color: '#a1a1a6', lineHeight: 1.4 }}>
                  {s.label}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>

      </div>

      {/* ── METHODOLOGY STEPS ── */}
      <section id="phase1-methodology" style={{ background: '#1d1d1f', padding: '48px 24px', minHeight: 'calc(100vh - 52px)', display: 'flex', alignItems: 'center' }}>
        <div style={{ maxWidth: '1760px', margin: '0 auto', width: '100%' }}>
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
            Methodology
          </p>
          <h3 style={{ fontSize: '1.85rem', fontWeight: 600, color: '#f5f5f7', textAlign: 'center', marginBottom: '10px', letterSpacing: '-0.02em' }}>
            Structural Technology Mapping Pipeline
          </h3>
          <p style={{ fontSize: '1rem', color: '#9ca3af', textAlign: 'center', margin: '0 auto 24px', maxWidth: '860px', lineHeight: 1.85 }}>
            Phase 1 converts patent text and CPC context into clusters and yearly series.
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))',
              gap: '14px',
              alignItems: 'stretch',
              width: '100%',
            }}
          >
            {METHODOLOGY_STEPS.map((step) => (
              <div
                key={step.num}
                style={{
                  background: '#2c2c2e',
                  border: '1px solid #3a3a3c',
                  borderRadius: '18px',
                  padding: '14px 14px',
                  minHeight: '160px',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  boxShadow: '0 4px 24px rgba(0,0,0,0.18)',
                }}
              >
                <div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: '8px' }}>
                    <p
                      style={{
                        fontSize: '11px',
                        fontWeight: 700,
                        color: STEP_ACCENT_COLORS[step.num] ?? '#9ca3af',
                        letterSpacing: '0.12em',
                        margin: 0,
                      }}
                    >
                      {step.num}
                    </p>
                    {/* subtle accent bar to the right of the number */}
                    <span
                      aria-hidden
                      style={{
                        display: 'inline-block',
                        width: 36,
                        height: 4,
                        borderRadius: 2,
                        background: STEP_ACCENT_COLORS[step.num] ?? '#9ca3af',
                        opacity: 0.14,
                        boxShadow: 'none',
                      }}
                    />
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                    <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>{ICON_SVGS[step.num]}</span>
                    <h4 style={{ fontSize: '1.1rem', fontWeight: 600, color: '#f5f5f7', margin: 0, lineHeight: 1.2, minHeight: '2.6rem' }}>{step.title}</h4>
                  </div>
                  <ul style={{ fontSize: '0.9rem', color: '#d1d5db', marginTop: '8px', lineHeight: 1.8, paddingLeft: '16px', margin: '8px 0 0 0', listStyle: 'disc' }}>
                    {step.bullets.map((b) => (
                      <li key={b} style={{ marginBottom: '3px' }}>{b}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>

          {/* ── Outputs & Validation ── */}
          <div style={{ marginTop: '20px', borderTop: '1px solid #2c2c2e', paddingTop: '16px' }}>
            <p style={{ fontSize: '11px', letterSpacing: '0.3em', textTransform: 'uppercase', color: '#a1a1a6', textAlign: 'center', marginBottom: '16px' }}>
              Outputs &amp; Interpretation
            </p>
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(4, minmax(220px, 1fr))',
                gap: '16px',
                alignItems: 'stretch',
                width: '100%',
              }}
            >
              {OUTPUT_AND_VALIDATION_CARDS.map((card) => (
                <div
                  key={card.title}
                  style={{
                    background: '#2c2c2e',
                    border: '1px solid #3a3a3c',
                    borderRadius: '18px',
                    padding: '14px 16px',
                    minHeight: '140px',
                    display: 'flex',
                    flexDirection: 'column',
                    justifyContent: 'space-between',
                    boxShadow: '0 4px 24px rgba(0,0,0,0.22)',
                  }}
                >
                  <div>
                    <h4 style={{ fontSize: '1.05rem', fontWeight: 600, color: '#f5f5f7', margin: 0, lineHeight: 1.25, minHeight: '2rem' }}>
                      {card.title}
                    </h4>
                    <ul style={{ fontSize: '0.9rem', color: '#d1d5db', marginTop: '8px', lineHeight: 1.8, paddingLeft: '16px', margin: '8px 0 0 0', listStyle: 'disc' }}>
                      {card.bullets.map((b) => (
                        <li key={b} style={{ marginBottom: '3px' }}>{b}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Technical settings modal — positioned after Outputs & Validation */}
          <Phase1TechSettingsModal />
        </div>
      </section>

      {/* Output files section removed per request */}

      {/* Top5 chart moved into Phase1ClusteringSummary to avoid duplication */}

      {/* ── LIVE CLUSTERING RESULTS ── */}
      {result.success && (
        <section id="phase1-analysis" style={{ background: '#000000', padding: '48px 24px', height: 'calc(100vh - 52px)', overflow: 'visible' }}>
          <div style={{ width: '100%', flex: 1, display: 'flex', flexDirection: 'column', minHeight: 0 }}>
            <Phase1ClusteringSummary summary={result.data} showLegend={false} />
          </div>
        </section>
      )}

      {/* Technology Cluster Share Over Time section removed per user request */}

      {/* Phase 1 summary not yet generated */}
      {!result.success && (
        <div style={{ background: '#000000', padding: '48px 24px', minHeight: 'calc(100vh - 52px)', display: 'flex', alignItems: 'center' }}>
          <div
            style={{
              maxWidth: '600px',
              margin: '0 auto',
              background: '#1d1d1f',
              border: '1px solid #3a3a3c',
              borderRadius: '14px',
              padding: '24px',
              textAlign: 'center',
            }}
          >
            <p style={{ fontSize: '13px', color: '#a1a1a6', lineHeight: 1.6 }}>
              Phase 1 summary not yet available.
              <br />
              Run{' '}
              <code
                style={{
                  fontFamily: '"SF Mono", "JetBrains Mono", monospace',
                  color: '#30d158',
                  fontSize: '12px',
                }}
              >
                python tools/export_phase1_summary.py
              </code>{' '}
              to generate it.
            </p>
          </div>
        </div>
      )}

      {/* SectionNav removed */}
    </>
  );
}
