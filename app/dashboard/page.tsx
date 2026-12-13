/**
 * @file app/dashboard/page.tsx
 * @description Phase 1/2/3 analytics dashboard.
 *
 * Async Server Component. Displays live Phase 1 clustering results,
 * Phase 2 drivers summary, and Phase 3 scored leaderboard when output
 * files are present; falls back to a pending-state card when they are not.
 *
 * @module dashboard
 *
 * @inputs  Phase 1 summary via lib/phase1-service
 *          Phase 2 summary via lib/phase2-service
 *          Phase 3 summary via lib/phase3-service
 * @outputs Analytics dashboard JSX at /dashboard
 *
 * Leakage prevention: Phase 1 structural outputs only (no outcome labels).
 * Phase 2 displays derived post hoc labels only after model training is complete.
 * Phase 3 scores use early-stage features only — no future information.
 */

import React from 'react';
import Link from 'next/link';

export const dynamic = 'force-dynamic';

import { getPhase1Summary } from '@/lib/phase1-service';
import { getPhase2Summary } from '@/lib/phase2-service';
import { getPhase3Summary } from '@/lib/phase3-service';
import NavBar from '@/app/components/layout/NavBar';
import Phase1ClusteringSummary from '@/app/components/phases/Phase1ClusteringSummary';
import Phase2DriversSummary from '@/app/components/phases/Phase2DriversSummary';
import Phase3ScoringSummary from '@/app/components/phases/Phase3ScoringSummary';
import ShadcnDashboardBlock from '@/app/components/blocks/ShadcnDashboardBlock';

// ── Shared layout tokens ────────────────────────────────────────────────────

const PAGE_BG = '#000000';
const SURFACE = '#1d1d1f';
const CARD_BG = '#2c2c2e';
const BORDER = '#3a3a3c';
const PHASE1_COLOR = '#30d158';
const PHASE2_COLOR = '#ffd60a';
const PHASE3_COLOR = '#2997ff';

// ── Phase pill badge ────────────────────────────────────────────────────────

function PhaseBadge({
  phase,
  label,
  color,
  status,
}: {
  phase: string;
  label: string;
  color: string;
  status: 'complete' | 'pending';
}) {
  return (
    <div
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '8px',
        background: `rgba(${hexToRgb(color)}, 0.12)`,
        borderRadius: '980px',
        padding: '6px 14px',
        marginBottom: '20px',
      }}
    >
      <span
        style={{
          fontSize: '11px',
          fontWeight: 700,
          color,
          letterSpacing: '0.1em',
          textTransform: 'uppercase',
        }}
      >
        {phase}
      </span>
      <span style={{ width: '1px', height: '12px', background: `rgba(${hexToRgb(color)}, 0.3)` }} />
      <span style={{ fontSize: '11px', color, fontWeight: 400, letterSpacing: '0.04em' }}>
        {label}
      </span>
      {status === 'complete' && (
        <svg width="12" height="12" viewBox="0 0 12 12" fill="none" aria-hidden="true">
          <circle cx="6" cy="6" r="5.5" fill={color} fillOpacity={0.15} stroke={color} strokeWidth="1" />
          <path d="M3.5 6L5.2 7.7L8.5 4.5" stroke={color} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      )}
    </div>
  );
}

/** Converts 6-digit hex to r,g,b string for use in rgba() */
function hexToRgb(hex: string): string {
  const h = hex.replace('#', '');
  const r = parseInt(h.substring(0, 2), 16);
  const g = parseInt(h.substring(2, 4), 16);
  const b = parseInt(h.substring(4, 6), 16);
  return `${r},${g},${b}`;
}

// ── Placeholder panel ────────────────────────────────────────────────────────

function PhasePlaceholder({
  phase,
  title,
  description,
  color,
}: {
  phase: string;
  title: string;
  description: string;
  color: string;
}) {
  return (
    <div
      style={{
        background: SURFACE,
        border: `1px solid ${BORDER}`,
        borderRadius: '18px',
        padding: '40px',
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
          background: `radial-gradient(ellipse 60% 50% at 50% 100%, rgba(${hexToRgb(color)}, 0.05) 0%, transparent 70%)`,
          pointerEvents: 'none',
        }}
      />
      <div style={{ position: 'relative', zIndex: 1 }}>
        <p
          style={{
            fontSize: '11px',
            fontWeight: 700,
            color,
            letterSpacing: '0.1em',
            textTransform: 'uppercase',
            marginBottom: '12px',
          }}
        >
          {phase}
        </p>
        <h3
          style={{
            fontSize: 'clamp(1.2rem, 3vw, 1.6rem)',
            fontWeight: 600,
            color: '#f5f5f7',
            letterSpacing: '-0.02em',
            marginBottom: '12px',
          }}
        >
          {title}
        </h3>
        <p style={{ fontSize: '14px', color: '#a1a1a6', maxWidth: '400px', margin: '0 auto' }}>
          {description}
        </p>
        <div
          style={{
            display: 'inline-block',
            marginTop: '20px',
            background: CARD_BG,
            border: `1px solid ${BORDER}`,
            borderRadius: '8px',
            padding: '6px 16px',
            fontSize: '12px',
            color: '#a1a1a6',
          }}
        >
          Pending pipeline completion
        </div>
      </div>
    </div>
  );
}

// ── Page ─────────────────────────────────────────────────────────────────────

/**
 * DashboardPage
 *
 * Phase 1/2/3 analytics dashboard. Reads live Phase 1 data from the
 * phase1_summary.json file and displays Phase 2/3 as pending.
 *
 * @returns {Promise<JSX.Element>}
 */
export default async function DashboardPage() {
  const [phase1Result, phase2Result, phase3Result] = await Promise.all([
    getPhase1Summary(),
    getPhase2Summary(),
    getPhase3Summary(),
  ]);

  return (
    <>
      <NavBar />
      <main
        style={{
          minHeight: '100vh',
          background: PAGE_BG,
          paddingTop: '52px', // NavBar height offset
        }}
      >
        {/* ── PAGE HEADER ── */}
        <div style={{ padding: '48px 24px' }}>
          <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
            <p
              style={{
                fontSize: '11px',
                letterSpacing: '0.3em',
                textTransform: 'uppercase',
                color: '#a1a1a6',
                marginBottom: '12px',
              }}
            >
              Analytics
            </p>
            {/* Title removed per request */}
            {/* Intro paragraph and back link removed per request */}
          </div>
        </div>

        {/* ── PHASE 1 PANEL ── */}
        <section
          id="dashboard-phase1"
          aria-label="Phase 1 Analytics"
          style={{ padding: '0 24px 80px' }}
        >
          <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
            <PhaseBadge
              phase="Phase 1"
              label="Technology Identification &amp; Growth Tracking"
              color={PHASE1_COLOR}
              status="complete"
            />

            {phase1Result.success ? (
              <>
                <div style={{ marginBottom: '28px' }}>
                  <ShadcnDashboardBlock summary={phase1Result.data} />
                </div>
                {/* Do not show the Top-5 clusters chart or the growth chart on the dashboard — keep them on the introduction page */}
                <Phase1ClusteringSummary summary={phase1Result.data} showTop5={false} showGrowth={false} />
              </>
            ) : (
              <div
                style={{
                  background: SURFACE,
                  border: `1px solid ${BORDER}`,
                  borderRadius: '14px',
                  padding: '32px',
                  textAlign: 'center',
                }}
              >
                <p style={{ fontSize: '14px', color: '#a1a1a6', lineHeight: 1.6 }}>
                  Phase 1 summary not yet available.
                  <br />
                  Run{' '}
                  <code
                    style={{
                      fontFamily: '"SF Mono", "JetBrains Mono", monospace',
                      color: PHASE1_COLOR,
                      fontSize: '12px',
                    }}
                  >
                    python tools/export_phase1_summary.py
                  </code>{' '}
                  to generate it.
                </p>
              </div>
            )}
          </div>
        </section>

        {/* ── DIVIDER ── */}
        <div style={{ maxWidth: '1200px', margin: '0 auto 80px', padding: '0 24px' }}>
          <div style={{ height: '1px', background: BORDER }} />
        </div>

        {/* ── PHASE 2 PANEL ── */}
        <section
          id="dashboard-phase2"
          aria-label="Phase 2 Analytics"
          style={{ padding: '0 24px 80px' }}
        >
          <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
            <PhaseBadge
              phase="Phase 2"
              label="Drivers of Sustained Growth"
              color={PHASE2_COLOR}
              status={phase2Result.success ? 'complete' : 'pending'}
            />

            {phase2Result.success ? (
              <Phase2DriversSummary summary={phase2Result.data} />
            ) : (
              <PhasePlaceholder
                phase="Phase 2"
                title="Drivers of Sustained Growth"
                description="Primary results and supporting analysis will appear here once the Phase 2 notebook has been run and the current export files (phase2_features.parquet, phase2_focal_inference.csv, phase2_coefficients.csv, phase2_performance.csv, and the supporting summary CSVs) are present in data/outputs/phase2/."
                color={PHASE2_COLOR}
              />
            )}
          </div>
        </section>

        {/* ── DIVIDER ── */}
        <div style={{ maxWidth: '1200px', margin: '0 auto 80px', padding: '0 24px' }}>
          <div style={{ height: '1px', background: BORDER }} />
        </div>

        {/* ── PHASE 3 PANEL ── */}
        <section
          id="dashboard-phase3"
          aria-label="Phase 3 Analytics"
          style={{ padding: '0 24px 80px' }}
        >
          <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
            <PhaseBadge
              phase="Phase 3"
              label="Assessment of Emerging Technologies"
              color={PHASE3_COLOR}
              status={phase3Result.success ? 'complete' : 'pending'}
            />

            {phase3Result.success ? (
              <Phase3ScoringSummary summary={phase3Result.data} />
            ) : (
              <PhasePlaceholder
                phase="Phase 3"
                title="Assessment of Emerging Technologies"
                description="Relative growth likelihood scores (ranked by cluster) will appear here once phase3_scoring.ipynb is complete and phase3_summary.json has been exported to data/outputs/phase3/."
                color={PHASE3_COLOR}
              />
            )}
          </div>
        </section>

        {/* ── FOOTER ── */}
        <footer
          style={{
            borderTop: `1px solid ${BORDER}`,
            padding: '32px 24px',
            textAlign: 'center',
          }}
        >
          <p style={{ fontSize: '12px', color: '#a1a1a6' }}>
            Data source: PatentView / USPTO · Phase 1 Parquet outputs confirmed ·{' '}
            <Link href="/" style={{ color: '#2997ff', textDecoration: 'none' }}>
              Back to overview
            </Link>
          </p>
        </footer>
      </main>
    </>
  );
}
