/**
 * @file LeaderboardTable.tsx
 * @description Phase 3 results leaderboard — top clusters ranked by Growth Potential Score.
 *
 * Powered by phase3_scored_clusters.parquet (via DuckDB). Falls back to
 * phase3_leaderboard.csv when Parquet is unavailable (pct_rank fields will be 0).
 *
 * Displayed columns (exact notebook fields → display scale):
 *   Rank                 → growth_potential_rank
 *   Cluster              → cluster_name (clickable → ClusterProfileDrawer)
 *   Top Terms            → top_terms (3-term preview + "+N" secondary chip)
 *   Growth Potential Score → growth_potential_score × 100 (0–100)
 *   Survival Percentile  → survival_pct_rank × 100 (0–100)
 *   Impact Percentile    → impact_pct_rank × 100 (0–100)
 *   Quality Percentile   → quality_pct_rank × 100 (0–100)
 *
 * All four numeric score columns use the same 0–100 percentile scale so they
 * are directly comparable. Raw model outputs (pred_survival_probability etc.)
 * are NOT displayed.
 *
 * Visual rules:
 *   - Top 3: left accent border (GPS color) + faint blue wash
 *   - Rows 4+: consistent, subdued styling
 *   - Numeric columns: right-aligned, monospaced
 *   - Growth Potential Score: primary signal, colored by value
 *   - Cluster name: clickable button — opens ClusterProfileDrawer
 *
 * Client Component — manages ClusterProfileDrawer open/close state.
 *
 * @module components/phases/Phase3ScoringSummary
 */

'use client';

import React, { useState } from 'react';
import type { TechScore } from '@/types';
import TopTermsCell from './TopTermsCell';
import ClusterProfileDrawer from './ClusterProfileDrawer';
import ScoringValidationModal, { type ScoringValidationMetrics } from './ScoringValidationModal';

interface Props {
  leaderboard: TechScore[];
  /** Maximum rows to show. Default: 10 */
  displayLimit?: number;
  /** Active-run model validation metrics for ScoringValidationModal */
  validationMetrics?: ScoringValidationMetrics;
}

// ── Design tokens ─────────────────────────────────────────────────────────────

const BG_TABLE    = '#0d0d0f';
const BG_HEADER   = '#111113';
const BG_TOP3_ROW = 'rgba(41,151,255,0.04)';
const BORDER_DIM  = '#1a1a1d';
const BORDER_CARD = '#2c2c2e';

const TEXT_PRIMARY   = '#f5f5f7';
const TEXT_SECONDARY = '#d1d1d6';
const TEXT_MUTED     = '#6e6e73';
const TEXT_MID       = '#8e8e93';
const ACCENT_BLUE    = '#2997ff';

const MONO = '"SF Mono","JetBrains Mono","Fira Code",monospace';

// ── Helpers ───────────────────────────────────────────────────────────────────

/** Color thresholds for Growth Potential Score (0–100 display scale) */
function gpsColor(score0to1: number): string {
  const pct = score0to1 * 100;
  if (pct >= 70) return '#30d158';   // --success
  if (pct >= 40) return '#ffd60a';   // --warning
  return '#ff453a';                  // --error
}

// ── Column layout ─────────────────────────────────────────────────────────────
// Rank | Cluster | Top Terms | Growth Potential | Survival | Impact | Quality
const GRID = '44px minmax(150px, 1.3fr) minmax(150px, 2fr) 86px 80px 72px 72px';

// ── Header cell style ─────────────────────────────────────────────────────────

const TH_BASE: React.CSSProperties = {
  fontSize:      11,
  fontWeight:    700,
  letterSpacing: '0.06em',
  textTransform: 'uppercase',
  color:         TEXT_MID,
  lineHeight:    1.3,
};

// ── Main component ────────────────────────────────────────────────────────────

export default function LeaderboardTable({ leaderboard, displayLimit = 10, validationMetrics }: Props) {
  const rows = leaderboard.slice(0, displayLimit);

  // ── Drawer state ────────────────────────────────────────────────────────────
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const selectedRow = selectedId !== null
    ? leaderboard.find((s) => s.cluster_label === selectedId) ?? null
    : null;

  if (!rows.length) {
    return (
      <div style={{ textAlign: 'center', padding: '80px 24px', color: TEXT_MUTED, fontSize: 14 }}>
        Leaderboard data not yet available.
      </div>
    );
  }

  return (
    <div>

      {/* ── Page header ────────────────────────────────────────────────────── */}
      <div style={{ marginBottom: 36 }}>
        <p style={{ fontSize: 11, letterSpacing: '0.3em', textTransform: 'uppercase', color: ACCENT_BLUE, marginBottom: 12 }}>
          Phase 3 Outputs
        </p>
        <h3
          style={{
            fontSize:      'clamp(1.6rem, 4vw, 2.2rem)',
            fontWeight:    600,
            letterSpacing: '-0.025em',
            lineHeight:    1.15,
            color:         TEXT_PRIMARY,
            marginBottom:  10,
          }}
        >
          Top emerging clusters by Growth Potential Score{' '}
          <span style={{ fontSize: '0.55em', fontWeight: 400, color: '#BFC7D5', letterSpacing: '0.01em', verticalAlign: 'middle' }}>(Anchor 1976)</span>
        </h3>
        <p style={{ fontSize: 16, color: '#c7c7cc', marginBottom: 6, lineHeight: 1.5 }}>
          Ranked within the 2021–2023 cohort using early-stage signals only.
        </p>
        <p style={{ fontSize: 14, color: '#8e8e93', marginBottom: 16 }}>
          Growth Potential Score combines survival, impact, and quality percentiles.
        </p>

        {/* ── Validation trigger ─────────────────────────────────────────── */}
        <ScoringValidationModal validationMetrics={validationMetrics} />
      </div>

      {/* ── Table card ─────────────────────────────────────────────────────── */}
      <div
        style={{
          background:   BG_TABLE,
          border:       `1px solid ${BORDER_CARD}`,
          borderRadius: 18,
          overflow:     'hidden',
        }}
      >
        {/* Horizontal scroll wrapper for narrow viewports */}
        <div style={{ overflowX: 'auto' }}>
          <div style={{ minWidth: 760 }}>

            {/* ── Column headers ─────────────────────────────────────────── */}
            <div
              style={{
                display:             'grid',
                gridTemplateColumns: GRID,
                columnGap:           16,
                padding:             '13px 24px',
                borderBottom:        `1px solid ${BORDER_CARD}`,
                background:          BG_HEADER,
                /* Left border placeholder to align with data rows */
                borderLeft:          '2px solid transparent',
              }}
            >
              <span style={{ ...TH_BASE, textAlign: 'right' }}>Rank</span>
              <span style={TH_BASE}>Cluster</span>
              <span style={TH_BASE}>Top Terms</span>
              <span style={{ ...TH_BASE, textAlign: 'right' }}>
                Growth<br />Potential
              </span>
              <span style={{ ...TH_BASE, textAlign: 'right' }}>
                Survival<br />Pctile
              </span>
              <span style={{ ...TH_BASE, textAlign: 'right' }}>
                Impact<br />Pctile
              </span>
              <span style={{ ...TH_BASE, textAlign: 'right' }}>
                Quality<br />Pctile
              </span>
            </div>

            {/* ── Data rows ──────────────────────────────────────────────── */}
            {rows.map((score, idx) => {
              const isTop3  = score.growth_potential_rank <= 3;
              const col     = gpsColor(score.growth_potential_score);
              const gps     = Math.round(score.growth_potential_score * 100);
              const survPct = Math.round(score.survival_pct_rank * 100);
              const impPct  = Math.round(score.impact_pct_rank * 100);
              const qualPct = Math.round(score.quality_pct_rank * 100);
              const isLast  = idx === rows.length - 1;

              return (
                <div
                  key={score.cluster_label}
                  style={{
                    display:             'grid',
                    gridTemplateColumns: GRID,
                    columnGap:           16,
                    padding:             '15px 24px',
                    borderBottom:        isLast ? 'none' : `1px solid ${BORDER_DIM}`,
                    background:          isTop3 ? BG_TOP3_ROW : 'transparent',
                    borderLeft:          isTop3 ? `2px solid ${col}` : '2px solid transparent',
                    alignItems:          'center',
                  }}
                >
                  {/* Rank */}
                  <span
                    style={{
                      fontSize:   13,
                      fontWeight: 700,
                      fontFamily: MONO,
                      color:      isTop3 ? col : TEXT_MUTED,
                      textAlign:  'right',
                    }}
                  >
                    {score.growth_potential_rank}
                  </span>

                  {/* Cluster name — clickable, opens ClusterProfileDrawer */}
                  <button
                    onClick={() => setSelectedId(score.cluster_label)}
                    title={`Open profile for ${score.cluster_name}`}
                    style={{
                      background:   'none',
                      border:       'none',
                      cursor:       'pointer',
                      padding:      0,
                      textAlign:    'left',
                      fontSize:     13,
                      fontWeight:   isTop3 ? 600 : 500,
                      color:        isTop3 ? TEXT_PRIMARY : TEXT_SECONDARY,
                      overflow:     'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace:   'nowrap',
                      textDecoration: 'none',
                      transition:   'color 0.15s ease',
                      width:        '100%',
                    }}
                    onMouseOver={(e) => {
                      (e.currentTarget as HTMLButtonElement).style.color = ACCENT_BLUE;
                    }}
                    onMouseOut={(e) => {
                      (e.currentTarget as HTMLButtonElement).style.color = isTop3 ? TEXT_PRIMARY : TEXT_SECONDARY;
                    }}
                  >
                    {score.cluster_name}
                  </button>

                  {/* Top Terms — compact preview + secondary terms popup */}
                  <TopTermsCell
                    terms={score.top_terms}
                    clusterName={score.cluster_name}
                  />

                  {/* Growth Potential Score — primary signal, colored */}
                  <span
                    style={{
                      fontSize:   15,
                      fontWeight: 700,
                      fontFamily: MONO,
                      color:      col,
                      textAlign:  'right',
                    }}
                  >
                    {gps}
                  </span>

                  {/* Survival Percentile */}
                  <span
                    style={{
                      fontSize:   13,
                      fontWeight: 500,
                      fontFamily: MONO,
                      color:      isTop3 ? TEXT_SECONDARY : TEXT_MID,
                      textAlign:  'right',
                    }}
                  >
                    {survPct}
                  </span>

                  {/* Impact Percentile */}
                  <span
                    style={{
                      fontSize:   13,
                      fontWeight: 500,
                      fontFamily: MONO,
                      color:      isTop3 ? TEXT_SECONDARY : TEXT_MID,
                      textAlign:  'right',
                    }}
                  >
                    {impPct}
                  </span>

                  {/* Quality Percentile */}
                  <span
                    style={{
                      fontSize:   13,
                      fontWeight: 500,
                      fontFamily: MONO,
                      color:      isTop3 ? TEXT_SECONDARY : TEXT_MID,
                      textAlign:  'right',
                    }}
                  >
                    {qualPct}
                  </span>
                </div>
              );
            })}

          </div>
        </div>
      </div>

      {/* ── Footer note ────────────────────────────────────────────────────── */}
      <p
        style={{
          fontSize:   13,
          color:      '#8e8e93',
          textAlign:  'center',
          marginTop:  20,
          lineHeight: 1.65,
        }}
      >
        Click a cluster name to view its full profile. Rankings are comparative and should not be interpreted as guaranteed future outcomes.
      </p>

      {/* ── Cluster profile drawer ─────────────────────────────────────────── */}
      <ClusterProfileDrawer
        clusterId={selectedId}
        preview={selectedRow ? {
          clusterName:  selectedRow.cluster_name,
          gps:          Math.round(selectedRow.growth_potential_score * 100),
          survivalPct:  Math.round(selectedRow.survival_pct_rank    * 100),
          impactPct:    Math.round(selectedRow.impact_pct_rank      * 100),
          qualityPct:   Math.round(selectedRow.quality_pct_rank     * 100),
          summaryBand:  selectedRow.summary_band,
          topTerms:     selectedRow.top_terms,
        } : undefined}
        onClose={() => setSelectedId(null)}
      />

    </div>
  );
}

