'use client';

/**
 * @file SectionNav.tsx
 * @description Apple catalog-style section navigation arrows.
 * Buttons to slide up/down to adjacent sections.
 *
 * @module ui
 * @inputs prev, next — section ids to navigate between
 * @outputs JSX navigation arrows strip
 */

import React from 'react';

interface SectionNavProps {
  /** Section id to scroll up to (omit if first section) */
  prev?: string;
  /** Label for the prev button */
  prevLabel?: string;
  /** Section id to scroll down to (omit if last section) */
  next?: string;
  /** Label for the next button */
  nextLabel?: string;
}

/**
 * SectionNav
 *
 * Renders up/down navigation arrows between page sections.
 * Uses smooth scroll to navigate between anchor sections.
 *
 * @param {SectionNavProps} props
 * @returns {JSX.Element}
 */
export default function SectionNav({ prev, prevLabel, next, nextLabel }: SectionNavProps) {
  const scrollTo = (id: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Render compact arrow-only controls (no large pill buttons)
  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
        gap: '12px',
        padding: '20px 12px',
        background: 'inherit',
      }}
    >
      {prev && (
        <button
          onClick={() => scrollTo(prev)}
          aria-label={`Go to ${prevLabel ?? prev}`}
          title={prevLabel ?? prev}
          style={{
            width: '40px',
            height: '40px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: 'transparent',
            border: '1px solid #3a3a3c',
            borderRadius: '999px',
            padding: '0',
            fontSize: '13px',
            color: '#a1a1a6',
            cursor: 'pointer',
          }}
        >
          <svg width="14" height="14" viewBox="0 0 12 12" fill="none">
            <path d="M6 10L6 2M2 6l4-4 4 4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      )}

      {next && (
        <button
          onClick={() => scrollTo(next)}
          aria-label={`Go to ${nextLabel ?? next}`}
          title={nextLabel ?? next}
          style={{
            width: '40px',
            height: '40px',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: '#1f6fe6',
            border: '1px solid #1f6fe6',
            borderRadius: '999px',
            padding: '0',
            fontSize: '13px',
            color: '#ffffff',
            cursor: 'pointer',
          }}
        >
          <svg width="14" height="14" viewBox="0 0 12 12" fill="none">
            <path d="M6 2L6 10M10 6l-4 4-4-4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
          </svg>
        </button>
      )}
    </div>
  );
}
