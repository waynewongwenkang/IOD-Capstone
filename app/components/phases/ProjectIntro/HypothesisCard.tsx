/**
 * @file HypothesisCard.tsx
 * @description Single hypothesis card (H1 or H2) for the project intro section.
 * @module phases/ProjectIntro
 *
 * @inputs
 * - label: "H1" | "H2" — badge identifier
 * - title: string — short hypothesis title
 * - description: string — full hypothesis statement
 *
 * @outputs JSX hypothesis card
 *
 * @assumptions
 * - Both H1 and H2 cards are rendered with equal visual weight
 * - No interactive state required
 */

import React from 'react';

interface HypothesisCardProps {
  /** Badge label, e.g. "H1" or "H2" */
  label?: 'H1' | 'H2';
  /** Short title for the hypothesis */
  title: string;
  /** Full hypothesis statement */
  description: string;
  /** Compact result line (optional) — short, prefixed like 'H1 result: ...' */
  result?: string;
}

/**
 * HypothesisCard
 *
 * Renders a single hypothesis with a labelled badge, title, and description.
 * Used inside HypothesesBlock to display H1 and H2 side by side.
 *
 * @param {HypothesisCardProps} props
 * @returns {JSX.Element}
 *
 * @example
 * <HypothesisCard
 *   label="H1"
 *   title="Citation Influence"
 *   description="Technology clusters that accumulate..."
 * />
 */
export default function HypothesisCard({
  title,
  description,
  result,
}: HypothesisCardProps) {
  return (
    <div
      style={{
        background: 'linear-gradient(180deg, rgba(29,29,30,0.6), rgba(24,24,25,0.6))',
        borderRadius: 18,
        padding: '28px',
        border: '1px solid rgba(58,58,60,0.08)',
        boxShadow: '0 6px 24px rgba(0,0,0,0.6)',
        transition: 'transform 0.24s ease, box-shadow 0.24s ease',
      }}
    >
      {/* Optional badge intentionally not rendered for editorial presentation */}
      <h3 style={{ marginTop: 0, marginBottom: 12, fontSize: '18px', fontWeight: 700, color: '#f5f5f7' }}>{title}</h3>
      <p style={{ margin: 0, fontSize: '15px', color: '#a1a1a6', lineHeight: 1.7 }}>{description}</p>
      {result ? (
        <div style={{ marginTop: 8, fontSize: 13, fontWeight: 700, color: '#7bd389' }}>{result}</div>
      ) : null}
    </div>
  );
}
