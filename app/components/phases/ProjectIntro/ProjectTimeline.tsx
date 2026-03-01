/**
 * @file ProjectTimeline.tsx
 * @description Documents analytical phase milestones against the project timeline.
 * @module phases/ProjectIntro
 *
 * @inputs None — static content
 * @outputs JSX milestone list
 */

import React from 'react';
import { EARLY_WINDOW_YEARS } from '@/constants/analysis';

interface Milestone {
  phase: string;
  deliverable: string;
  status: 'complete' | 'in-progress' | 'not-started';
}

const MILESTONES: Milestone[] = [
  {
    phase: 'Phase 1',
    deliverable: `NLP clustering complete — 127 technology clusters identified from 9.36M patents (1976–present). Growth series constructed using ${EARLY_WINDOW_YEARS}-year early-signal window.`,
    status: 'complete',
  },
  {
    phase: 'Phase 2',
    deliverable: `Early-stage features extracted (first 3 years per cluster). Growth labels assigned retrospectively. Interpretable model trained to test H1 and H2. Survival: 78.3% accuracy, ROC-AUC 0.845.`,
    status: 'complete',
  },
  {
    phase: 'Phase 3',
    deliverable:
      'Trained model applied to emerging clusters. Relative growth likelihood scores produced and ranked. Results displayed on prototype.',
    status: 'not-started',
  },
];

const STATUS_STYLES: Record<Milestone['status'], string> = {
  complete: 'bg-[#30d158]/15 text-[#30d158]',
  'in-progress': 'bg-[#ffd60a]/15 text-[#ffd60a]',
  'not-started': 'bg-[#3a3a3c] text-[#a1a1a6]',
};

const STATUS_LABELS: Record<Milestone['status'], string> = {
  complete: 'Complete',
  'in-progress': 'In Progress',
  'not-started': 'Not Started',
};

/**
 * ProjectTimeline
 *
 * Displays phase milestones with delivery status indicators.
 * References EARLY_WINDOW_YEARS to keep timeline text in sync with constants.
 *
 * @returns {JSX.Element}
 */
export default function ProjectTimeline() {
  return (
    <div>
      <p className="mb-2 text-xs uppercase tracking-[0.3em] text-[#a1a1a6]">
        Project Progress
      </p>
      <h3 className="mb-7 text-[22px] font-semibold text-[#f5f5f7]">
        Where we are.
      </h3>
      <ul className="space-y-4">
        {MILESTONES.map((m) => (
          <li
            key={m.phase}
            className="rounded-[14px] border border-[#3a3a3c] bg-[#1d1d1f] p-5"
          >
            <div className="mb-2 flex items-center gap-3">
              <span className="text-[13px] font-semibold text-[#2997ff]">
                {m.phase}
              </span>
              <span
                className={`rounded-full px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${STATUS_STYLES[m.status]}`}
              >
                {STATUS_LABELS[m.status]}
              </span>
            </div>
            <p className="text-[14px] leading-relaxed text-[#a1a1a6]">
              {m.deliverable}
            </p>
          </li>
        ))}
      </ul>
    </div>
  );
}
