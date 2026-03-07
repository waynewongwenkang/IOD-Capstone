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
import Image from 'next/image';
// dynamic import removed; charts are loaded within child components

import { getPhase1Summary } from '@/lib/phase1-service';
import Phase1ClusteringSummary from '@/app/components/phases/Phase1ClusteringSummary';

// Top5ClustersChart is loaded inside Phase1ClusteringSummary; no direct dynamic import needed here

const STEPS = [
  {
    num: '01',
    title: 'Data Ingestion & Corpus Construction',
    framing: 'Construct a unified, CPC-augmented patent text corpus at scale.',
    bullets: [
      '• Load full granted patent dataset (~9.3M records)',
      '• Merge external abstract dataset',
      '• Integrate CPC classification tokens',
      '• Construct `text_with_cpc` field',
      '• Output: parquet-based analysis-ready corpus',
    ],
  },
  {
    num: '02',
    title: 'Feature Representation (TF-IDF → SVD)',
    framing: 'Transform raw patent text into compact semantic vectors suitable for large-scale learning.',
    bullets: [
      '• TF-IDF vectorisation (~100k vocabulary)',
      '• Custom patent-domain stopword filtering',
      '• Truncated SVD (200 dimensions)',
      '• Dimensionality reduction for stability and scalability',
      '• Optimised for high-volume corpus processing',
    ],
  },
  {
    num: '03',
    title: 'Scalable Clustering',
    framing: 'Partition patents into coherent technology domains using unsupervised learning.',
    bullets: [
      '• MiniBatchKMeans clustering (K = 200)',
      '• Input: 200-dimensional SVD embeddings',
      '• Designed for large-scale streaming conditions',
      '• Stable under high-volume corpus constraints',
    ],
  },
  {
    num: '04',
    title: 'Post-Hoc Semantic Interpretation',
    framing: 'Assign human-readable structure without influencing cluster formation.',
    bullets: [
      '• Extract top cluster TF-IDF terms',
      '• Sample representative titles and CPC descriptors',
      '• Generate interpretive summaries using Gemini 2.5 Flash',
      '• LLM used strictly post-clustering (no structural influence)',
    ],
  },
  {
    num: '05',
    title: 'Cluster Growth Trajectory Construction',
    framing: 'Map temporal evolution of each technology cluster.',
    bullets: [
      '• Aggregate patents by grant year within cluster',
      '• Construct longitudinal growth series',
      '• Enable downstream survival and sustained-growth modelling',
      '• Export cluster-level time-series datasets',
    ],
  },
] as const;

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
  const totalPatents = result.success ? result.data.totalPatents : null;
  const yearRange = result.success ? result.data.yearRange : null;

  const patentsDisplay = totalPatents
    ? `${(totalPatents / 1_000_000).toFixed(2)}M`
    : '—';
  const clustersDisplay = totalClusters ? String(totalClusters) : '—';
  const coverageDisplay = yearRange
    ? `${yearRange.end - yearRange.start + 1} yrs`
    : '—';
  const coverageLabel = yearRange
    ? `Historical coverage (${yearRange.start}–${yearRange.end})`
    : 'Historical coverage';

  const heroStats = [
    { value: clustersDisplay, label: 'Technology clusters identified' },
    { value: patentsDisplay, label: 'Patents processed' },
    { value: coverageDisplay, label: coverageLabel },
  ];
  return (
    <>
      <section id="phase1" style={{ background: '#000000' }}>
      {/* ── HERO PANEL ── */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '48px 24px 24px',
            textAlign: 'center',
            position: 'relative',
            minHeight: '100vh',
          }}
        >
          {/* Background tint */}
          <div aria-hidden="true" style={{ position: 'absolute', inset: 0, background: 'radial-gradient(ellipse 70% 50% at 50% 100%, rgba(48,209,88,0.07) 0%, transparent 70%)', pointerEvents: 'none' }} />

        <div style={{ position: 'relative', zIndex: 10, maxWidth: '1200px' }}>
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
            Technology
            <br />
            <span style={{ color: '#30d158' }}>Identification.</span>
          </h2>

          <p
            style={{
              fontSize: 'clamp(1rem, 2vw, 1.2rem)',
              fontWeight: 300,
              lineHeight: 1.65,
              color: '#a1a1a6',
              maxWidth: '620px',
              margin: '0 auto 40px',
            }}
          >
            Patent titles and abstracts from {patentsDisplay} records are cleaned, vectorised,
            and clustered using NLP to identify{' '}
            <strong style={{ color: '#f5f5f7', fontWeight: 500 }}>
              {clustersDisplay} coherent technology groups
            </strong>
            . Annual growth series are then constructed for each group.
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

      </section>

      {/* ── METHODOLOGY STEPS ── */}
      <section id="phase1-methodology" style={{ background: '#1d1d1f', padding: '48px 24px', minHeight: 'calc(100vh - 52px)', display: 'flex', alignItems: 'center' }}>
        <div className="max-w-[1600px] mx-auto w-full">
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
          <h3 style={{ fontSize: '1.5rem', fontWeight: 600, color: '#f5f5f7', textAlign: 'center', marginBottom: '4px' }}>
            Structural Technology Mapping Pipeline
          </h3>
          <p style={{ fontSize: '0.875rem', color: '#9ca3af', textAlign: 'center', marginTop: '8px', marginBottom: '40px', letterSpacing: '0.08em' }}>
            Large-scale patent clustering and growth mapping.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-5 gap-6 items-start">
            {STEPS.map((step) => (
              <div
                key={step.num}
                className="bg-[#2c2c2e] border border-[#3a3a3c] rounded-[16px] p-6 min-h-[260px] w-full flex flex-col h-full"
              >
                <div className="flex flex-col h-[12rem]">
                  <p style={{ fontSize: '12px', fontWeight: 700, color: '#30d158', letterSpacing: '0.12em', marginBottom: '6px' }}>{step.num}</p>
                  <h4 className="min-h-[3.5rem]" style={{ fontSize: '1.125rem', fontWeight: 600, color: '#f5f5f7', margin: 0 }}>{step.title}</h4>
                  <p style={{ fontSize: '0.95rem', color: '#d1d5db', marginTop: '8px', marginBottom: '12px' }}>{step.framing}</p>
                </div>

                <div className="mt-0">
                  <div className="mb-3 flex items-center gap-3">
                    <span className="text-xs font-medium text-neutral-400 whitespace-nowrap">Process</span>
                    <div className="h-px flex-1 bg-white/15" />
                  </div>
                  <ul style={{ margin: 0, padding: 0, listStyle: 'none', display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    {step.bullets.map((b) => (
                      <li key={b} style={{ fontSize: '0.9375rem', color: '#9ca3af' }}>{b}</li>
                    ))}
                  </ul>
                </div>
              </div>
            ))}
          </div>

          {/* ── Pipeline Configuration Strip ── */}
          <div style={{ marginTop: '40px' }}>
            <p
              style={{
                fontSize: '11px',
                letterSpacing: '0.3em',
                textTransform: 'uppercase',
                color: '#6e6e73',
                marginBottom: '14px',
                textAlign: 'center',
              }}
            >
              Pipeline Configuration
            </p>
            <div
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                justifyContent: 'center',
                gap: '10px',
              }}
            >
              {(
                [
                  { label: 'Vectoriser', value: 'TF-IDF · 100k features' },
                  { label: 'Reduction', value: 'Truncated SVD · 200 dims' },
                  { label: 'Clustering', value: 'MiniBatchKMeans · K=200' },
                  { label: 'Custom stopwords', value: 'Patent corpus vocab diagnostic' },
                  { label: 'Labeling', value: 'Gemini 2.5 Flash' },
                  { label: 'Random seed', value: '42' },
                  { label: 'Growth Series', value: 'cluster-year aggregation enabled' },
                ] as const
              ).map(({ label, value }) => (
                <span
                  key={label}
                  style={{
                    background: '#111827',
                    border: '1px solid #374151',
                    borderRadius: '999px',
                    padding: '6px 12px',
                    fontSize: '12px',
                    color: '#d1d5db',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <span style={{ fontSize: '12px', fontWeight: 600, color: '#d1d5db' }}>{label}</span>
                  <span style={{ margin: '0 8px', color: '#374151' }}>·</span>
                  <span style={{ color: '#9ca3af' }}>{value}</span>
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Output files section removed per request */}

      {/* Top5 chart moved into Phase1ClusteringSummary to avoid duplication */}

      {/* ── LIVE CLUSTERING RESULTS ── */}
      {result.success && (
        <section id="phase1-analysis" style={{ background: '#000000', padding: '48px 24px', minHeight: 'calc(100vh - 52px)' }}>
          <div style={{ maxWidth: '1200px', margin: '0 auto', width: '100%' }}>
            <Phase1ClusteringSummary summary={result.data} showLegend={false} />
          </div>
        </section>
      )}

      {/* ── TEMPORAL CLUSTER EVOLUTION CHART ── */}
      {result.success && (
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
                marginBottom: '12px',
              }}
            >
              Phase 1 · Growth Visualisation
            </p>
            <h3
              style={{
                fontSize: 'clamp(1.6rem, 3.5vw, 2.2rem)',
                fontWeight: 600,
                color: '#f5f5f7',
                letterSpacing: '-0.02em',
                marginBottom: '8px',
              }}
            >
              Technology Cluster Share Over Time
            </h3>
            <p
              style={{
                fontSize: '1rem',
                color: '#6e6e73',
                lineHeight: 1.65,
                marginBottom: '32px',
                maxWidth: '640px',
              }}
            >
              Yearly patent share of the top 10 technology clusters across the full 50-year
              dataset (1976–2025). Each band represents one cluster’s proportional contribution
              to annual filings, revealing which technology areas accelerated, plateaued, or
              declined over time.
            </p>
            <Image
              src="/phase1/yearly_cluster_share_stacked_area_v1.png"
              alt="Stacked area chart showing yearly patent share of the top 10 technology clusters from 1976 to 2025"
              width={1100}
              height={550}
              priority={false}
              style={{
                width: '100%',
                height: 'auto',
                borderRadius: '14px',
                border: '1px solid #3a3a3c',
              }}
            />
          </div>
        </div>
      )}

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
