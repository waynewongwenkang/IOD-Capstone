import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom';

// Mock the client-side chart to avoid rendering Recharts in tests
jest.mock('../../app/components/blocks/ShadcnDashboardChart.client', () => {
  return function DummyChart() {
    return <div data-testid="chart">chart</div>;
  };
});

// Mock the bar chart to avoid Recharts in tests
jest.mock('../../app/components/blocks/Top10ClustersChart.client', () => {
  return function DummyBarChart() {
    return <div data-testid="bar-chart">bar-chart</div>;
  };
});

// Mock the drilldown panel to avoid fetch() in integration tests
jest.mock('../../app/components/blocks/ClusterDrilldown.client', () => {
  return function DummyDrilldown() {
    return <div data-testid="drilldown">drilldown</div>;
  };
});

import ShadcnDashboardBlock from '../../app/components/blocks/ShadcnDashboardBlock';

const sampleSummary = {
  totalClusters: 2,
  totalPatents: 20,
  yearRange: { start: 2000, end: 2001 },
  clusters: [
    {
      clusterId: 101,
      clusterName: 'Keyboard Cluster',
      totalPatents: 12,
      growthSeries: [
        { year: 2000, count: 6 },
        { year: 2001, count: 6 },
      ],
    },
    {
      clusterId: 102,
      clusterName: 'Mouse Cluster',
      totalPatents: 8,
      growthSeries: [
        { year: 2000, count: 4 },
        { year: 2001, count: 4 },
      ],
    },
  ],
};

describe('Dashboard keyboard accessibility (integration)', () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it('allows toggling a cluster via keyboard (Enter/Space) on the cluster label', () => {
    render(<ShadcnDashboardBlock summary={sampleSummary as any} />);

    const label = screen.getByRole('button', { name: 'Keyboard Cluster' });
    // initially selected (component selects first few by default)
    const checkbox = screen.getByRole('checkbox', { name: /Keyboard Cluster/i });
    expect(checkbox).toBeChecked();

    // Press Space to toggle
    label.focus();
    fireEvent.keyDown(label, { key: ' ', code: 'Space' });
    expect(checkbox).not.toBeChecked();

    // Press Enter to toggle back
    fireEvent.keyDown(label, { key: 'Enter', code: 'Enter' });
    expect(checkbox).toBeChecked();
  });
});
