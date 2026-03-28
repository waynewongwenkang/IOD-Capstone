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
    name: 'Technology Structure Construction',
    anchor: 'phase1',
    status: 'complete',
    accentColor: '#30d158',
    deliverables: [
      'OBJECTIVE',
      'Construct coherent technology clusters from the full patent corpus.',
      'METHODOLOGY',
      '• Patent corpus construction with CPC text integration  ',
      '• TF-IDF vectorization and truncated SVD dimensionality reduction  ',
      '• MiniBatchKMeans clustering (K=200)  ',
      '• Cluster growth trajectory construction and semantic labelling  ',
      'DELIVERABLES',
      'Cluster assignments  ',
      'Technology growth trajectories  ',
    ],
  },
  {
    number: 2,
    name: 'Growth Mechanism Identification',
    anchor: 'phase2',
    status: 'complete',
    accentColor: '#ffd60a',
    deliverables: [
      'OBJECTIVE',
      'Model cluster-level early signals (Relative Years 0–2) and evaluate their association with sustained growth outcomes (Relative Years 3–10).',
      'METHODOLOGY',
      '• Measure early signals such as scale, growth trend, acceleration, volatility, and citation-based quality',
      '• Define which clusters go on to show stronger sustained growth',
      '• Test which early patterns are most associated with stronger later outcomes',
      'DELIVERABLES',
      'Cluster growth assessment  ',
      'Key early growth signals  ',
    ],
  },
  {
    number: 3,
    name: 'Emerging Technology Assessment',
    anchor: 'phase3',
    status: 'complete',
    accentColor: '#2997ff',
    deliverables: [
      'OBJECTIVE',
      'Assess recent technology clusters using learned growth mechanisms.',
      'METHODOLOGY',
      '• Model application to emerging cohorts  ',
      '• Relative likelihood scoring  ',
      '• Ranking and comparative benchmarking  ',
      '• Synthesis for decision insight  ',
      'DELIVERABLES',
      'Relative likelihood index  ',
      'Ranked emerging technology portfolio  ',
    ],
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
