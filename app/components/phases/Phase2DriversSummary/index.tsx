/**
 * @file index.tsx  (Phase2DriversSummary)
 * @description Phase 2 dashboard component — Drivers of Sustained Growth.
 *
 * Renders a four-section layout derived from the four Phase 2 data files:
 *
 *   1. Overview strip   — total clusters, survival rate, key counts
 *   2. The Trilemma     — CoefficientsChart: feature influence across outcomes
 *   3. Model Validity   — ModelPerformanceCards: accuracy metrics per model
 *   4. Hypothesis Tests — HypothesisTestsTable: statistical significance results
 *
 * Server Component — receives pre-fetched Phase2Summary from the parent.
 * Charts are lazy-loaded (client-only) via dynamic import.
 *
 * @module components/phases/Phase2DriversSummary
 *
 * @example
 * <Phase2DriversSummary summary={phase2Summary} />
 */

import React from 'react';
import dynamic from 'next/dynamic';

import type { Phase2Summary } from '@/types';
import ModelPerformanceCards from './ModelPerformanceCards';
import HypothesisTestsTable from './HypothesisTestsTable';
import HypothesisSummaryPanel from './HypothesisSummaryPanel';

const CoefficientsChart = dynamic(
  () => import('./CoefficientsChart.client'),
  { ssr: false }
);

const AnchorResultsChart = dynamic(
  () => import('./AnchorResultsChart.client'),
  { ssr: false }
);

interface Phase2DriversSummaryProps {
  summary: Phase2Summary;
}

// ── Design tokens (Apple AirPods Max palette) ────────────────────────────────

const SURFACE = '#1d1d1f';
const CARD_BG = '#2c2c2e';
const BORDER = '#3a3a3c';
const TEXT_PRIMARY = '#f5f5f7';
const TEXT_SECONDARY = '#a1a1a6';
const TEXT_MUTED = '#a1a1a6';
const PHASE2_COLOR = '#ffd60a';  // Apple yellow — Phase 2 accent

// ── Stat card ─────────────────────────────────────────────────────────────────

function StatCard({
  value,
  label,
  accent,
}: {
  value: string | number;
  label: string;
  accent?: string;
}) {
  return (
    <div
      style={{
        background: CARD_BG,
        border: `1px solid ${BORDER}`,
        borderRadius: 14,
        padding: '20px 24px',
        display: 'flex',
        flexDirection: 'column',
        gap: 4,
        flex: '1 1 0',
        minWidth: 140,
      }}
    >
      <span
        style={{
          fontSize: 28,
          fontWeight: 700,
          letterSpacing: '-0.03em',
          color: accent ?? TEXT_PRIMARY,
          fontVariantNumeric: 'tabular-nums',
          lineHeight: 1,
        }}
      >
        {value}
      </span>
      <span style={{ fontSize: 12, color: TEXT_MUTED, letterSpacing: '0.02em' }}>{label}</span>
    </div>
  );
}

// ── Section wrapper ───────────────────────────────────────────────────────────

function Section({
  title,
  subtitle,
  children,
}: {
  title: string;
  subtitle?: string;
  children: React.ReactNode;
}) {
  return (
    <div>
      <div style={{ marginBottom: 20 }}>
        <h3
          style={{
            fontSize: 17,
            fontWeight: 600,
            color: TEXT_PRIMARY,
            letterSpacing: '-0.02em',
            margin: 0,
          }}
        >
          {title}
        </h3>
        {subtitle && (
          <p style={{ fontSize: 13, color: TEXT_SECONDARY, marginTop: 4 }}>{subtitle}</p>
        )}
      </div>
      {children}
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

/**
 * Phase2DriversSummary
 *
 * Displays all Phase 2 analytical outputs in a single scrollable block:
 * overview stats, the Trilemma chart, model performance cards, and
 * the hypothesis tests table.
 *
 * @param {Phase2DriversSummaryProps} props
 * @returns {JSX.Element}
 */
export default function Phase2DriversSummary({ summary }: Phase2DriversSummaryProps) {
  const {
    totalClusters,
    sustainedCount,
    notSustainedCount,
    modelCoefficients,
    modelPerformance,
    hypothesisTests,
    hypothesisSummary,
    anchorResults,
    taxonomyTrack,
    phase1RunId,
    phase2RunId,
    methodologyLabel,
    inSampleTrainingSurvivalAucRoc,
    anchorFailures,
  } = summary;

  const survivalRate =
    totalClusters > 0
      ? ((sustainedCount / totalClusters) * 100).toFixed(1) + '%'
      : '—';

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 48 }}>

      {/* ── 0. Methodological Transparency & Provenance Banner (O06C.3) ──── */}
      <div
        role="note"
        aria-label="Phase 2 Analytical Provenance and Limitations"
        style={{
          background: 'rgba(255, 214, 10, 0.08)',
          border: '1px solid rgba(255, 214, 10, 0.35)',
          borderRadius: 14,
          padding: '16px 20px',
          display: 'flex',
          flexDirection: 'column',
          gap: 8,
        }}
      >
        <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10 }}>
          <span style={{ fontSize: 12, fontWeight: 700, color: '#ffd60a', letterSpacing: '0.04em', textTransform: 'uppercase' }}>
            {methodologyLabel ?? 'Historical Methodology Reproduction — Path A'}
          </span>
          {phase2RunId && (
            <span style={{ fontSize: 11, color: '#a1a1a6', fontFamily: '"SF Mono","JetBrains Mono",monospace' }}>
              Run: {phase2RunId} · Track: {taxonomyTrack ?? 'tfidf'} · Phase 1: {phase1RunId ?? '—'}
            </span>
          )}
        </div>
        <p style={{ margin: 0, fontSize: 12, color: '#d1d5db', lineHeight: 1.6 }}>
          Associations shown below reproduce the historical Phase 2 methodology on canonical v2 TF-IDF clusters and do not establish causation or constitute a validated prospective prediction model. Known limitations: lifetime citation leakage, raw patent volume confounding, non-temporal 80/20 model validation, recent-year citation censoring, and retrospectively constructed subject taxonomy.
        </p>
      </div>

      {/* ── 1. Overview strip ─────────────────────────────────────────────── */}
      <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap' }}>
        <StatCard value={totalClusters} label="Clusters Analysed" />
        <StatCard value={sustainedCount} label="Sustained Growth" accent="#30d158" />
        <StatCard value={notSustainedCount} label="Tapered / Short-lived" accent="#ff453a" />
        <StatCard value={survivalRate} label="Survival Rate" accent={PHASE2_COLOR} />
      </div>

      {/* ── 2. The Trilemma ───────────────────────────────────────────────── */}
      <div
        style={{
          background: SURFACE,
          border: `1px solid ${BORDER}`,
          borderRadius: 18,
          padding: '28px 24px',
        }}
      >
        <Section
          title="The Technology Trilemma"
          subtitle="Standardised association of each early-stage feature across the three outcome models — Survival, Impact, and Quality. Trade-offs appear when a feature associates positively with one outcome but negatively with another."
        >
          <div style={{ marginTop: 8 }}>
            <CoefficientsChart coefficients={modelCoefficients} />
          </div>
        </Section>
      </div>

      {/* ── 3. Model validity ─────────────────────────────────────────────── */}
      <Section
        title="Model Validity"
        subtitle={`80/20 stratified random split on the 1976 baseline anchor (historical reproduction, not prospective out-of-time validation).${typeof inSampleTrainingSurvivalAucRoc === 'number' ? ` Full 1976 in-sample Survival AUC-ROC: ${inSampleTrainingSurvivalAucRoc.toFixed(4)}.` : ''}`}
      >
        <ModelPerformanceCards performance={modelPerformance} />
      </Section>

      {/* ── 4. Hypothesis tests ──────────────────────────────────────────── */}
      <Section
        title="Hypothesis Tests"
        subtitle="Two-sided focal association tests on the 1976 baseline anchor (statistical significance indicates association under this specification, not causal proof). Features marked *** have p < 0.01."
      >
        <HypothesisTestsTable hypothesisTests={hypothesisTests} />
      </Section>

      {/* ── 5. Rules of the Game (hypothesis summary) ─────────────────────── */}
      {hypothesisSummary && hypothesisSummary.length > 0 && (
        <div
          style={{
            background: SURFACE,
            border: `1px solid ${BORDER}`,
            borderRadius: 18,
            padding: '28px 24px',
          }}
        >
          <Section
            title="Rules of the Game (Signal-to-Noise Stability)"
            subtitle="Signal-to-Noise Ratio (SNR) stability across valid rolling anchor years (1976–2015). Universal drivers maintain |SNR| ≥ 2; Moderate drivers 1 ≤ |SNR| < 2; Weak / Era-Dependent signals have |SNR| < 1."
          >
            <HypothesisSummaryPanel rows={hypothesisSummary} />
          </Section>
        </div>
      )}

      {/* ── 6. Historical Signal Explorer (anchor results) ────────────────── */}
      {anchorResults && anchorResults.length > 0 && (
        <div
          style={{
            background: SURFACE,
            border: `1px solid ${BORDER}`,
            borderRadius: 18,
            padding: '28px 24px',
          }}
        >
          <Section
            title="Historical Signal Explorer"
            subtitle="Standardised regression coefficients across valid rolling anchor years (1976–2015)."
          >
            <AnchorResultsChart anchorResults={anchorResults} />
            {anchorFailures && anchorFailures.length > 0 && (
              <div
                style={{
                  marginTop: 14,
                  padding: '10px 14px',
                  borderRadius: 10,
                  background: 'rgba(255, 69, 58, 0.08)',
                  border: '1px solid rgba(255, 69, 58, 0.3)',
                  fontSize: 12,
                  color: '#fca5a5',
                  lineHeight: 1.5,
                }}
              >
                <strong>Omitted / Failed Rolling Anchors ({anchorFailures.length}):</strong>{' '}
                {anchorFailures.map((f) => `Anchor ${f.anchor_year} (${f.test_id}): ${f.error}`).join(' · ')}
              </div>
            )}
          </Section>
        </div>
      )}

    </div>
  );
}
