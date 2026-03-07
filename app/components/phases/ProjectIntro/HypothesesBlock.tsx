/**
 * @file HypothesesBlock.tsx
 * @description Renders H1 and H2 hypothesis cards side by side.
 * @module phases/ProjectIntro
 *
 * @inputs None — hypothesis content is defined inline
 * @outputs JSX hypothesis grid
 */

import React from 'react';
import HypothesisCard from './HypothesisCard';

/**
 * HypothesesBlock
 *
 * Displays H1 (Citation Influence) and H2 (Early Signal) hypotheses with
 * equal visual weight in a two-column responsive layout.
 *
 * @returns {JSX.Element}
 */
export default function HypothesesBlock() {
  return (
    <div id="hypotheses">
      <p className="mb-3 text-center text-xs uppercase tracking-[0.3em] text-[#a1a1a6]">
        Central Hypotheses
      </p>
      <h2 className="mb-10 text-center text-[clamp(2rem,5vw,3rem)] font-semibold leading-tight tracking-[-0.015em] text-[#f5f5f7]">
        Two questions. One dataset.
      </h2>
      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
        <HypothesisCard
          label="H1"
          title="Citation Influence Hypothesis"
          description="Technology clusters that accumulate higher forward citations per patent are more likely to sustain long-term growth. Citations are treated as a proxy for technological influence, not economic value."
        />
        <HypothesisCard
          label="H2"
          title="Early Signal Hypothesis"
          description="Observable behaviour in the first three years of a technology cluster’s life contains predictive information about whether the cluster will continue expanding in later years."
        />
      </div>
    </div>
  );
}
