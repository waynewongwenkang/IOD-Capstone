/**
 * @file ProjectIntro.tsx
 * @description Single-page landing layout inspired by Apple AirPods Max.
 * Composites: hero, hypotheses, objective, workflow, timeline.
 *
 * @module phases/ProjectIntro
 *
 * @inputs None — all data is static
 * @outputs JSX single-page project introduction
 *
 * @assumptions
 * - Dark background (#000) with light text — Apple AirPods Max reference
 * - All child components are Server Components
 */

import React from 'react';
import HeroHeading from './HeroHeading';
// HypothesesBlock moved to Phase 2 section per layout change
import HypothesesBlock from './HypothesesBlock';
import ObjectiveStatement from './ObjectiveStatement';
import PhaseSequence from './PhaseSequence';
import ProjectTimeline from './ProjectTimeline';

/**
 * ProjectIntro
 *
 * Full-page single-scroll layout in the Apple AirPods Max style.
 * Sections divide cleanly: hero → hypotheses → objective → pipeline → timeline.
 *
 * @returns {JSX.Element}
 */
export default function ProjectIntro() {
  return (
    <>
      {/* ─── HERO — full-viewport black section ─── */}
      <section className="relative flex min-h-screen flex-col items-center justify-center overflow-hidden bg-[#000000] px-6 text-center">
        {/* Atmospheric radial glow */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 80% 60% at 50% 110%, rgba(41,151,255,0.12) 0%, transparent 70%)',
          }}
        />

        <HeroHeading />

        {/* Scroll indicator */}
        <div className="absolute bottom-10 flex flex-col items-center gap-1 text-[#a1a1a6]">
          <span className="text-[11px] uppercase tracking-[0.22em]">Scroll</span>
          <svg
            width="16"
            height="22"
            viewBox="0 0 16 22"
            fill="none"
            className="animate-bounce"
          >
            <path
              d="M8 0v18M1 11l7 7 7-7"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
          </svg>
        </div>
      </section>

      {/* ─── HYPOTHESES — render H1/H2 here for the intro page ─── */}
      <section className="bg-[#000000] px-6">
        <div className="mx-auto max-w-5xl">
          <HypothesesBlock />
        </div>
      </section>

      {/* ─── OBJECTIVE section — slightly lighter surface ─── */}
      <section className="bg-[#1d1d1f] px-6 pb-24 pt-20">
        <div className="mx-auto max-w-5xl">
          <ObjectiveStatement />
        </div>
      </section>

      {/* ─── PIPELINE + TIMELINE section ─── */}
      <section className="bg-[#000000] px-6 pb-28 pt-20">
        <div className="mx-auto max-w-5xl">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-2">
            <PhaseSequence />
            <ProjectTimeline />
          </div>
        </div>
      </section>

      {/* ─── FOOTER ─── */}
      <footer className="border-t border-[#3a3a3c] bg-[#000000] px-6 py-8 text-center text-[11px] text-[#a1a1a6]">
        <p>Patent Technology Evolution — Research Capstone</p>
        <p className="mt-1">
          Data source: PatentView / USPTO · 9,361,444 patents · 1976–2025
        </p>
      </footer>
    </>
  );
}

