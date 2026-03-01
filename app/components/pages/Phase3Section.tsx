/**
 * @file Phase3Section.tsx
 * @description Phase 3 landing section — Assessment of Emerging Technologies.
 * Covers relative likelihood scoring and ranking of recent clusters.
 *
 * @module pages
 * @inputs None — fetches Phase3Summary from phase3-service
 * @outputs JSX Phase 3 section with id="phase3"
 *
 * @assumptions
 * - Only early-stage data is used for scoring — no future information
 * - Renders live leaderboard when phase3_summary.json or DuckDB is available
 */

import React from 'react';
import { getPhase3Summary } from '@/lib/phase3-service';
import Phase3ScoringSummary from '@/app/components/phases/Phase3ScoringSummary';
// navigation removed — no SectionNav

const SCORING_STEPS = [
  {
    step: '01',
    title: 'Select recent clusters',
    detail:
      'Identify technology clusters whose first patent publication falls within a recent window, with sufficient early-stage history available.',
  },
  {
    step: '02',
    title: 'Extract early features',
    detail:
      'Compute the same six early-stage features as Phase 2, using only the first 5 years. No outcome information is used.',
  },
  {
    step: '03',
    title: 'Apply trained model',
    detail:
      'Run the Phase 2 interpretable model on each cluster to produce a relative growth likelihood score (0–1).',
  },
  {
    step: '04',
    title: 'Rank and compare',
    detail:
      'Order technology groups by likelihood score. Scores are relative within the current cohort, not absolute predictions.',
  },
] as const;

/**
 * Phase3Section
 *
 * Displays Phase 3 methodology, scoring process, output intent,
 * and live scoring results when data is available.
 * Apple dark-card aesthetic.
 *
 * @returns {Promise<JSX.Element>}
 */
export default async function Phase3Section() {
  const phase3Result = await getPhase3Summary();
  return (
    <section id="phase3" style={{ background: '#000000' }}>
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
              'radial-gradient(ellipse 70% 50% at 50% 100%, rgba(41,151,255,0.09) 0%, transparent 70%)',
            pointerEvents: 'none',
          }}
        />

        <div style={{ position: 'relative', zIndex: 10, maxWidth: '1200px' }}>
          <span
            style={{
              display: 'inline-block',
              background: phase3Result.success ? 'rgba(48,209,88,0.15)' : 'rgba(58,58,60,0.8)',
              color: phase3Result.success ? '#30d158' : '#a1a1a6',
              borderRadius: '980px',
              padding: '5px 16px',
              fontSize: '12px',
              fontWeight: 600,
              letterSpacing: '0.08em',
              textTransform: 'uppercase',
              marginBottom: '24px',
            }}
          >
            {phase3Result.success ? 'Phase 3 · Complete' : 'Phase 3 · Not Started'}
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
            Emerging
            <br />
            <span style={{ color: '#2997ff' }}>Technologies.</span>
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
            The trained Phase 2 model is applied to recent technology clusters using{' '}
            <strong style={{ color: '#f5f5f7', fontWeight: 500 }}>early-stage data only</strong>.
            Each cluster receives a relative growth likelihood score. No future information is used.
          </p>

          {/* Output intent */}
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '12px',
              justifyContent: 'center',
            }}
          >
            {[
              'Relative likelihood scores',
              'Comparative ranking',
              'Early-stage only',
              'No absolute predictions',
            ].map((tag) => (
              <span
                key={tag}
                style={{
                  border: '1px solid #3a3a3c',
                  borderRadius: '980px',
                  padding: '8px 18px',
                  fontSize: '13px',
                  color: '#a1a1a6',
                }}
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      </div>

      {/* ── SCORING PROCESS ── */}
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
            Scoring Process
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
            Four steps. Relative scores.
          </h3>

          <ol style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: '16px' }}>
            {SCORING_STEPS.map((s) => (
              <li
                key={s.step}
                style={{
                  display: 'flex',
                  gap: '24px',
                  alignItems: 'flex-start',
                  background: '#2c2c2e',
                  border: '1px solid #3a3a3c',
                  borderRadius: '16px',
                  padding: '24px 28px',
                }}
              >
                <span
                  style={{
                    fontSize: '13px',
                    fontWeight: 700,
                    color: '#2997ff',
                    letterSpacing: '0.08em',
                    minWidth: '28px',
                    marginTop: '2px',
                  }}
                >
                  {s.step}
                </span>
                <div>
                  <h4
                    style={{
                      fontSize: '15px',
                      fontWeight: 600,
                      color: '#f5f5f7',
                      marginBottom: '6px',
                    }}
                  >
                    {s.title}
                  </h4>
                  <p style={{ fontSize: '14px', color: '#a1a1a6', lineHeight: 1.6 }}>
                    {s.detail}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* ── DISCLAIMER / FRAMING ── */}
      <div style={{ background: '#000000', padding: '48px 24px', minHeight: 'calc(100vh - 52px)', display: 'flex', alignItems: 'center' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto', width: '100%', textAlign: 'center' }}>
          <div
            style={{
              background: '#1d1d1f',
              border: '1px solid #3a3a3c',
              borderRadius: '18px',
              padding: '40px',
            }}
          >
            <p
              style={{
                fontSize: '22px',
                fontWeight: 600,
                color: '#f5f5f7',
                lineHeight: 1.35,
                marginBottom: '20px',
              }}
            >
              Scores indicate relative likelihood, not certainty.
            </p>
            <p style={{ fontSize: '15px', color: '#a1a1a6', lineHeight: 1.7, marginBottom: '28px' }}>
              Phase 3 outputs are relative — a high score means a cluster shows patterns
              historically associated with sustained growth among its peers, based solely on
              observable early-stage signals. The system makes no forecasts or investment
              recommendations.
            </p>
            <div
              style={{
                borderTop: '1px solid #3a3a3c',
                paddingTop: '20px',
                display: 'flex',
                justifyContent: 'center',
                gap: '32px',
                flexWrap: 'wrap',
              }}
            >
              {[
                { label: 'Output format', value: 'Parquet → JSON' },
                { label: 'Score range', value: '0 – 1 (relative)' },
                { label: 'Data constraint', value: 'Early-stage only' },
              ].map((m) => (
                <div key={m.label} style={{ textAlign: 'center' }}>
                  <p style={{ fontSize: '11px', color: '#a1a1a6', letterSpacing: '0.05em', textTransform: 'uppercase', marginBottom: '4px' }}>
                    {m.label}
                  </p>
                  <p style={{ fontSize: '14px', fontWeight: 500, color: '#a1a1a6' }}>
                    {m.value}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* ── SCORING RESULTS ── */}
      {phase3Result.success && phase3Result.data && (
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
            <Phase3ScoringSummary summary={phase3Result.data} />
          </div>
        </div>
      )}

      {/* SectionNav removed */}
    </section>
  );
}
