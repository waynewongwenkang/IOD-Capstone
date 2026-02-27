import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import DatasetIntro from '../../app/components/ui/DatasetIntro';

describe('DatasetIntro', () => {
  const mockPayload = {
    success: true,
    data: {
      source: 'PatentView',
      provenance: 'United States Patent and Trademark Office',
      timeCoverage: { start: 1976, end: 2024 },
      fieldsUsed: ['title', 'abstract', 'publicationYear'],
      recordCount: 12345,
    },
  };

  beforeEach(() => {
    // @ts-ignore
    global.fetch = jest.fn(() =>
      Promise.resolve({ json: () => Promise.resolve(mockPayload) })
    );
  });

  afterEach(() => {
    // @ts-ignore
    global.fetch.mockRestore && global.fetch.mockRestore();
  });

  it('renders metadata returned by the API', async () => {
    render(<DatasetIntro />);
    await waitFor(() => expect(screen.getByText(/Dataset Introduction/)).toBeInTheDocument());
    expect(screen.getByText(/PatentView/)).toBeInTheDocument();
    expect(screen.getByText(/1976/)).toBeInTheDocument();
    expect(screen.getByText('title')).toBeInTheDocument();
    expect(screen.getByText('abstract')).toBeInTheDocument();
    expect(screen.getByText('publicationYear')).toBeInTheDocument();
    expect(screen.getByText(/12,345 records/)).toBeInTheDocument();
  });

  it('shows error state on fetch failure', async () => {
    // @ts-ignore
    global.fetch = jest.fn(() => Promise.reject(new Error('Network error')));
    render(<DatasetIntro />);
    await waitFor(() => expect(screen.getByLabelText('dataset-intro-error')).toBeInTheDocument());
  });
});

