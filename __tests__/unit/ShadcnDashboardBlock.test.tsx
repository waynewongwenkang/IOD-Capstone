import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

// Mock the client-side chart component to avoid Recharts in test environment
jest.mock('../../app/components/blocks/ShadcnDashboardChart.client', () => {
  return function DummyChart() {
    return <div data-testid="chart">chart</div>;
  };
});

// Mock the bar chart to avoid Recharts in test environment
jest.mock('../../app/components/blocks/Top10ClustersChart.client', () => {
  return function DummyBarChart() {
    return <div data-testid="bar-chart">bar-chart</div>;
  };
});

// Mock the drilldown panel to avoid fetch() calls during unit tests
jest.mock('../../app/components/blocks/ClusterDrilldown.client', () => {
  return function DummyDrilldown() {
    return <div data-testid="drilldown">drilldown</div>;
  };
});

import ShadcnDashboardBlock from '../../app/components/blocks/ShadcnDashboardBlock';

const sampleSummary = {
  totalClusters: 1,
  totalPatents: 10,
  yearRange: { start: 1976, end: 1977 },
  clusters: [
    {
      clusterId: 1,
      clusterName: 'Test Cluster A',
      totalPatents: 10,
      growthSeries: [
        { year: 1976, count: 3 },
        { year: 1977, count: 7 },
      ],
    },
  ],
};

describe('ShadcnDashboardBlock', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('renders stat cards and chart placeholder', () => {
    render(<ShadcnDashboardBlock summary={sampleSummary as any} />);

    expect(screen.getAllByText('Clusters').length).toBeGreaterThan(0);
    expect(screen.getByText('1')).toBeInTheDocument();
    expect(screen.getAllByText(/Patents/i).length).toBeGreaterThan(0);
    expect(screen.getAllByText('10').length).toBeGreaterThan(0);
  });

  it('toggles cluster selection and persists to localStorage', () => {
    render(<ShadcnDashboardBlock summary={sampleSummary as any} />);

    const checkbox = screen.getByRole('checkbox', { name: /Test Cluster A/i });
    // initially selected by default (first 3 selected in component)
    expect(checkbox).toBeChecked();

    // uncheck
    fireEvent.click(checkbox);
    expect(checkbox).not.toBeChecked();

    const raw = window.localStorage.getItem('dashboard:phase1');
    expect(raw).toBeTruthy();
    const parsed = JSON.parse(raw as string);
    expect(Array.isArray(parsed.selectedIds)).toBe(true);
  });
});
