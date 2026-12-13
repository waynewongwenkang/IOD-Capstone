/**
 * @file ClusterProfileDrawer.tsx
 * @description Right-side drawer showing a full cluster profile for Phase 3 inspection.
 *
 * Triggered by clicking a cluster name in the Phase 3 leaderboard.
 * Fetches cluster detail from /api/phase3/cluster/:id on open.
 *
 * Sections:
 * 1. Header — cluster name, Growth Potential Score, percentile trio, summary band
 * 2. Top terms — full 15-term list from Phase 1 top_terms_by_cluster_tfidf.parquet
 * 3. Representative patents — up to 3 titles from Phase 1 cluster_assignments (2021–2023)
 *
 * Abstract is intentionally omitted — not present in connected data sources.
 *
 * @field-mapping
 * - clusterName           ← Phase 3 phase3_scored_clusters.cluster_name
 * - growthPotentialScore  ← Phase 3 growth_potential_score × 100 (display 0–100)
 * - survivalPctRank       ← Phase 3 survival_pct_rank × 100
 * - impactPctRank         ← Phase 3 impact_pct_rank × 100
 * - qualityPctRank        ← Phase 3 quality_pct_rank × 100
 * - topTerms              ← Phase 1 top_terms_by_cluster_tfidf (15 terms, scores stripped)
 * - representativePatents ← Phase 1 cluster_assignments (year 2021–2023, max 3 titles)
 *
 * Client Component — uses useState, useEffect, useRef.
 *
 * @module components/phases/Phase3ScoringSummary
 */

'use client';

import React, { useEffect, useRef, useState } from 'react';
import type { Phase3ClusterDetail, ApiResponse } from '@/types';

// ── Design tokens (Apple AirPods Max palette) ─────────────────────────────────

const BG_DRAWER   = '#161618';
const BG_SECTION  = '#1d1d1f';
const BG_CHIP     = '#2c2c2e';
const BORDER_DIM  = '#2c2c2e';
const BORDER_CARD = '#3a3a3c';

const TEXT_PRIMARY   = '#f5f5f7';
const TEXT_SECONDARY = '#d1d1d6';
const TEXT_MUTED     = '#6e6e73';
const ACCENT_BLUE    = '#2997ff';

const MONO = '"SF Mono","JetBrains Mono","Fira Code",monospace';

// ── Props ──────────────────────────────────────────────────────────────────────

interface Props {
  /** cluster_label of the selected cluster; null = drawer closed */
  clusterId: number | null;
  /** Leaderboard-sourced preview data — shown immediately before fetch completes */
  preview?: {
    clusterName: string;
    gps: number;
    survivalPct: number;
    impactPct: number;
    qualityPct: number;
    summaryBand: string;
    topTerms: string[];
  };
  onClose: () => void;
}

// ── GPS colour (same rule as leaderboard table) ────────────────────────────────

function gpsColor(score0to100: number): string {
  if (score0to100 >= 70) return '#30d158';
  if (score0to100 >= 40) return '#ffd60a';
  return '#ff453a';
}

// ── Section label helper ───────────────────────────────────────────────────────

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p
      style={{
        fontSize:      11,
        fontWeight:    700,
        letterSpacing: '0.09em',
        textTransform: 'uppercase',
        color:         '#8e8e93',
        marginBottom:  14,
      }}
    >
      {children}
    </p>
  );
}

// ── Main component ─────────────────────────────────────────────────────────────

export default function ClusterProfileDrawer({ clusterId, preview, onClose }: Props) {
  const [detail, setDetail]   = useState<Phase3ClusterDetail | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError]     = useState<string | null>(null);

  const drawerRef  = useRef<HTMLDivElement>(null);
  const prevIdRef  = useRef<number | null>(null);

  // Reset and fetch when clusterId changes
  useEffect(() => {
    if (clusterId === null) {
      // drawer closing — keep stale detail visible during slide-out
      return;
    }
    if (clusterId === prevIdRef.current && detail !== null) return;
    prevIdRef.current = clusterId;

    setDetail(null);
    setError(null);
    setLoading(true);

    fetch(`/api/phase3/cluster/${clusterId}`)
      .then<ApiResponse<Phase3ClusterDetail>>((r) => r.json())
      .then((res) => {
        if (res.success) {
          setDetail(res.data);
        } else {
          setError(res.error.message ?? 'Failed to load cluster detail');
        }
      })
      .catch((err: unknown) => {
        setError(err instanceof Error ? err.message : 'Network error');
      })
      .finally(() => setLoading(false));
  }, [clusterId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Trap Escape key
  useEffect(() => {
    if (clusterId === null) return;
    const handle = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handle);
    return () => document.removeEventListener('keydown', handle);
  }, [clusterId, onClose]);

  const isOpen = clusterId !== null;

  // Determine what to display in the header — either fetched detail or leaderboard preview
  const headerName     = detail?.clusterName     ?? preview?.clusterName     ?? '';
  const headerGps      = detail
    ? Math.round(detail.growthPotentialScore * 100)
    : (preview?.gps ?? 0);
  const headerSurv     = detail
    ? Math.round(detail.survivalPctRank * 100)
    : (preview?.survivalPct ?? 0);
  const headerImpact   = detail
    ? Math.round(detail.impactPctRank * 100)
    : (preview?.impactPct ?? 0);
  const headerQual     = detail
    ? Math.round(detail.qualityPctRank * 100)
    : (preview?.qualityPct ?? 0);
  const headerBand     = detail?.summaryBand     ?? preview?.summaryBand     ?? '';
  const headerTerms    = detail?.topTerms?.length ? detail.topTerms : (preview?.topTerms ?? []);

  return (
    <>
      {/* ── Backdrop ──────────────────────────────────────────────────────── */}
      <div
        aria-hidden="true"
        onClick={onClose}
        style={{
          position:   'fixed',
          inset:      0,
          background: 'rgba(0,0,0,0.55)',
          zIndex:     1100,
          opacity:    isOpen ? 1 : 0,
          pointerEvents: isOpen ? 'auto' : 'none',
          transition: 'opacity 0.28s ease',
        }}
      />

      {/* ── Drawer panel ─────────────────────────────────────────────────── */}
      <div
        ref={drawerRef}
        role="dialog"
        aria-modal="true"
        aria-label="Cluster profile"
        style={{
          position:    'fixed',
          top:         0,
          right:       0,
          bottom:      0,
          width:       'min(520px, 90vw)',
          background:  BG_DRAWER,
          borderLeft:  `1px solid ${BORDER_CARD}`,
          zIndex:      1200,
          overflowY:   'auto',
          transform:   isOpen ? 'translateX(0)' : 'translateX(100%)',
          transition:  'transform 0.28s cubic-bezier(0.4, 0, 0.2, 1)',
          display:     'flex',
          flexDirection: 'column',
        }}
      >
        {/* ── Close button ─────────────────────────────────────────────── */}
        <div
          style={{
            display:        'flex',
            justifyContent: 'space-between',
            alignItems:     'center',
            padding:        '20px 28px 0',
            flexShrink:     0,
          }}
        >
          <span
            style={{
              fontSize:      10,
              fontWeight:    700,
              letterSpacing: '0.12em',
              textTransform: 'uppercase',
              color:         ACCENT_BLUE,
            }}
          >
            Cluster profile
          </span>
          <button
            onClick={onClose}
            aria-label="Close cluster profile"
            style={{
              background:  'none',
              border:      `1px solid ${BORDER_CARD}`,
              borderRadius: 6,
              color:       TEXT_MUTED,
              cursor:      'pointer',
              fontSize:    12,
              padding:     '4px 10px',
              lineHeight:  1.5,
              transition:  'color 0.15s ease, border-color 0.15s ease',
            }}
            onMouseOver={(e) => {
              (e.currentTarget as HTMLButtonElement).style.color = TEXT_PRIMARY;
              (e.currentTarget as HTMLButtonElement).style.borderColor = BORDER_CARD;
            }}
            onMouseOut={(e) => {
              (e.currentTarget as HTMLButtonElement).style.color = TEXT_MUTED;
              (e.currentTarget as HTMLButtonElement).style.borderColor = BORDER_CARD;
            }}
          >
            ✕ Close
          </button>
        </div>

        {/* ── Scrollable body ──────────────────────────────────────────── */}
        <div style={{ padding: '20px 28px 48px', flex: 1 }}>

          {/* ── Header block ──────────────────────────────────────────── */}
          <div
            style={{
              background:   BG_SECTION,
              border:       `1px solid ${BORDER_DIM}`,
              borderRadius: 14,
              padding:      '22px 24px',
              marginBottom: 20,
            }}
          >
            <h2
              style={{
                fontSize:      'clamp(1.15rem, 3vw, 1.45rem)',
                fontWeight:    600,
                letterSpacing: '-0.02em',
                color:         TEXT_PRIMARY,
                lineHeight:    1.25,
                marginBottom:  16,
              }}
            >
              {headerName || `Cluster ${clusterId}`}
            </h2>

            {/* GPS score row */}
            <div style={{ display: 'flex', alignItems: 'baseline', gap: 12, marginBottom: 12 }}>
              <span style={{ fontSize: 11, color: TEXT_MUTED, letterSpacing: '0.05em', textTransform: 'uppercase' }}>
                Growth Potential Score
              </span>
              <span
                style={{
                  fontSize:   26,
                  fontWeight: 700,
                  fontFamily: MONO,
                  color:      gpsColor(headerGps),
                  lineHeight: 1,
                }}
              >
                {headerGps}
              </span>
            </div>

            {/* Percentile trio */}
            <div
              style={{
                display: 'flex',
                gap:     16,
                flexWrap: 'wrap',
                marginBottom: headerBand ? 12 : 0,
              }}
            >
              {[
                { label: 'Survival',  value: headerSurv },
                { label: 'Impact',    value: headerImpact },
                { label: 'Quality',   value: headerQual },
              ].map(({ label, value }) => (
                <div key={label} style={{ display: 'flex', flexDirection: 'column', gap: 3 }}>
                  <span style={{ fontSize: 11, color: '#8e8e93', textTransform: 'uppercase', letterSpacing: '0.07em', fontWeight: 600 }}>
                    {label}
                  </span>
                  <span style={{ fontSize: 18, fontWeight: 600, fontFamily: MONO, color: TEXT_SECONDARY }}>
                    {value}
                    <span style={{ fontSize: 11, fontWeight: 400, color: '#8e8e93', marginLeft: 3 }}>pctile</span>
                  </span>
                </div>
              ))}
            </div>

            {/* Summary band */}
            {headerBand && (
              <p style={{ fontSize: 12, color: '#8e8e93', marginTop: 8, fontStyle: 'italic' }}>
                {headerBand}
              </p>
            )}
          </div>

          {/* ── Top terms ──────────────────────────────────────────────── */}
          <div
            style={{
              background:   BG_SECTION,
              border:       `1px solid ${BORDER_DIM}`,
              borderRadius: 14,
              padding:      '22px 24px',
              marginBottom: 20,
            }}
          >
            <SectionLabel>Top terms</SectionLabel>

            {headerTerms.length > 0 ? (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 8px' }}>
                {headerTerms.map((term) => (
                  <span
                    key={term}
                    style={{
                      background:   BG_CHIP,
                      border:       `1px solid ${BORDER_CARD}`,
                      borderRadius: 6,
                      padding:      '5px 10px',
                      fontSize:     13,
                      color:        TEXT_SECONDARY,
                      fontWeight:   400,
                      lineHeight:   1.4,
                    }}
                  >
                    {term}
                  </span>
                ))}
              </div>
            ) : (
              <p style={{ fontSize: 13, color: TEXT_MUTED }}>
                {loading ? 'Loading terms…' : 'No terms available.'}
              </p>
            )}
          </div>

          {/* ── Representative patents ─────────────────────────────────── */}
          <div
            style={{
              background:   BG_SECTION,
              border:       `1px solid ${BORDER_DIM}`,
              borderRadius: 14,
              padding:      '22px 24px',
            }}
          >
            <SectionLabel>
              {detail?.titlesSource === 'phase3_scored_clusters_sample_title'
                ? 'Representative patent title'
                : 'Representative patents (2021–2023)'}
            </SectionLabel>

            {loading && !detail && (
              <p style={{ fontSize: 13, color: TEXT_MUTED }}>Loading…</p>
            )}

            {error && (
              <p style={{ fontSize: 13, color: '#ff453a' }}>
                Could not load patent data.
              </p>
            )}

            {!loading && !error && detail && (
              detail.representativePatents.length > 0 ? (
                <ol style={{ listStyle: 'none', padding: 0, margin: 0 }}>
                  {detail.representativePatents.map((pat, i) => (
                    <li
                      key={pat.patent_id ?? `rep-${i}`}
                      style={{
                        display:       'flex',
                        flexDirection: 'column',
                        gap:           6,
                        padding:       '16px 0',
                        borderBottom:  i < detail.representativePatents.length - 1
                          ? `1px solid ${BORDER_DIM}`
                          : 'none',
                      }}
                    >
                      {/* Patent title — primary, clearly readable */}
                      <span
                        style={{
                          fontSize:   15,
                          fontWeight: 500,
                          color:      TEXT_PRIMARY,
                          lineHeight: 1.55,
                        }}
                      >
                        {pat.title}
                      </span>
                      {/* Patent ID + year — secondary metadata (explicit unavailable state when null) */}
                      <span
                        style={{
                          fontSize:   12,
                          color:      '#aeaeb2',
                          fontFamily: MONO,
                        }}
                      >
                        {pat.patent_id !== null || pat.year !== null
                          ? `${pat.patent_id ?? 'ID unavailable'} · ${pat.year ?? 'Year unavailable'}`
                          : 'Patent ID & publication year unavailable in Phase 3 artifact'}
                      </span>
                    </li>
                  ))}
                </ol>
              ) : (
                <p style={{ fontSize: 13, color: TEXT_MUTED }}>
                  Representative patent titles are not available in the current connected dataset.
                </p>
              )
            )}

            {/* Traceability note */}
            {detail && detail.representativePatents.length > 0 && (
              <p style={{ fontSize: 10, color: '#4a4a4f', marginTop: 14, lineHeight: 1.5 }}>
                {detail.titlesSource === 'phase3_scored_clusters_sample_title'
                  ? 'Representative title · phase3_scored_clusters.parquet'
                  : detail.titlesSource === 'projectDuckDB_phase1_cluster_assignments'
                    ? 'Distinct titles · projectDuckDB (phase1_cluster_assignments) · 2021–2023 cohort'
                    : 'Distinct titles · Phase 1 cluster_assignments.parquet · 2021–2023 cohort'}
              </p>
            )}
          </div>

        </div>{/* end body */}
      </div>
    </>
  );
}
