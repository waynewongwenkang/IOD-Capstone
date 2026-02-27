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
  label: 'H1' | 'H2';
  /** Short title for the hypothesis */
  title: string;
  /** Full hypothesis statement */
  description: string;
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
  label,
  title,
  description,
}: HypothesisCardProps) {
  return (
    <div className="rounded-[18px] border border-[#3a3a3c] bg-[#1d1d1f] p-7 transition-all duration-300 hover:-translate-y-0.5 hover:shadow-[0_8px_40px_rgba(0,0,0,0.5)]">
      <span className="inline-block rounded-full bg-[#1f6ed6]/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.2em] text-[#1f6ed6]">
        {label}
      </span>
      <p className="mt-4 text-[17px] font-semibold leading-snug text-[#f5f5f7]">{title}</p>
      <p className="mt-3 text-[15px] leading-relaxed text-[#a1a1a6]">
        {description}
      </p>
    </div>
  );
}
