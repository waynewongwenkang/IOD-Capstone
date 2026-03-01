/**
 * @file ProjectIntro.test.tsx
 * @description Unit tests for the ProjectIntro component tree.
 * @module __tests__/unit
 */

import React from 'react';
import { render, screen } from '@testing-library/react';
import ProjectIntro from '../../app/components/phases/ProjectIntro/ProjectIntro';
import HypothesisCard from '../../app/components/phases/ProjectIntro/HypothesisCard';
import ObjectiveStatement from '../../app/components/phases/ProjectIntro/ObjectiveStatement';
import PhaseSequence from '../../app/components/phases/ProjectIntro/PhaseSequence';
import ProjectTimeline from '../../app/components/phases/ProjectIntro/ProjectTimeline';

// ---------------------------------------------------------------------------
// HypothesisCard
// ---------------------------------------------------------------------------

describe('HypothesisCard', () => {
  it('renders the label badge (H1)', () => {
    render(
      <HypothesisCard
        label="H1"
        title="Citation Influence"
        description="Some description."
      />
    );
    expect(screen.getByText('H1')).toBeInTheDocument();
  });

  it('renders the label badge (H2)', () => {
    render(
      <HypothesisCard
        label="H2"
        title="Early Signal"
        description="Some description."
      />
    );
    expect(screen.getByText('H2')).toBeInTheDocument();
  });

  it('renders the hypothesis title', () => {
    render(
      <HypothesisCard
        label="H1"
        title="Citation Influence"
        description="Some description."
      />
    );
    expect(screen.getByText('Citation Influence')).toBeInTheDocument();
  });

  it('renders the hypothesis description', () => {
    render(
      <HypothesisCard
        label="H1"
        title="Title"
        description="A specific description text."
      />
    );
    expect(screen.getByText('A specific description text.')).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// ObjectiveStatement
// ---------------------------------------------------------------------------

describe('ObjectiveStatement', () => {
  it('contains the phrase "relative growth likelihood scores"', () => {
    render(<ObjectiveStatement />);
    const matches = screen.getAllByText(/relative growth likelihood scores/i);
    expect(matches.length).toBeGreaterThanOrEqual(1);
  });

  it('does not use absolute predictive language', () => {
    render(<ObjectiveStatement />);
    const text = document.body.textContent ?? '';
    expect(text).not.toMatch(/\bwill grow\b/i);
    expect(text).not.toMatch(/\bguaranteed\b/i);
  });
});

// ---------------------------------------------------------------------------
// PhaseSequence
// ---------------------------------------------------------------------------

describe('PhaseSequence', () => {
  it('renders exactly 3 phase steps', () => {
    render(<PhaseSequence />);
    // Each step has a numbered badge: 1, 2, 3
    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(screen.getByText('3')).toBeInTheDocument();
  });

  it('renders the Phase 1 title', () => {
    render(<PhaseSequence />);
    expect(
      screen.getByText(/Technology Identification/i)
    ).toBeInTheDocument();
  });

  it('renders the Phase 2 title', () => {
    render(<PhaseSequence />);
    expect(screen.getByText(/Drivers of Sustained Growth/i)).toBeInTheDocument();
  });

  it('renders the Phase 3 title', () => {
    render(<PhaseSequence />);
    expect(
      screen.getByText(/Assessment of Emerging Technologies/i)
    ).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// ProjectTimeline
// ---------------------------------------------------------------------------

describe('ProjectTimeline', () => {
  it('renders 3 milestone entries', () => {
    render(<ProjectTimeline />);
    expect(screen.getByText('Phase 1')).toBeInTheDocument();
    expect(screen.getByText('Phase 2')).toBeInTheDocument();
    expect(screen.getByText('Phase 3')).toBeInTheDocument();
  });

  it('marks Phase 1 as Complete', () => {
    render(<ProjectTimeline />);
    // Phase 1 and Phase 2 are both complete — use getAllByText
    const completeLabels = screen.getAllByText('Complete');
    expect(completeLabels.length).toBeGreaterThanOrEqual(1);
  });

  it('marks Phase 2 as Complete', () => {
    render(<ProjectTimeline />);
    // Phase 2 analysis is complete
    const completeLabels = screen.getAllByText('Complete');
    expect(completeLabels.length).toBeGreaterThanOrEqual(2);
  });

  it('marks Phase 3 as Not Started', () => {
    render(<ProjectTimeline />);
    expect(screen.getByText('Not Started')).toBeInTheDocument();
  });
});

// ---------------------------------------------------------------------------
// ProjectIntro (integration)
// ---------------------------------------------------------------------------

describe('ProjectIntro', () => {
  beforeEach(() => {
    render(<ProjectIntro />);
  });

  it('renders the research question verbatim', () => {
    expect(
      screen.getByText(
        /Can early-stage signals from technology data be used to estimate which technologies are more likely to experience sustained long-term growth\?/i
      )
    ).toBeInTheDocument();
  });

  it('renders both H1 and H2 hypothesis cards', () => {
    expect(screen.getByText('H1')).toBeInTheDocument();
    expect(screen.getByText('H2')).toBeInTheDocument();
  });

  it('renders the objective statement', () => {
    // getAllByText because ObjectiveStatement also renders this phrase standalone
    const matches = screen.getAllByText(/relative growth likelihood scores/i);
    expect(matches.length).toBeGreaterThanOrEqual(1);
  });

  it('renders the phase sequence with 3 steps', () => {
    // Phase numbered badges appear multiple times (sequence + timeline) — at least 1 each
    expect(screen.getAllByText('1').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('2').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('3').length).toBeGreaterThanOrEqual(1);
  });

  it('renders the project timeline with phase milestones', () => {
    expect(screen.getAllByText('Phase 1').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Phase 2').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Phase 3').length).toBeGreaterThanOrEqual(1);
  });

  it('does not render any loading indicators', () => {
    expect(
      document.querySelector('[aria-label="loading"]')
    ).not.toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
  });
});
