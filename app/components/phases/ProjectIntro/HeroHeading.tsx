/**
 * @file HeroHeading.tsx
 * @description Full-viewport hero inspired by Apple AirPods Max "Symphonic boom."
 * Large SF Pro Display white text on pure black. Short, punchy headline, then
 * the verbatim research question as a subtitle.
 *
 * @module phases/ProjectIntro
 *
 * @inputs None — static content
 * @outputs JSX hero heading block
 */

import React from 'react';
import HeroFigure from '@/app/components/ui/HeroFigure';

/**
 * HeroHeading
 *
 * Apple-style hero:
 * - Small eyebrow label (like "AirPods Max")
 * - Giant display headline (like "Symphonic boom.")
 * - Italic research-question subhead
 * - Two pill CTAs matching Apple's button style
 *
 * @returns {JSX.Element}
 */
export default function HeroHeading() {
  return (
    <div className="relative z-10 flex flex-col items-center gap-6 text-center">
      {/* Decorative hero figure behind the heading */}
      <div className="pointer-events-none absolute inset-0 flex items-center justify-center">
        <HeroFigure className="hero-figure" />
      </div>
      {/* Eyebrow — like "AirPods Max" */}
      <p className="text-sm font-normal uppercase tracking-[0.3em] text-[#a1a1a6]">
        Research Capstone
      </p>

      {/* Display headline — like "Symphonic boom." */}
      <h1
        className="max-w-4xl text-[clamp(3rem,9vw,6.5rem)] font-semibold leading-[1.04] tracking-[-0.025em] text-[#f5f5f7]"
        style={{ letterSpacing: '-0.015em' }}
      >
        The Challenge of Anticipating
        <br />
        <span className="text-[#1f6ed6]">New Tech Growth</span>
      </h1>

      {/* Research question — italic subhead */}
      <p className="max-w-2xl text-[clamp(1.05rem,2.2vw,1.3rem)] font-light leading-relaxed text-[#a1a1a6]">
        Can early-stage signals from technology data be used to estimate which
        technologies are more likely to experience sustained long-term growth?
      </p>

      {/* CTA row — Apple pill buttons */}
      <div className="mt-2 flex flex-wrap items-center justify-center gap-4">
        <a
          href="#hypotheses"
          className="rounded-full bg-[#1f6ed6] px-6 py-3 text-[15px] font-normal text-white transition-opacity hover:opacity-80"
          aria-label="Explore the research hypotheses"
        >
          Explore the research
        </a>
        <a
          href="#pipeline"
          className="rounded-full border border-[#1f6ed6] px-6 py-3 text-[15px] font-normal text-[#1f6ed6] transition-opacity hover:opacity-80"
          aria-label="View the analytical pipeline"
        >
          View the pipeline
        </a>
      </div>

      {/* Dataset badge */}
      <p className="mt-1 text-[13px] text-[#a1a1a6]">
        9,361,444 patents · PatentView / USPTO · 1976–2025
      </p>
    </div>
  );
}

