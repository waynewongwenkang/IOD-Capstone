/**
 * @file PhaseSequence.tsx
 * @description Renders the three-phase analytical workflow as a numbered sequence.
 * @module phases/ProjectIntro
 *
 * @inputs None — static content
 * @outputs JSX numbered phase sequence
 *
 * @assumptions
 * - Phases are sequential; no backward information flow is depicted
 */

import React from 'react';

const PHASES = [
  {
    number: 1,
    title: 'Technology Identification & Growth Tracking',
    description:
      'Clean and cluster patent text using NLP to identify coherent technology groups. Construct annual growth series for each cluster.',
  },
  {
    number: 2,
    title: 'Drivers of Sustained Growth',
    description:
      'Label clusters retrospectively. Extract early-stage features using only the first window of years. Train an interpretable model to identify which early signals matter most.',
  },
  {
    number: 3,
    title: 'Assessment of Emerging Technologies',
    description:
      'Apply the trained model to recent clusters using early-stage data only. Produce and rank relative growth likelihood scores.',
  },
] as const;

/**
 * PhaseSequence
 *
 * Displays the three analytical phases as a numbered ordered list,
 * communicating the sequential pipeline structure.
 *
 * @returns {JSX.Element}
 */
export default function PhaseSequence() {
  return (
    <div id="pipeline">
      <p className="mb-2 text-xs uppercase tracking-[0.3em] text-[#a1a1a6]">
        Analytical Workflow
      </p>
      <h3 className="mb-7 text-[22px] font-semibold text-[#f5f5f7]">
        Three phases. Sequential. No leakage.
      </h3>
      <ol className="space-y-4">
        {PHASES.map((phase) => (
          <li key={phase.number} className="flex gap-5">
            <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#1f6ed6] text-[13px] font-semibold text-white">
              {phase.number}
            </span>
            <div>
              <p className="text-[15px] font-semibold text-[#f5f5f7]">
                {phase.title}
              </p>
              <p className="mt-1 text-[14px] leading-relaxed text-[#a1a1a6]">
                {phase.description}
              </p>
            </div>
          </li>
        ))}
      </ol>
    </div>
  );
}
