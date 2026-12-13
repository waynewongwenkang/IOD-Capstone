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
import { getPhase2Summary } from '@/lib/phase2-service';
import { getPhase3Summary } from '@/lib/phase3-service';
import LeaderboardTable from '@/app/components/phases/Phase3ScoringSummary/LeaderboardTable';
import type { ScoringValidationMetrics } from '@/app/components/phases/Phase3ScoringSummary/ScoringValidationModal';
import PseudoSemanticSection from '@/app/components/phases/Phase3ScoringSummary/PseudoSemanticSection';
import ScoreInterpretationSection from '@/app/components/phases/Phase3ScoringSummary/ScoreInterpretationSection';
import Phase3ClosingSection from '@/app/components/phases/Phase3ScoringSummary/Phase3ClosingSection';
// navigation removed — no SectionNav

const SCORING_STEPS = [
  {
    step: '01',
    title: 'Select recent clusters',
    detail:
      'Choose clusters first observed in 2021–2023 with enough early-stage history for scoring.',
  },
  {
    step: '02',
    title: 'Extract early-stage signals',
    detail:
      'Use Years 0–2 only to measure early scale, growth, and quality.',
  },
  {
    step: '03',
    title: 'Apply Phase 2 models',
    detail:
      'Apply logistic regression for survival and ridge models for impact and quality.',
  },
  {
    step: '04',
    title: 'Combine into one score',
    detail:
      'Convert the three model outputs into percentile scores and average them into a Growth Potential Score (0–100).',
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
  const [phase2Result, phase3Result] = await Promise.all([
    getPhase2Summary(),
    getPhase3Summary(),
  ]);

  let validationMetrics: ScoringValidationMetrics | undefined;
  if (phase3Result.success && phase3Result.data) {
    const p2Perf = phase2Result.success && phase2Result.data ? phase2Result.data.modelPerformance : [];
    const findPerf = (target: string, metric: string): number | null => {
      const row = p2Perf.find(
        (r) =>
          r.model.toLowerCase().includes(target.toLowerCase()) &&
          r.metric.toLowerCase() === metric.toLowerCase()
      );
      return typeof row?.value === 'number' && Number.isFinite(row.value) ? row.value : null;
    };
    validationMetrics = {
      heldOutSurvivalRocAuc: findPerf('Survival', 'ROC-AUC'),
      heldOutImpactR2: findPerf('Impact', 'R2'),
      heldOutQualityR2: findPerf('Quality', 'R2'),
      inSampleSurvivalRocAuc:
        phase3Result.data.provenance?.inSampleTrainingSurvivalAucRoc ??
        (Number.isFinite(phase3Result.data.survivalAucRoc) ? phase3Result.data.survivalAucRoc : null),
      phase2RunId: phase3Result.data.provenance?.phase2RunId ?? (phase2Result.success ? phase2Result.data.phase2RunId : undefined),
      phase3RunId: phase3Result.data.provenance?.phase3RunId,
      taxonomyTrack: phase3Result.data.provenance?.taxonomyTrack,
      methodologyLabel: phase3Result.data.provenance?.methodologyLabel,
      validationSplit: '80/20, non-temporal',
    };
  }
  return (
    <section id="phase3" style={{ background: '#000000' }}>
      {/* ── HERO PANEL ── */}
      <div
        style={{
          minHeight: 'calc(100vh - 52px)',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '64px 24px',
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
              maxWidth: '600px',
              margin: '0 auto 20px',
            }}
          >
            The Phase 2 model is applied to recent technology clusters (2021–2023) using{' '}
            <strong style={{ color: '#f5f5f7', fontWeight: 500 }}>early-stage signals only</strong>.
            Each cluster receives a Growth Potential Score (0–100) based on Phase 2 relationships.
            <br /><br />
            These rankings are historical model-based assessments within the 2021–2023 observation cohort — not validated prospective forecasts. Under Path A, scoring inherits Phase 2 lifetime citation leakage and a retrospectively constructed taxonomy.
          </p>

          {/* Supporting note */}
          <p
            style={{
              fontSize: '13px',
              color: '#6e6e73',
              maxWidth: '520px',
              margin: '0 auto 32px',
              lineHeight: 1.6,
            }}
          >
            Displayed on a 0–100 scale for readability.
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
              'Phase 2 relationships applied',
              '2021–2023 simulation slice',
              'Early-stage signals only (Years 0–2)',
              'Relative scoring, not prediction',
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
      <div id="phase3-scoring-process" style={{ background: '#1d1d1f', padding: '48px 24px', minHeight: 'calc(100vh - 52px)', display: 'flex', alignItems: 'center' }}>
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
            Four steps. One score.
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
                  padding: '18px 24px',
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
                  <p style={{ fontSize: '14px', color: '#d1d1d6', lineHeight: 1.5, margin: 0 }}>
                    {s.detail}
                  </p>
                </div>
              </li>
            ))}
          </ol>

          {/* Muted footer: clarify Path A cohort and leakage boundaries */}
          <p
            style={{
              fontSize: '13px',
              color: '#9ea1a4',
              textAlign: 'center',
              marginTop: '18px',
              maxWidth: '820px',
              marginLeft: 'auto',
              marginRight: 'auto',
            }}
          >
            Scores apply fixed 1976-anchor models to the 2021–2023 cohort; under Path A, inherited lifetime citation leakage and retrospective clustering apply.
          </p>
        </div>
      </div>

      {/* ── SCORE INTERPRETATION ── */}
      <div id="phase3-score-interpretation" style={{ background: '#000000', padding: '48px 24px', minHeight: 'calc(100vh - 52px)', display: 'flex', alignItems: 'center' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto', width: '100%' }}>
          <ScoreInterpretationSection />
        </div>
      </div>

      {/* ── RESULTS / OUTPUTS ── */}
      <div id="phase3-outputs" style={{ background: '#000000', padding: '48px 24px', minHeight: 'calc(100vh - 52px)', display: 'flex', alignItems: 'center' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto', width: '100%' }}>
          {phase3Result.success && phase3Result.data ? (
            <>
              <div
                data-testid="phase3-provenance-banner"
                style={{
                  background: 'rgba(255, 214, 10, 0.08)',
                  border: '1px solid rgba(255, 214, 10, 0.32)',
                  borderRadius: 14,
                  padding: '14px 18px',
                  marginBottom: 24,
                }}
              >
                <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                  <span style={{ fontSize: 11, fontWeight: 700, color: '#ffd60a', letterSpacing: '0.06em', textTransform: 'uppercase' }}>
                    {phase3Result.data.provenance?.methodologyLabel ?? 'Historical Methodology Reproduction — Path A'}
                  </span>
                  {phase3Result.data.provenance?.phase3RunId && (
                    <span style={{ fontSize: 11, color: '#a1a1a6', fontFamily: '"SF Mono","JetBrains Mono",monospace' }}>
                      Run: {phase3Result.data.provenance.phase3RunId} · Track: {phase3Result.data.provenance.taxonomyTrack} · Phase 2: {phase3Result.data.provenance.phase2RunId}
                    </span>
                  )}
                </div>
                <p style={{ margin: 0, fontSize: 12, color: '#d1d5db', lineHeight: 1.55 }}>
                  GPS rankings reproduce the historical Path A specification on canonical v2 TF-IDF clusters and are not validated forecasts of future commercial success; survival outputs are not calibrated real-world probabilities. Known limitations: lifetime citation leakage, 2021–2023 citation censoring, covariate shift (1976-anchor scaler), retrospective subject taxonomy, non-temporal model validation, historical ddof=0 inference volatility vs ddof=1 training volatility, and equal 1/3 GPS weighting.
                </p>
              </div>
              <LeaderboardTable
                leaderboard={phase3Result.data.leaderboard}
                displayLimit={10}
                validationMetrics={validationMetrics}
              />
            </>
          ) : (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '48px 0' }}>
              <p style={{ fontSize: 14, color: '#6e6e73', textAlign: 'center' }}>
                Leaderboard not yet available. Run the Phase 3 notebook to generate outputs.
              </p>
            </div>
          )}
        </div>
      </div>

      {/* ── CLUSTER INTERPRETATION ── */}
      <div id="phase3-semantic-search">
        <PseudoSemanticSection />
      </div>

      {/* ── CLOSING — Limitations & Applications ── */}
      <div id="phase3-closing">
        <Phase3ClosingSection />
      </div>

      {/* SectionNav removed */}
    </section>
  );
}
