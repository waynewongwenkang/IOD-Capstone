/**
 * @file ClusterTermsTags.tsx
 * @description Renders the top descriptive TF-IDF terms for a technology cluster as
 * Apple-style blue pill tags.
 *
 * Terms are sourced from top_terms_by_cluster_tfidf.parquet (Phase 1 output),
 * with TF-IDF score suffixes stripped before display. No outcome labels or
 * Phase 2 features are shown here — only unsupervised cluster vocabulary.
 *
 * @module components/phases/Phase1ClusteringSummary
 *
 * @inputs  terms — string[] (clean term strings, scores already stripped)
 * @outputs JSX pill row, or null when terms is empty
 *
 * Leakage prevention: terms are structural Phase 1 vocabulary only.
 * No growth labels, citation features, or Phase 2 outcomes are displayed.
 */

'use client';

import React from 'react';

/**
 * ClusterTermsTags
 *
 * Displays top TF-IDF vocabulary terms for a single cluster as horizontal pill tags.
 * Respects `maxVisible` to avoid overflow on constrained layouts.
 *
 * @example
 * <ClusterTermsTags terms={["signal", "amplifier", "circuit"]} maxVisible={8} />
 */
export default function ClusterTermsTags({
  terms,
  maxVisible = 8,
}: {
  /** Clean term strings (score suffixes already stripped). */
  terms: string[];
  /** Maximum number of pills to render. Defaults to 8. */
  maxVisible?: number;
}) {
  if (!terms || terms.length === 0) return null;

  const visible = terms.slice(0, maxVisible);

  return (
    <div
      aria-label="Cluster descriptive terms"
      style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '6px',
        marginTop: '10px',
      }}
    >
      {visible.map((term) => (
        <span
          key={term}
          style={{
            background: 'rgba(41,151,255,0.10)',
            border: '1px solid rgba(41,151,255,0.22)',
            color: '#2997ff',
            borderRadius: '980px',
            padding: '3px 10px',
            fontSize: '0.6875rem',       /* 11px — var(--text-xs) */
            fontFamily: '"SF Mono", "JetBrains Mono", monospace',
            letterSpacing: '0.01em',
            whiteSpace: 'nowrap',
            lineHeight: 1.6,
          }}
        >
          {term}
        </span>
      ))}
    </div>
  );
}
