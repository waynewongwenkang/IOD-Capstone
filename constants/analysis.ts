/**
 * @file analysis.ts
 * @description Project-wide constants for the capstone (phases, window sizes,
 * research question, hypotheses). Used by UI components and services.
 */

export const EARLY_WINDOW_YEARS = 5;

export const DATASET_START_YEAR = 1976;

export const PHASES = [
  {
    number: 1,
    name: 'Technology Identification and Growth Tracking',
    anchor: 'phase1',
    status: 'complete',
    accentColor: '#30d158',
    deliverables: [
      'Cluster assignments (parquet)',
      'growth_series.parquet',
      'Cluster growth summaries',
    ],
  },
  {
    number: 2,
    name: 'Drivers of Sustained Growth',
    anchor: 'phase2',
    status: 'in-progress',
    accentColor: '#ffd60a',
    deliverables: ['Early-stage features', 'Growth labels', 'Interpretable model'],
  },
  {
    number: 3,
    name: 'Assessment of Emerging Technologies',
    anchor: 'phase3',
    status: 'not-started',
    accentColor: '#2997ff',
    deliverables: ['Scoring cohort', 'Relative likelihood scores'],
  },
] as const;

export const RESEARCH_QUESTION =
  'Can early-stage signals from technology data be used to estimate which technologies are more likely to experience sustained long-term growth?';

export const HYPOTHESES = {
  h1: {
    label: 'H1 — Citation Influence Hypothesis',
    description:
      'Technology clusters that accumulate higher forward citations per patent are more likely to exhibit sustained long-term growth.',
  },
  h2: {
    label: 'H2 — Early Signal Hypothesis',
    description:
      'Early-stage citation intensity, measured within a fixed post-publication window, is positively associated with the likelihood of sustained growth in a technology cluster.',
  },
} as const;

export type Phase = (typeof PHASES)[number];

export const MIN_CLUSTER_SIZE = 10;
export const MIN_CLUSTER_LIFESPAN_YEARS = 8;

export default {
  EARLY_WINDOW_YEARS,
  DATASET_START_YEAR,
  PHASES,
  RESEARCH_QUESTION,
  HYPOTHESES,
};
