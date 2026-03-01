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
    title: 'Data Ingestion & Enrichment',
    goal: 'Load and prepare the raw patent dataset.',
    process:
      'Load `g_patent.tsv`, attach CPC titles and abstract text as extra columns, and create a combined `text_with_cpc` field — so we have all the textual pieces required to build semantic features.',
    output: 'A clean DataFrame with a `text_with_cpc` column containing the combined text.',
  },
  {
    num: '02',
    title: 'Feature Extraction (TF-IDF → SVD)',
    goal: 'Convert patent text into compact numerical vectors that capture semantic similarity.',
    process:
      'Step 1 — TF-IDF Vectorisation: Each patent’s combined text (title + abstract + CPC codes) is ' +
      'converted to a sparse 100,000-feature term-document matrix. ' +
      'TF-IDF is chosen over transformer-based models (e.g. BERT/MPNet) for three reasons: ' +
      '(1) Scale — at 9.3 M patents, transformer embeddings require GPU memory and days of ' +
      'compute; TF-IDF runs on CPU in under an hour. ' +
      '(2) Interpretability — TF-IDF weights map directly to vocabulary terms, which means the ' +
      'top-term descriptors produced in the next step are fully traceable to the source text. ' +
      '(3) Sufficient signal — patent language is highly domain-specific and consistent, so ' +
      'bag-of-words representations already capture strong discriminative separability between ' +
      'technology areas. ' +
      'A custom patent stopword list supplements standard English stopwords because patent ' +
      'documents contain structural legal phrases such as “comprising”, “plurality of”, and ' +
      '“means for” that appear in nearly every patent and therefore carry no discriminative ' +
      'technical meaning — a corpus vocabulary diagnostic identified these by IDF score and ' +
      'document-frequency ratio (df > 40\u202f%). ' +
      'Step 2 — Truncated SVD: The 100k-wide sparse matrix is then compressed to 200 dense ' +
      'components via Truncated SVD, reducing noise and enabling efficient K-Means distance ' +
      'computation at scale.',
  },
  {
    num: '03',
    title: 'Clustering',
    goal: 'Group similar patents together.',
    process:
      'We run MiniBatchKMeans (K=200) on the SVD features, efficiently partitioning ~9.3M patents into 200 topic clusters based on semantic similarity.',
  },
  {
    num: '04',
    title: 'Semantic Labeling (Interpretation)',
    goal: 'Give human-readable names to mathematical clusters.',
    process:
      'We extract up to 15 distinctive keywords per cluster using a local TF-IDF with standard English stopwords plus a project-specific custom list. For semantic labels, we send those keywords along with sample titles and CPC descriptions to Gemini 2.5 Flash to generate descriptive technical names (e.g., "Semiconductor Device Fabrication").',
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
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'radial-gradient(ellipse 70% 50% at 50% 100%, rgba(48,209,88,0.07) 0%, transparent 70%)',
            pointerEvents: 'none',
          }}
        />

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

      {/* ── METHODOLOGY STEPS ── */}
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
            Methodology
          </p>
          <h3
            style={{
              fontSize: 'clamp(1.8rem, 4vw, 2.5rem)',
              fontWeight: 600,
              letterSpacing: '-0.02em',
              color: '#f5f5f7',
              textAlign: 'center',
              marginBottom: '48px',
            }}
          >
            Four steps. No labels.
          </h3>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))',
              gap: '16px',
            }}
          >
            {STEPS.map((step) => (
              <div
                key={step.num}
                style={{
                  background: '#2c2c2e',
                  border: '1px solid #3a3a3c',
                  borderRadius: '16px',
                  padding: '28px',
                }}
              >
                <div style={{ minHeight: '68px', marginBottom: '8px', display: 'flex', flexDirection: 'column', justifyContent: 'flex-start' }}>
                  <p
                    style={{
                      fontSize: '12px',
                      fontWeight: 700,
                      color: '#30d158',
                      letterSpacing: '0.12em',
                      marginBottom: '6px',
                    }}
                  >
                    {step.num}
                  </p>
                  <h4
                    style={{
                      fontSize: '16px',
                      fontWeight: 700,
                      color: '#f5f5f7',
                      margin: 0,
                      lineHeight: 1.2,
                    }}
                  >
                    {step.title}
                  </h4>
                </div>
                <div style={{ marginBottom: 8 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', marginBottom: '10px', minHeight: '64px' }}>
                    <div style={{ fontSize: '12px', letterSpacing: '0.12em', textTransform: 'uppercase', color: '#30d158', fontWeight: 700 }}>
                      Goal
                    </div>
                    <div style={{ fontSize: '14px', color: '#a1a1a6', lineHeight: 1.6 }}>{step.goal}</div>
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                    <div style={{ fontSize: '12px', letterSpacing: '0.12em', textTransform: 'uppercase', color: '#f5f5f7', fontWeight: 700 }}>
                      Process
                    </div>
                    <div style={{ fontSize: '14px', color: '#a1a1a6', lineHeight: 1.6 }}>{step.process}</div>
                  </div>
                </div>

                {/* Output paragraph removed as requested */}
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
                ] as const
              ).map(({ label, value }) => (
                <span
                  key={label}
                  style={{
                    background: 'rgba(41,151,255,0.07)',
                    border: '1px solid rgba(41,151,255,0.18)',
                    borderRadius: '10px',
                    padding: '7px 14px',
                    fontSize: '0.8125rem',
                    color: '#a1a1a6',
                    whiteSpace: 'nowrap',
                  }}
                >
                  <span style={{ color: '#f5f5f7', fontWeight: 600 }}>{label}</span>
                  <span style={{ margin: '0 6px', color: '#3a3a3c' }}>·</span>
                  {value}
                </span>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Output files section removed per request */}

      {/* Top5 chart moved into Phase1ClusteringSummary to avoid duplication */}

      {/* ── LIVE CLUSTERING RESULTS ── */}
      {result.success && (
        <div style={{ background: '#000000', padding: '48px 24px', minHeight: 'calc(100vh - 52px)' }}>
          <div style={{ maxWidth: '1200px', margin: '0 auto', width: '100%' }}>
            <Phase1ClusteringSummary summary={result.data} showLegend={false} />
          </div>
        </div>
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
    </section>
  );
}
