/**
 * @file ObjectiveStatement.tsx
 * @description Frames the project output as relative growth likelihood scores,
 * not absolute predictions or success guarantees.
 * @module phases/ProjectIntro
 *
 * @inputs None — static content
 * @outputs JSX objective statement block
 */

import React from 'react';

/**
 * ObjectiveStatement
 *
 * Displays the project objective with explicit relative-likelihood framing.
 * Ensures no predictive language is used.
 *
 * @returns {JSX.Element}
 */
export default function ObjectiveStatement() {
  return (
    <div>
      <p className="mb-3 text-center text-xs uppercase tracking-[0.3em] text-[#a1a1a6]">
        Objective
      </p>
      <h2 className="mb-10 text-center text-[clamp(2rem,5vw,3rem)] font-semibold leading-tight tracking-[-0.015em] text-[#f5f5f7]">
        Interpretable. Not predictive.
      </h2>
      <div className="mx-auto max-w-3xl rounded-[18px] border border-[#3a3a3c] bg-[#2c2c2e] p-8">
        <p className="text-[19px] font-semibold leading-snug text-[#f5f5f7]">
          Produce interpretable relative growth likelihood scores for technology
          clusters, using early-stage signals only.
        </p>
        <p className="mt-5 text-[15px] leading-relaxed text-[#a1a1a6]">
          The system is <span className="font-medium text-[#f5f5f7]">interpretive and score-based, not deterministic forecasting</span>. It produces{' '}
          <span className="font-medium text-[#f5f5f7]">relative growth likelihood scores</span>{' '}
          — indicators of which early-stage patterns are associated with sustained long-term growth relative to peer clusters. Outputs are comparative assessments based on observable historical patterns, not guarantees.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          {['Interpretive & score-based', 'Relative likelihood (not certainty)', 'Early-stage data only', 'Interpretable model'].map((tag) => (
            <span
              key={tag}
              className="rounded-full border border-[#3a3a3c] px-4 py-1.5 text-[13px] text-[#a1a1a6]"
            >
              {tag}
            </span>
          ))}
        </div>
      </div>
    </div>
  );
}
