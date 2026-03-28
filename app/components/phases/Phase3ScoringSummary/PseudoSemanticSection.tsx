/**
 * @file SemanticSearchSection.tsx  (renamed from PseudoSemanticSection)
 * @description Phase 3 subsection — Semantic Search.
 *
 * Interactive search powered by DuckDB VSS (vector similarity search).
 * Left column: explanation of how embedding-based search works.
 * Right column: live search input + nearest-cluster results.
 *
 * Query embedding: all-MiniLM-L6-v2 (via @xenova/transformers, server-side only).
 * Cluster embeddings: phase3_cluster_embeddings.parquet (embedding DOUBLE[384]).
 * Similarity: cosine similarity — NOT keyword field weights.
 *
 * @data-sources (via /api/phase3/search)
 *   - phase3_cluster_embeddings.parquet  (cluster name + top_terms embeddings)
 *   - phase3_leaderboard.csv             (growth_potential_score enrichment)
 *   - phase3_search_base.parquet         (representative patent metadata)
 *
 * Client Component — uses useState, useEffect, useRef.
 *
 * @module components/phases/Phase3ScoringSummary
 */

'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import type { ApiResponse, Phase3SemanticResult } from '@/types';

// ── Design tokens (Apple AirPods Max palette — Phase 3) ───────────────────────

const BG_OUTER      = '#1d1d1f';
const BG_INPUT      = '#111113';
const BG_TOP_CARD   = '#0d0d0f';
const BG_SECONDARY  = '#111113';
const BG_CHIP       = '#1d1d1f';

const BORDER_CARD   = '#3a3a3c';
const BORDER_DIM    = '#2c2c2e';
const BORDER_INPUT  = '#3a3a3c';
const BORDER_ACTIVE = '#2997ff';

const TEXT_PRIMARY   = '#f5f5f7';
const TEXT_SECONDARY = '#d1d1d6';
const TEXT_MID       = '#8e8e93';
const TEXT_MUTED     = '#6e6e73';
const ACCENT_BLUE    = '#2997ff';
const GPS_GREEN      = '#30d158';
const GPS_YELLOW     = '#ffd60a';
const GPS_RED        = '#ff453a';

const MONO = '"SF Mono","JetBrains Mono","Fira Code",monospace';

const DEBOUNCE_MS = 320;

// ── Helpers ───────────────────────────────────────────────────────────────────

function gpsColor(score: number): string {
  if (score >= 70) return GPS_GREEN;
  if (score >= 40) return GPS_YELLOW;
  return GPS_RED;
}

function simColor(score: number): string {
  if (score >= 60) return GPS_GREEN;
  if (score >= 35) return GPS_YELLOW;
  return TEXT_MID;
}

// ── Score breakdown modal ────────────────────────────────────────────────────

function ScoreModal({ result, onClose }: { result: Phase3SemanticResult; onClose: () => void }) {
  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handleKey);
    return () => document.removeEventListener('keydown', handleKey);
  }, [onClose]);

  const components = [
    { label: 'Survival Percentile', value: result.survivalScore, rank: result.survivalRank },
    { label: 'Impact Percentile',   value: result.impactScore,   rank: result.impactRank },
    { label: 'Quality Percentile',  value: result.qualityScore,  rank: result.qualityRank },
  ];

  return (
    <div
      role="dialog" aria-modal="true" aria-label="Score breakdown"
      onClick={onClose}
      style={{
        position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.72)',
        zIndex: 9999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '24px',
      }}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        style={{
          background: '#161618', border: `1px solid ${BORDER_CARD}`, borderRadius: 16,
          padding: '22px 22px 18px', width: '100%', maxWidth: '340px',
          boxShadow: '0 24px 64px rgba(0,0,0,0.6)',
        }}
      >
        {/* Modal header */}
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 14 }}>
          <div>
            <p style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase' as const, color: ACCENT_BLUE, marginBottom: 4 }}>Score breakdown</p>
            <h4 style={{ fontSize: 14, fontWeight: 600, color: TEXT_PRIMARY, lineHeight: 1.3, maxWidth: '240px' }}>{result.clusterName}</h4>
          </div>
          <button
            onClick={onClose} aria-label="Close"
            style={{ background: 'none', border: 'none', cursor: 'pointer', color: TEXT_MUTED, fontSize: 20, lineHeight: 1, padding: '0 2px', marginTop: -2 }}
          >×</button>
        </div>

        {/* GPS summary */}
        <div style={{ background: '#0d0d0f', border: `1px solid ${BORDER_DIM}`, borderRadius: 10, padding: '10px 14px', marginBottom: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <span style={{ fontSize: 13, color: TEXT_SECONDARY }}>Growth Potential Score</span>
          <span style={{ fontSize: 22, fontWeight: 700, fontFamily: MONO, color: gpsColor(result.growthPotentialScore) }}>
            {result.growthPotentialScore}
            <span style={{ fontSize: 11, fontWeight: 400, color: TEXT_MUTED, marginLeft: 3 }}>/100</span>
          </span>
        </div>

        {/* Component scores */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 7, marginBottom: 14 }}>
          {components.map((c) => (
            <div key={c.label} style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 12px', background: '#111113', borderRadius: 8, border: `1px solid ${BORDER_DIM}` }}>
              <span style={{ fontSize: 13, color: TEXT_SECONDARY }}>{c.label}</span>
              <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
                <span style={{ fontSize: 15, fontWeight: 600, fontFamily: MONO, color: TEXT_PRIMARY }}>{c.value}</span>
                <span style={{ fontSize: 11, color: TEXT_MUTED }}>rank #{c.rank}</span>
              </div>
            </div>
          ))}
        </div>

        {/* Explanation */}
        <p style={{ fontSize: 12, color: TEXT_MUTED, lineHeight: 1.55, borderTop: `1px solid ${BORDER_DIM}`, paddingTop: 12, margin: 0 }}>
          Growth Potential Score is the average of the cluster&rsquo;s survival, impact, and quality percentiles.
        </p>
      </div>
    </div>
  );
}

// ── Sub-components ────────────────────────────────────────────────────────────

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <p
      style={{
        fontSize:      11,
        fontWeight:    700,
        letterSpacing: '0.09em',
        textTransform: 'uppercase' as const,
        color:         TEXT_MID,
        marginBottom:  7,
      }}
    >
      {children}
    </p>
  );
}

function TopMatchCard({ result, onGpsClick }: { result: Phase3SemanticResult; onGpsClick: () => void }) {
  const topTerms = (result.topTerms ?? []).slice(0, 12);

  return (
    <div
      style={{
        background:   BG_TOP_CARD,
        border:       `1px solid ${BORDER_CARD}`,
        borderRadius: 14,
        overflow:     'hidden',
        marginBottom: 10,
      }}
    >
      <div style={{ padding: '12px 18px 10px', borderBottom: `1px solid ${BORDER_CARD}` }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, marginBottom: 6 }}>
          <p style={{ fontSize: 10, fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase' as const, color: ACCENT_BLUE, margin: 0, paddingTop: 2 }}>
            Top match
          </p>
          <div style={{ display: 'flex', gap: 10, alignItems: 'center', flexShrink: 0 }}>
            {result.searchRank != null && (
              <span style={{ fontSize: 11, color: TEXT_MID, fontStyle: 'italic' }}>
                search #{result.searchRank}
              </span>
            )}
            <span style={{ fontSize: 11, color: TEXT_MUTED, fontStyle: 'italic' }}>
              GPS rank #{result.growthPotentialRank}
            </span>
          </div>
        </div>

        <h4 style={{ fontSize: 'clamp(0.9rem, 2vw, 1.1rem)', fontWeight: 600, letterSpacing: '-0.02em', color: TEXT_PRIMARY, lineHeight: 1.25, marginBottom: 8 }}>
          {result.clusterName}
        </h4>

        <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap', marginBottom: 2 }}>
          <div style={{ background: '#1d1d1f', border: `1px solid ${BORDER_DIM}`, borderRadius: 8, padding: '6px 12px', display: 'flex', flexDirection: 'column', gap: 1 }}>
            <span style={{ fontSize: 10, color: TEXT_MID, letterSpacing: '0.05em', textTransform: 'uppercase' as const, fontWeight: 600 }}>Semantic Similarity</span>
            <span style={{ fontSize: 19, fontWeight: 700, fontFamily: MONO, color: simColor(result.semanticSimilarity), lineHeight: 1 }}>
              {result.semanticSimilarity}
              <span style={{ fontSize: 11, fontWeight: 400, color: TEXT_MUTED, marginLeft: 4 }}>/ 100</span>
            </span>
          </div>

          <button
            onClick={onGpsClick}
            title="Click to see score breakdown"
            style={{ background: '#1d1d1f', border: `1px solid ${BORDER_DIM}`, borderRadius: 8, padding: '6px 12px', display: 'flex', flexDirection: 'column', gap: 1, cursor: 'pointer', transition: 'border-color 0.18s ease', textAlign: 'left' as const }}
            onMouseEnter={(e) => (e.currentTarget.style.borderColor = ACCENT_BLUE)}
            onMouseLeave={(e) => (e.currentTarget.style.borderColor = BORDER_DIM)}
          >
            <span style={{ fontSize: 10, color: TEXT_MID, letterSpacing: '0.05em', textTransform: 'uppercase' as const, fontWeight: 600 }}>Growth Potential Score ↗</span>
            <span style={{ fontSize: 19, fontWeight: 700, fontFamily: MONO, color: gpsColor(result.growthPotentialScore), lineHeight: 1, pointerEvents: 'none' }}>
              {result.growthPotentialScore}
              <span style={{ fontSize: 11, fontWeight: 400, color: TEXT_MUTED, marginLeft: 4 }}>/ 100</span>
            </span>
          </button>
        </div>
      </div>

      {topTerms.length > 0 && (
        <div style={{ padding: '9px 18px 8px', borderBottom: result.sampleTitle ? `1px solid ${BORDER_CARD}` : 'none' }}>
          <SectionLabel>Top terms</SectionLabel>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '4px 5px' }}>
            {topTerms.map((term) => (
              <span key={term} style={{ background: BG_CHIP, border: `1px solid ${BORDER_CARD}`, borderRadius: 4, padding: '3px 8px', fontSize: 12, color: TEXT_SECONDARY, fontWeight: 400, lineHeight: 1.4 }}>
                {term}
              </span>
            ))}
          </div>
        </div>
      )}

      {result.sampleTitle && (
        <div style={{ padding: '8px 18px 10px' }}>
          <SectionLabel>Representative patent</SectionLabel>
          <span style={{ fontSize: 13, fontWeight: 500, color: TEXT_PRIMARY, lineHeight: 1.45, display: 'block' }}>
            {result.sampleTitle}
          </span>
        </div>
      )}
    </div>
  );
}

function SecondaryRow({ result, rank, isSelected, onSelect }: {
  result: Phase3SemanticResult;
  rank: number;
  isSelected: boolean;
  onSelect: () => void;
}) {
  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onSelect}
      onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') onSelect(); }}
      style={{
        display: 'flex', alignItems: 'center', gap: 10,
        padding: '7px 12px',
        background: isSelected ? 'rgba(41,151,255,0.08)' : BG_SECONDARY,
        border: `1px solid ${isSelected ? 'rgba(41,151,255,0.45)' : BORDER_DIM}`,
        borderRadius: 8, marginBottom: 4,
        cursor: 'pointer',
        transition: 'background 0.15s ease, border-color 0.15s ease',
        outline: 'none',
      }}
      onMouseEnter={(e) => { if (!isSelected) e.currentTarget.style.borderColor = 'rgba(41,151,255,0.3)'; }}
      onMouseLeave={(e) => { if (!isSelected) e.currentTarget.style.borderColor = BORDER_DIM; }}
    >
      <span style={{ fontSize: 11, fontWeight: 700, color: TEXT_MUTED, fontFamily: MONO, minWidth: 18, flexShrink: 0 }}>{rank}</span>
      <span style={{ fontSize: 13, fontWeight: 500, color: TEXT_SECONDARY, flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' as const }}>{result.clusterName}</span>
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 1, flexShrink: 0 }}>
        <span style={{ fontSize: 10, color: TEXT_MUTED, letterSpacing: '0.04em', textTransform: 'uppercase' as const }}>sim</span>
        <span style={{ fontSize: 14, fontWeight: 600, fontFamily: MONO, color: simColor(result.semanticSimilarity) }}>{result.semanticSimilarity}</span>
      </div>
      <span style={{ width: 1, height: 28, background: BORDER_DIM, flexShrink: 0 }} />
      <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-end', gap: 1, flexShrink: 0 }}>
        <span style={{ fontSize: 10, color: TEXT_MUTED, letterSpacing: '0.04em', textTransform: 'uppercase' as const }}>GPS</span>
        <span style={{ fontSize: 14, fontWeight: 600, fontFamily: MONO, color: gpsColor(result.growthPotentialScore) }}>{result.growthPotentialScore}</span>
      </div>
    </div>
  );
}

// ── Static left-column data ───────────────────────────────────────────────────

const HOW_ROWS = [
  { label: 'Cluster Embeddings',  detail: 'Cluster names and top terms are embedded using all-MiniLM-L6-v2.' },
  { label: 'Query Embedding',     detail: 'The search query is embedded with the same model at request time.' },
  { label: 'Vector Retrieval',    detail: 'DuckDB retrieves nearest clusters by cosine distance.' },
  { label: 'Enriched Results',    detail: 'Results are enriched with Growth Potential Score and representative patents.' },
] as const;

const WHY_ROWS = [
  'Finds related clusters beyond exact keyword overlap',
  'Keeps results interpretable at cluster level',
  'Works alongside Growth Potential Score',
] as const;

const QUICK_CHIPS = ['shoe', 'vehicle sensor', 'wireless communication', 'medical imaging', 'AI', 'Quantum Computing'] as const;

// ── Main component ────────────────────────────────────────────────────────────

export default function PseudoSemanticSection() {
  const [query,         setQuery]         = useState('');
  const [results,       setResults]       = useState<Phase3SemanticResult[]>([]);
  const [loading,       setLoading]       = useState(false);
  const [error,         setError]         = useState<string | null>(null);
  const [inputFocused,  setInputFocused]  = useState(false);
  const [selectedLabel, setSelectedLabel] = useState<number | null>(null);
  const [gpsModal,      setGpsModal]      = useState<Phase3SemanticResult | null>(null);

  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const abortRef    = useRef<AbortController | null>(null);

  const runSearch = useCallback(async (q: string) => {
    const trimmed = q.trim();
    if (!trimmed) {
      setResults([]);
      setError(null);
      setLoading(false);
      return;
    }
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);
    setError(null);
    try {
      const res  = await fetch(`/api/phase3/search?q=${encodeURIComponent(trimmed)}&limit=8`, { signal: controller.signal });
      const json: ApiResponse<{ results: Phase3SemanticResult[]; query: string }> = await res.json();
      if (json.success) {
        // Stamp each result with a stable 1-based rank matching its position in
        // the similarity-ordered API response.  This rank never changes when the
        // user selects a different result — it reflects search order, not UI order.
        const ranked = json.data.results.map((r, i) => ({ ...r, searchRank: i + 1 }));
        setResults(ranked);
        setSelectedLabel(ranked[0]?.clusterLabel ?? null);
      } else {
        setError(json.error.message ?? 'Search failed');
        setResults([]);
      }
    } catch (err) {
      if (err instanceof Error && err.name === 'AbortError') return;
      setError('Search request failed. Please try again.');
      setResults([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => runSearch(query), DEBOUNCE_MS);
    return () => { if (debounceRef.current) clearTimeout(debounceRef.current); };
  }, [query, runSearch]);

  useEffect(() => { return () => { if (abortRef.current) abortRef.current.abort(); }; }, []);

  const selectedResult   = results.find(r => r.clusterLabel === selectedLabel) ?? results[0] ?? null;
  const secondaryResults = results.filter(r => r.clusterLabel !== (selectedResult?.clusterLabel ?? -1)).slice(0, 4);
  const hasQuery         = query.trim().length > 0;

  return (
    <div style={{ background: BG_OUTER, padding: '32px 24px', minHeight: 'calc(100vh - 52px)', display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto', width: '100%' }}>

        {/* ── Header ────────────────────────────────────────────────────── */}
        <div style={{ marginBottom: '20px' }}>
          <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.28em', textTransform: 'uppercase' as const, color: ACCENT_BLUE, marginBottom: '6px' }}>
            Semantic Search
          </p>
          <h3 style={{ fontSize: 'clamp(1.4rem, 3vw, 1.9rem)', fontWeight: 600, letterSpacing: '-0.025em', lineHeight: 1.1, color: TEXT_PRIMARY, marginBottom: '8px' }}>
            Explore Clusters through Semantic Search
          </h3>
          <p style={{ fontSize: '14px', color: TEXT_SECONDARY, lineHeight: 1.5, maxWidth: '520px' }}>
            Search cluster meaning using embedding-based similarity over cluster names and top terms.
          </p>
        </div>

        {/* ── Two-column grid ──────────────────────────────────────────── */}
        <div style={{ display: 'grid', gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1.25fr)', gap: '28px', alignItems: 'start' }}>

          {/* ── LEFT ────────────────────────────────────────────────────── */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>

            {/* 1 — How search works */}
            <div>
              <SectionLabel>How search works</SectionLabel>
              <div style={{ display: 'flex', flexDirection: 'column' }}>
                {HOW_ROWS.map((row, i) => (
                  <div key={row.label} style={{ display: 'flex', gap: '12px', alignItems: 'flex-start', padding: '7px 0', borderBottom: i < HOW_ROWS.length - 1 ? `1px solid ${BORDER_DIM}` : 'none' }}>
                    <span style={{ width: 5, height: 5, borderRadius: '50%', background: ACCENT_BLUE, flexShrink: 0, marginTop: 6 }} />
                    <div>
                      <span style={{ fontSize: 13, fontWeight: 600, color: TEXT_PRIMARY, display: 'block', marginBottom: 2 }}>{row.label}</span>
                      <span style={{ fontSize: 12, color: TEXT_MID, lineHeight: 1.45 }}>{row.detail}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* 2 — Why this is useful */}
            <div>
              <SectionLabel>Why this is useful</SectionLabel>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '5px' }}>
                {WHY_ROWS.map((point) => (
                  <div key={point} style={{ display: 'flex', gap: '9px', alignItems: 'flex-start' }}>
                    <span style={{ fontSize: 12, color: TEXT_MUTED, marginTop: 1, flexShrink: 0 }}>—</span>
                    <span style={{ fontSize: 13, color: TEXT_SECONDARY, lineHeight: 1.45 }}>{point}</span>
                  </div>
                ))}
              </div>
            </div>

          </div>{/* end left */}

          {/* ── RIGHT ────────────────────────────────────────────────────── */}
          <div>

            {/* Search label + input */}
            <div style={{ marginBottom: 8 }}>
              <label htmlFor="cluster-search" style={{ display: 'block', fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' as const, color: TEXT_MID, marginBottom: 5 }}>
                Search clusters
              </label>
              <div style={{ position: 'relative' }}>
                <span aria-hidden="true" style={{ position: 'absolute', left: 14, top: '50%', transform: 'translateY(-50%)', fontSize: 15, color: inputFocused ? ACCENT_BLUE : TEXT_MUTED, pointerEvents: 'none', transition: 'color 0.2s ease', lineHeight: 1 }}>
                  ⌕
                </span>
                <input
                  id="cluster-search"
                  type="text"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  onFocus={() => setInputFocused(true)}
                  onBlur={() => setInputFocused(false)}
                  placeholder="Search by technology term, application, or patent title"
                  autoComplete="off"
                  spellCheck={false}
                  style={{
                    width: '100%', background: BG_INPUT,
                    border: `1px solid ${inputFocused ? BORDER_ACTIVE : BORDER_INPUT}`,
                    borderRadius: 10, padding: '10px 14px 10px 38px', fontSize: 14,
                    color: TEXT_PRIMARY, outline: 'none', boxSizing: 'border-box' as const,
                    transition: 'border-color 0.2s ease, box-shadow 0.2s ease',
                    boxShadow: inputFocused ? '0 0 0 3px rgba(41,151,255,0.15)' : 'none',
                  }}
                />
                {hasQuery && (
                  <button onClick={() => setQuery('')} aria-label="Clear search"
                    style={{ position: 'absolute', right: 12, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 'none', cursor: 'pointer', color: TEXT_MUTED, fontSize: 14, lineHeight: 1, padding: '2px 4px' }}>
                    ✕
                  </button>
                )}
              </div>
            </div>

            {/* Quick chips */}
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginBottom: 12 }}>
              {QUICK_CHIPS.map((chip) => (
                <button key={chip} onClick={() => setQuery(chip)}
                  style={{
                    background: query === chip ? 'rgba(41,151,255,0.15)' : 'transparent',
                    border: `1px solid ${query === chip ? 'rgba(41,151,255,0.5)' : BORDER_DIM}`,
                    borderRadius: 980, padding: '4px 12px', fontSize: 12,
                    color: query === chip ? ACCENT_BLUE : TEXT_MID,
                    cursor: 'pointer', fontWeight: query === chip ? 600 : 400,
                    transition: 'all 0.18s ease', lineHeight: 1.5,
                  }}>
                  {chip}
                </button>
              ))}
            </div>

            {/* Loading */}
            {loading && <p style={{ fontSize: 13, color: TEXT_MUTED, padding: '16px 0' }}>Embedding query…</p>}

            {/* Error */}
            {!loading && error && <p style={{ fontSize: 13, color: GPS_RED, padding: '12px 0' }}>{error}</p>}

            {/* Empty state */}
            {!loading && !error && !hasQuery && (
              <div style={{ padding: '28px 20px', textAlign: 'center', border: `1px dashed ${BORDER_DIM}`, borderRadius: 12, background: BG_INPUT }}>
                <p style={{ fontSize: 13, color: TEXT_MUTED, lineHeight: 1.5 }}>
                  Enter a technology term, application area, or patent keyword above.
                  <br />
                  <span style={{ fontSize: 12, color: '#4a4a4f', marginTop: 4, display: 'block' }}>Or select a quick query chip to get started.</span>
                </p>
              </div>
            )}

            {/* No results */}
            {!loading && !error && hasQuery && results.length === 0 && (
              <div style={{ padding: '32px 24px', textAlign: 'center', border: `1px solid ${BORDER_DIM}`, borderRadius: 14, background: BG_INPUT }}>
                <p style={{ fontSize: 14, color: TEXT_MUTED }}>No clusters matched &ldquo;{query.trim()}&rdquo;.</p>
                <p style={{ fontSize: 12, color: '#4a4a4f', marginTop: 6 }}>Try broader terms or a different keyword.</p>
              </div>
            )}

            {/* Top match */}
            {!loading && !error && selectedResult && (
              <TopMatchCard
                result={selectedResult}
                onGpsClick={() => setGpsModal(selectedResult)}
              />
            )}

            {/* Secondary matches */}
            {!loading && !error && secondaryResults.length > 0 && (
              <div>
                <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: '0.08em', textTransform: 'uppercase' as const, color: TEXT_MUTED, marginBottom: 6 }}>
                  Also matched
                </p>
                {secondaryResults.map((r, i) => (
                  <SecondaryRow
                    key={r.clusterLabel}
                    result={r}
                    rank={r.searchRank ?? (i + 2)}
                    isSelected={r.clusterLabel === selectedResult?.clusterLabel}
                    onSelect={() => setSelectedLabel(r.clusterLabel)}
                  />
                ))}
              </div>
            )}

            {/* Footer */}
            {!loading && !error && results.length > 0 && (
              <p style={{ fontSize: 11, color: '#4a4a4f', marginTop: 6, textAlign: 'right' as const }}>
                {results.length} cluster{results.length !== 1 ? 's' : ''} matched &middot; vector similarity
              </p>
            )}

          </div>{/* end right */}

        </div>{/* end grid */}
      </div>

      {/* Score breakdown modal */}
      {gpsModal && <ScoreModal result={gpsModal} onClose={() => setGpsModal(null)} />}
    </div>
  );
}