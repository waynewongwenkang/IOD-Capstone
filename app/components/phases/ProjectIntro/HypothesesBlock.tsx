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
      <p className="mb-3 text-center text-xs uppercase tracking-[0.3em] text-[#a1a1a6]">HYPOTHESES</p>

      <h3 className="mb-6 text-center text-[clamp(1.6rem,4vw,2.2rem)] font-semibold leading-tight tracking-[-0.015em] text-[#f5f5f7]">
        Three hypotheses linking early signals to later outcomes.
      </h3>

      <p className="mx-auto mb-8 max-w-2xl text-center text-sm text-[#a1a1a6]">
        Phase 2 specifies three formal hypotheses. Each card below states the predictor → target mapping,
        the analytic goal, the null and alternative forms, and a concise result line summarising the test.
        These are descriptive, notebook-grounded tests — no model outputs appear here.
      </p>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        {/* H1 — Momentum */}
        <article className="bg-[#111113] rounded-lg p-5 border border-[#272728]" style={{ minHeight: 300 }}>
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-md bg-[rgba(123,211,137,0.06)] flex items-center justify-center font-bold text-[#7bd389]">H1</div>
            <div>
              <div className="text-lg font-semibold text-[#f5f5f7]">Momentum Hypothesis</div>
              <div className="font-mono text-xs text-[#9aa3a6] mt-1">early_growth_slope → sustained_growth</div>
            </div>
          </div>

          <hr className="my-3 border-t border-[#1f1f20]" />

          <div className="text-sm text-[#a1a1a6] leading-relaxed">Goal: Determine whether speed of early adoption predicts long-run survival.</div>

          <div className="mt-3 text-sm text-[#a1a1a6]">
            <div className="uppercase text-xs font-semibold text-[#A7B0C0]">H₀</div>
            <div className="font-mono text-xs">β = 0 — Early Growth Slope has no effect on sustained growth probability.</div>

            <div className="mt-2 uppercase text-xs font-semibold text-[#A7B0C0]">H₁</div>
            <div className="font-mono text-xs">β &gt; 0 — Early Growth Slope increases probability of sustained growth.</div>
          </div>

          <div className="mt-4 font-semibold text-[#7bd389]">H1 result: Reject H₀ — strong positive survival relationship</div>
        </article>

        {/* H2 — Scale */}
        <article className="bg-[#111113] rounded-lg p-5 border border-[#272728]" style={{ minHeight: 300 }}>
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-md bg-[rgba(212,166,87,0.06)] flex items-center justify-center font-bold text-[#d4a657]">H2</div>
            <div>
              <div className="text-lg font-semibold text-[#f5f5f7]">Scale Hypothesis</div>
              <div className="font-mono text-xs text-[#9aa3a6] mt-1">early_scale → sustained_growth (trade-off with total_cluster_citations)</div>
            </div>
          </div>

          <hr className="my-3 border-t border-[#1f1f20]" />

          <div className="text-sm text-[#a1a1a6] leading-relaxed">Goal: Determine whether starting large improves or reduces the chance of sustained growth.</div>

          <div className="mt-3 text-sm text-[#a1a1a6]">
            <div className="uppercase text-xs font-semibold text-[#A7B0C0]">H₀</div>
            <div className="font-mono text-xs">Early cluster size has no effect on survival probabilities.</div>

            <div className="mt-2 uppercase text-xs font-semibold text-[#A7B0C0]">H₁</div>
            <div className="font-mono text-xs">Early cluster size is negatively associated with survival (saturation effect).</div>
          </div>

          <div className="mt-4 font-semibold text-[#d4a657]">H2 result: Reject H₀ — scale predicts impact but is negatively associated with survival</div>
        </article>

        {/* H3 — Quality Trap */}
        <article className="bg-[#111113] rounded-lg p-5 border border-[#272728]" style={{ minHeight: 300 }}>
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-md bg-[rgba(122,208,230,0.04)] flex items-center justify-center font-bold text-[#7ad0e6]">H3</div>
            <div>
              <div className="text-lg font-semibold text-[#f5f5f7]">Quality Trap</div>
              <div className="font-mono text-xs text-[#9aa3a6] mt-1">growth metrics vs Y_avg_quality (early_quality_z as the competing predictor)</div>
            </div>
          </div>

          <hr className="my-3 border-t border-[#1f1f20]" />

          <div className="text-sm text-[#a1a1a6] leading-relaxed">Goal: Determine whether early quality predicts future technical quality better than growth metrics.</div>

          <div className="mt-3 text-sm text-[#a1a1a6]">
            <div className="uppercase text-xs font-semibold text-[#A7B0C0]">H₀</div>
            <div className="font-mono text-xs">Growth metrics predict future quality.</div>

            <div className="mt-2 uppercase text-xs font-semibold text-[#A7B0C0]">H₁</div>
            <div className="font-mono text-xs">Only Early Quality predicts Future Quality (path dependence).</div>
          </div>

          <div className="mt-4 font-semibold text-[#7ad0e6]">H3 result: Reject H₀ — early quality remains the robust predictor of future quality</div>
        </article>
      </div>
    </div>
  );
}
