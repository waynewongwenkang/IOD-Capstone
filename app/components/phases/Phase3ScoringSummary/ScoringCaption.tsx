/**
 * @file ScoringCaption.tsx
 * @description Phase 3 scoring disclaimer — relative framing note.
 *
 * Communicates that scores reflect association with early signals only,
 * not forecasts or investment recommendations.
 *
 * Server Component.
 *
 * @module components/phases/Phase3ScoringSummary
 */

import React from 'react';

interface Props {
  windowYears: number;
}

export default function ScoringCaption({ windowYears }: Props) {
  return (
    <p
      style={{
        fontSize: 12,
        color: '#a1a1a6',
        lineHeight: 1.65,
        textAlign: 'center',
        maxWidth: 680,
        margin: '0 auto',
      }}
    >
      Scores reflect relative survival likelihood based on the first {windowYears} years of
      early-stage signals only.&nbsp; A higher score means a candidate shows patterns
      historically associated with sustained growth — not a forecast or guarantee of
      commercial success. Scores are relative within this scoring cohort and must not be
      used to retroactively re-label Phase 2 clusters.
    </p>
  );
}
