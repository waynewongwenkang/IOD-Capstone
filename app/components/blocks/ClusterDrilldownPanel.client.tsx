/**
 * @file ClusterDrilldownPanel.client.tsx
 * @description Drilldown panel rendered below the Phase 1 chart pair.
 *
 * Displays enriched details for a selected cluster (and optional year):
 *   - Cluster name + ID badge
 *   - Active year badge + "Clear year" control
 *   - Top TF-IDF terms (chips)
 *   - Top CPC tokens with frequency (chips)
 *   - Sample patents table (expandable rows — title + abstract + CPC snippet)
 *
 * All data is provided via props fetched by the parent ChartPair component.
 * This component is purely presentational.
 *
 * @module components/blocks
 */
"use client";

import React, { useState } from 'react';

export interface DrilldownPatent {
  patent_id: number | string;
  year: number;
  title: string;
  abstract: string;
  cpc_tokens: unknown; // string, array, or null
}

export interface CpcToken {
  token: string;
  freq: number;
}

export interface DrilldownData {
  clusterId: number;
  clusterName: string;
  topTerms: string[];
  topCpcTokens: CpcToken[];
  samplePatents: DrilldownPatent[];
}

interface Props {
  data: DrilldownData | null;
  loading: boolean;
  selectedYear: number | null;
  onClearYear?: () => void;
}

/** Format raw cpc_tokens as a displayable string. */
function formatCpc(raw: unknown): string {
  if (!raw) return '';
  if (Array.isArray(raw)) return (raw as unknown[]).map(String).join(' ');
  return String(raw);
}

/** Truncate to maxChars with ellipsis. */
function truncate(s: string, maxChars: number): string {
  if (s.length <= maxChars) return s;
  return s.slice(0, maxChars).trimEnd() + '…';
}

// ── Sub-components ──────────────────────────────────────────────────────────

function Chip({ label, secondary }: { label: string; secondary?: string }) {
  return (
    <span
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: 4,
        background: '#2c2c2e',
        border: '1px solid #3a3a3c',
        borderRadius: 999,
        padding: '2px 8px',
        fontSize: 11,
        color: '#f5f5f7',
        whiteSpace: 'nowrap',
      }}
    >
      {label}
      {secondary && (
        <span style={{ color: '#a1a1a6', fontVariantNumeric: 'tabular-nums' }}>{secondary}</span>
      )}
    </span>
  );
}

function ExpandableRow({ patent }: { patent: DrilldownPatent }) {
  const [expanded, setExpanded] = useState(false);
  const cpcStr = formatCpc(patent.cpc_tokens);
  const shortCpc = truncate(cpcStr, 60);

  return (
    <div
      style={{
        borderBottom: '1px solid #2c2c2e',
        padding: '8px 0',
      }}
    >
      {/* Main row */}
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '60px 1fr 80px auto',
          gap: 8,
          alignItems: 'start',
          cursor: 'pointer',
        }}
        onClick={() => setExpanded((p) => !p)}
        role="button"
        aria-expanded={expanded}
        tabIndex={0}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setExpanded((p) => !p)}
      >
        <span style={{ color: '#a1a1a6', fontSize: 11, paddingTop: 2, fontVariantNumeric: 'tabular-nums' }}>
          {patent.year}
        </span>
        <span style={{ color: '#f5f5f7', fontSize: 12, lineHeight: 1.45 }}>
          {patent.title || '(no title)'}
        </span>
        <span style={{ color: '#a1a1a6', fontSize: 11, paddingTop: 2 }}>
          {shortCpc || '—'}
        </span>
        <span style={{ color: '#2997ff', fontSize: 11, paddingTop: 2, userSelect: 'none' }}>
          {expanded ? '▲' : '▼'}
        </span>
      </div>

      {/* Expanded detail */}
      {expanded && (
        <div
          style={{
            marginTop: 6,
            padding: '8px 10px',
            background: '#0b0b0d',
            borderRadius: 6,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          {patent.abstract && (
            <div>
              <span style={{ fontSize: 11, color: '#a1a1a6', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                Abstract
              </span>
              <p style={{ fontSize: 12, color: '#a1a1a6', lineHeight: 1.6, margin: '4px 0 0' }}>
                {patent.abstract}
              </p>
            </div>
          )}
          {cpcStr && (
            <div>
              <span style={{ fontSize: 11, color: '#a1a1a6', letterSpacing: '0.08em', textTransform: 'uppercase' }}>
                CPC tokens
              </span>
              <p style={{ fontSize: 11, color: '#a1a1a6', margin: '4px 0 0', wordBreak: 'break-all', lineHeight: 1.5 }}>
                {cpcStr}
              </p>
            </div>
          )}
          <span style={{ fontSize: 11, color: '#3a3a3c', fontVariantNumeric: 'tabular-nums' }}>
            Patent ID: {patent.patent_id}
          </span>
        </div>
      )}
    </div>
  );
}

// ── Main component ──────────────────────────────────────────────────────────

export default function ClusterDrilldownPanel({ data, loading, selectedYear, onClearYear }: Props) {
  if (loading) {
    return (
      <div
        style={{
          background: '#0b0b0d',
          border: '1px solid #3a3a3c',
          borderRadius: 12,
          padding: '14px 12px',
          color: '#a1a1a6',
          fontSize: 13,
          textAlign: 'center',
        }}
      >
        Loading cluster details…
      </div>
    );
  }

  if (!data) {
    return (
      <div
        style={{
          background: '#0b0b0d',
          border: '1px solid #3a3a3c',
          borderRadius: 12,
          padding: '14px 12px',
          color: '#a1a1a6',
          fontSize: 13,
          textAlign: 'center',
        }}
      >
        Select a cluster from the charts above to explore details.
      </div>
    );
  }

  return (
    <div
      style={{
        background: '#0b0b0d',
        border: '1px solid #3a3a3c',
        borderRadius: 12,
        padding: '12px 14px',
        display: 'flex',
        flexDirection: 'column',
        gap: 10,
      }}
    >
      {/* ── Header ── */}
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' }}>
        <span
          style={{
            background: 'rgba(41,151,255,0.12)',
            color: '#2997ff',
            borderRadius: 999,
            padding: '3px 10px',
            fontSize: 11,
            fontWeight: 600,
            letterSpacing: '0.08em',
            whiteSpace: 'nowrap',
          }}
        >
          Cluster {data.clusterId}
        </span>
        <h4 style={{ color: '#f5f5f7', fontSize: '1rem', fontWeight: 600, margin: 0 }}>
          {data.clusterName}
        </h4>
        {selectedYear !== null && (
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginLeft: 'auto' }}>
            <span
              style={{
                background: 'rgba(255,214,10,0.12)',
                color: '#ffd60a',
                borderRadius: 999,
                padding: '3px 10px',
                fontSize: 11,
                fontWeight: 600,
                whiteSpace: 'nowrap',
              }}
            >
              Year: {selectedYear}
            </span>
            {onClearYear && (
              <button
                type="button"
                onClick={onClearYear}
                style={{
                  background: 'transparent',
                  border: '1px solid #3a3a3c',
                  borderRadius: 999,
                  padding: '3px 10px',
                  fontSize: 11,
                  color: '#a1a1a6',
                  cursor: 'pointer',
                  whiteSpace: 'nowrap',
                }}
              >
                Clear year ×
              </button>
            )}
          </div>
        )}
      </div>

      {/* ── Top Terms ── */}
      {data.topTerms.length > 0 && (
        <div>
          <p style={{ fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', color: '#a1a1a6', marginBottom: 6 }}>
            Top terms
          </p>
          <div style={{ display: 'flex', flexWrap: 'nowrap', gap: 6, overflowX: 'auto' }}>
            {data.topTerms.slice(0, 15).map((term) => (
              <Chip key={term} label={term} />
            ))}
          </div>
        </div>
      )}

      {/* ── Top CPC Tokens ── */}
          {data.topCpcTokens.length > 0 ? (
        <div>
          <p style={{ fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', color: '#a1a1a6', marginBottom: 6 }}>
            Top CPC tokens{selectedYear !== null ? ` · ${selectedYear}` : ''}
          </p>
          <div style={{ display: 'flex', flexWrap: 'nowrap', gap: 6, overflowX: 'auto' }}>
            {data.topCpcTokens.map(({ token, freq }) => (
              <Chip key={token} label={token} secondary={`×${freq}`} />
            ))}
          </div>
        </div>
          ) : (
        <div>
          <p style={{ fontSize: 11, letterSpacing: '0.18em', textTransform: 'uppercase', color: '#a1a1a6', marginBottom: 6 }}>
            Top CPC tokens
          </p>
          <span style={{ fontSize: 12, color: '#9aa0a6' }}>No CPC data available for this selection.</span>
        </div>
      )}

      {/* ── Sample Patents ── */}
      <div>
        <p style={{ fontSize: 11, letterSpacing: '0.2em', textTransform: 'uppercase', color: '#a1a1a6', marginBottom: 8 }}>
          Sample patents{selectedYear !== null ? ` · ${selectedYear}` : ' · across all years'}
          {' '}<span style={{ color: '#9aa0a6', textTransform: 'none', letterSpacing: 0 }}>(click row to expand)</span>
        </p>

        {data.samplePatents.length === 0 ? (
          <span style={{ fontSize: 12, color: '#9aa0a6' }}>
            No patent records for this selection.
          </span>
        ) : (
          <div>
            {/* Column headers */}
            <div
              style={{
                display: 'grid',
                gridTemplateColumns: '60px 1fr 80px auto',
                gap: 8,
                padding: '2px 0 4px',
                borderBottom: '1px solid #3a3a3c',
                marginBottom: 0,
              }}
            >
              <span style={{ fontSize: 10, color: '#a1a1a6', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Year</span>
              <span style={{ fontSize: 10, color: '#a1a1a6', textTransform: 'uppercase', letterSpacing: '0.1em' }}>Title</span>
              <span style={{ fontSize: 10, color: '#a1a1a6', textTransform: 'uppercase', letterSpacing: '0.1em' }}>CPC</span>
              <span />
            </div>
            {data.samplePatents.map((p, i) => (
              <ExpandableRow key={`${p.patent_id}-${i}`} patent={p} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
