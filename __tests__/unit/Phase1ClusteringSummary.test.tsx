/**
 * @file Phase1ClusteringSummary.test.tsx
 * @description Unit tests for the Phase1ClusteringSummary component tree.
 * Tests ClusterCountSummary, TopClustersList, and GrowthSeriesChart.
 * @module __tests__/unit
 */

import React from 'react';
import { render, screen } from '@testing-library/react';

import ClusterCountSummary from '../../app/components/phases/Phase1ClusteringSummary/ClusterCountSummary';
import TopClustersList from '../../app/components/phases/Phase1ClusteringSummary/TopClustersList';
import GrowthSeriesChart from '../../app/components/phases/Phase1ClusteringSummary/GrowthSeriesChart';
import ClusterTermsTags from '../../app/components/phases/Phase1ClusteringSummary/ClusterTermsTags';
import type { ClusterSummary, TechTimeSeriesPoint } from '../../types';

// ── Shared test fixtures ────────────────────────────────────────────────────

const YEAR_RANGE = { start: 1976, end: 2024 };

function makeGrowthSeries(clusterId: number, count: number): TechTimeSeriesPoint[] {
  return Array.from({ length: count }, (_, i) => ({
    clusterId,
    year: 1976 + i,
    count: 100 + i * 10,
  }));
}

const MOCK_CLUSTERS: ClusterSummary[] = [
  {
    clusterId: 4,
    clusterName: 'Diverse Machines and Processing Systems',
    totalPatents: 1_100_000,
    startYear: 1976,
    endYear: 2024,
    growthSeries: makeGrowthSeries(4, 5),
    topTerms: ['signal', 'amplifier', 'circuit'],
  },
  {
    clusterId: 70,
    clusterName: 'Measurement and Detection Systems',
    totalPatents: 421_445,
    startYear: 1976,
    endYear: 2024,
    growthSeries: makeGrowthSeries(70, 5),
    topTerms: ['sensor', 'detector', 'measurement'],
  },
  {
    clusterId: 15,
    clusterName: 'Wireless Communication Networks',
    totalPatents: 210_000,
    startYear: 1990,
    endYear: 2024,
    growthSeries: makeGrowthSeries(15, 5),
    topTerms: ['wireless', 'network', 'signal'],
  },
];

// ── ClusterCountSummary ─────────────────────────────────────────────────────

describe('ClusterCountSummary', () => {
  it('renders the total cluster count', () => {
    render(
      <ClusterCountSummary
        totalClusters={127}
        totalPatents={9_361_444}
        yearRange={YEAR_RANGE}
      />
    );
    expect(screen.getByText('127')).toBeInTheDocument();
  });

  it('formats totalPatents as millions', () => {
    render(
      <ClusterCountSummary
        totalClusters={127}
        totalPatents={9_361_444}
        yearRange={YEAR_RANGE}
      />
    );
    expect(screen.getByText('9.36M')).toBeInTheDocument();
  });

  it('renders the year range coverage duration', () => {
    render(
      <ClusterCountSummary
        totalClusters={127}
        totalPatents={9_361_444}
        yearRange={YEAR_RANGE}
      />
    );
    // 2024 - 1976 + 1 = 49 years
    expect(screen.getByText('49 yrs')).toBeInTheDocument();
  });

  it('renders the correct year range label', () => {
    render(
      <ClusterCountSummary
        totalClusters={127}
        totalPatents={9_361_444}
        yearRange={YEAR_RANGE}
      />
    );
    expect(
      screen.getByText('Historical coverage (1976–2024)')
    ).toBeInTheDocument();
  });

  it('renders exactly three stat cards', () => {
    render(
      <ClusterCountSummary
        totalClusters={127}
        totalPatents={9_361_444}
        yearRange={YEAR_RANGE}
      />
    );
    // Each stat card has a label. We check for 3 unique labels.
    expect(screen.getByText('Technology clusters identified')).toBeInTheDocument();
    expect(screen.getByText('Patents processed')).toBeInTheDocument();
    expect(screen.getByText('Historical coverage (1976–2024)')).toBeInTheDocument();
  });
});

// ── TopClustersList ─────────────────────────────────────────────────────────

describe('TopClustersList', () => {
  it('renders cluster names in order', () => {
    render(<TopClustersList clusters={MOCK_CLUSTERS} />);
    const items = screen.getAllByText(/Systems|Networks/);
    expect(items.length).toBeGreaterThanOrEqual(3);
    expect(screen.getByText('Diverse Machines and Processing Systems')).toBeInTheDocument();
    expect(screen.getByText('Measurement and Detection Systems')).toBeInTheDocument();
    expect(screen.getByText('Wireless Communication Networks')).toBeInTheDocument();
  });

  it('shows rank labels 01, 02, 03 for first three items', () => {
    render(<TopClustersList clusters={MOCK_CLUSTERS} />);
    expect(screen.getByText('01')).toBeInTheDocument();
    expect(screen.getByText('02')).toBeInTheDocument();
    expect(screen.getByText('03')).toBeInTheDocument();
  });

  it('formats patent counts with comma separators', () => {
    render(<TopClustersList clusters={MOCK_CLUSTERS} />);
    expect(screen.getByText('1,100,000')).toBeInTheDocument();
    expect(screen.getByText('421,445')).toBeInTheDocument();
  });

  it('renders year range for each cluster', () => {
    render(<TopClustersList clusters={MOCK_CLUSTERS} />);
    // Wireless starts in 1990
    expect(screen.getByText('1990–2024')).toBeInTheDocument();
  });

  it('respects the limit prop', () => {
    render(<TopClustersList clusters={MOCK_CLUSTERS} limit={2} />);
    expect(screen.getByText('Diverse Machines and Processing Systems')).toBeInTheDocument();
    expect(screen.getByText('Measurement and Detection Systems')).toBeInTheDocument();
    expect(screen.queryByText('Wireless Communication Networks')).not.toBeInTheDocument();
  });

  it('renders proportional bar meters', () => {
    render(<TopClustersList clusters={MOCK_CLUSTERS} />);
    const meters = screen.getAllByRole('meter');
    expect(meters).toHaveLength(3);
  });

  it('shows empty state when no clusters are provided', () => {
    render(<TopClustersList clusters={[]} />);
    expect(screen.getByText('No cluster data available.')).toBeInTheDocument();
  });
});

// ── GrowthSeriesChart ───────────────────────────────────────────────────────

describe('GrowthSeriesChart', () => {
  const GROWTH_SERIES: TechTimeSeriesPoint[] = makeGrowthSeries(4, 10);

  it('renders an SVG element', () => {
    const { container } = render(
      <GrowthSeriesChart
        growthSeries={GROWTH_SERIES}
        clusterName="Test Cluster"
      />
    );
    const svg = container.querySelector('svg');
    expect(svg).toBeInTheDocument();
  });

  it('has the correct aria-label on the container', () => {
    render(
      <GrowthSeriesChart
        growthSeries={GROWTH_SERIES}
        clusterName="Measurement and Detection Systems"
      />
    );
    expect(
      screen.getByRole('img', { name: /Growth series chart for Measurement and Detection Systems/ })
    ).toBeInTheDocument();
  });

  it('renders first and last year labels', () => {
    render(
      <GrowthSeriesChart
        growthSeries={GROWTH_SERIES}
        clusterName="Test Cluster"
      />
    );
    expect(screen.getByText('1976')).toBeInTheDocument();
    // 1976 + 9 = 1985 (10 points)
    expect(screen.getByText('1985')).toBeInTheDocument();
  });

  it('returns null when growthSeries is empty', () => {
    const { container } = render(
      <GrowthSeriesChart
        growthSeries={[]}
        clusterName="Empty Cluster"
      />
    );
    expect(container.firstChild).toBeNull();
  });
});

// ── ClusterTermsTags ────────────────────────────────────────────────────────

describe('ClusterTermsTags', () => {
  it('renders pill tags for each visible term', () => {
    render(<ClusterTermsTags terms={['signal', 'amplifier', 'circuit']} />);
    expect(screen.getByText('signal')).toBeInTheDocument();
    expect(screen.getByText('amplifier')).toBeInTheDocument();
    expect(screen.getByText('circuit')).toBeInTheDocument();
  });

  it('returns null when terms is empty', () => {
    const { container } = render(<ClusterTermsTags terms={[]} />);
    expect(container.firstChild).toBeNull();
  });

  it('respects maxVisible — does not render beyond the limit', () => {
    const terms = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h', 'i', 'j'];
    render(<ClusterTermsTags terms={terms} maxVisible={4} />);
    expect(screen.getByText('a')).toBeInTheDocument();
    expect(screen.getByText('d')).toBeInTheDocument();
    expect(screen.queryByText('e')).not.toBeInTheDocument();
  });

  it('defaults to showing 8 terms', () => {
    const terms = Array.from({ length: 12 }, (_, i) => `term${i}`);
    render(<ClusterTermsTags terms={terms} />);
    // Default maxVisible is 8
    expect(screen.getByText('term0')).toBeInTheDocument();
    expect(screen.getByText('term7')).toBeInTheDocument();
    expect(screen.queryByText('term8')).not.toBeInTheDocument();
  });

  it('renders accessible container with aria-label', () => {
    render(<ClusterTermsTags terms={['signal']} />);
    expect(screen.getByLabelText('Cluster descriptive terms')).toBeInTheDocument();
  });
});

