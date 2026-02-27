/**
 * @file HeroFigure.tsx
 * @description Decorative SVG "prominent figure" used in the hero viewport.
 * A low-contrast, responsive SVG network motif placed behind the headline.
 */

import React from 'react';

export default function HeroFigure({ className }: { className?: string }) {
  return (
    <svg
      aria-hidden
      className={className}
      viewBox="0 0 800 600"
      fill="none"
      style={{ width: '100%', height: '100%', maxWidth: '1200px', opacity: 0.08 }}
      preserveAspectRatio="xMidYMid meet"
    >
      <defs>
        <linearGradient id="g1" x1="0" x2="1">
          <stop offset="0%" stopColor="#2997ff" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#2997ff" stopOpacity="0.04" />
        </linearGradient>
      </defs>

      <g transform="translate(40,40)">
        <circle cx="120" cy="80" r="2.5" fill="#2997ff" />
        <circle cx="220" cy="140" r="2.5" fill="#2997ff" />
        <circle cx="360" cy="60" r="2.5" fill="#2997ff" />
        <circle cx="520" cy="120" r="2.5" fill="#2997ff" />
        <circle cx="680" cy="200" r="2.5" fill="#2997ff" />

        <path d="M120 80 L220 140 L360 60 L520 120 L680 200" stroke="url(#g1)" strokeWidth="0.8" strokeLinecap="round" />
        <path d="M80 180 L220 140 L300 240 L420 200 L560 260" stroke="url(#g1)" strokeWidth="0.7" strokeLinecap="round" />
        <circle cx="420" cy="220" r="3" fill="#2997ff" />
      </g>
    </svg>
  );
}
