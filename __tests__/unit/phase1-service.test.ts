/**
 * @file phase1-service.test.ts
 * @description Unit tests for the Phase 1 summary service.
 * Verifies correct JSON reading, ENOENT handling, and response structure.
 * @module __tests__/unit
 */

import { getPhase1Summary } from '../../lib/phase1-service';
import type { Phase1Summary } from '../../types';

// Mock fs/promises to avoid real file I/O in unit tests
jest.mock('fs/promises', () => ({
  readFile: jest.fn(),
}));

// Mock logger to suppress output
jest.mock('../../lib/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

import { readFile } from 'fs/promises';
const mockReadFile = readFile as jest.MockedFunction<typeof readFile>;

// ── Test fixture ─────────────────────────────────────────────────────────────

const MOCK_SUMMARY: Phase1Summary = {
  totalClusters: 127,
  totalPatents: 9_361_444,
  yearRange: { start: 1976, end: 2024 },
  clusters: [
    {
      clusterId: 4,
      clusterName: 'Diverse Machines and Processing Systems',
      totalPatents: 1_100_000,
      startYear: 1976,
      endYear: 2024,
      growthSeries: [{ clusterId: 4, year: 1976, count: 8000 }],
    },
  ],
};

// ── Tests ─────────────────────────────────────────────────────────────────────

describe('getPhase1Summary', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('returns success:true with parsed data when file exists', async () => {
    mockReadFile.mockResolvedValueOnce(JSON.stringify(MOCK_SUMMARY));

    const result = await getPhase1Summary();

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.totalClusters).toBe(127);
      expect(result.data.totalPatents).toBe(9_361_444);
      expect(result.data.yearRange.start).toBe(1976);
      expect(result.data.yearRange.end).toBe(2024);
      expect(result.data.clusters).toHaveLength(1);
    }
  });

  it('returns PHASE1_NOT_READY when file does not exist', async () => {
    const notFoundError = Object.assign(new Error('ENOENT: no such file'), {
      code: 'ENOENT',
    });
    mockReadFile.mockRejectedValueOnce(notFoundError);

    const result = await getPhase1Summary();

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe('PHASE1_NOT_READY');
      expect(result.error.message).toMatch(/export_phase1_summary\.py/);
    }
  });

  it('returns PHASE1_READ_ERROR on unexpected errors', async () => {
    mockReadFile.mockRejectedValueOnce(new Error('Disk full'));

    const result = await getPhase1Summary();

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe('PHASE1_READ_ERROR');
      expect(result.error.message).toBe('Disk full');
    }
  });

  it('returns PHASE1_READ_ERROR with "Unknown error" for non-Error throws', async () => {
    mockReadFile.mockRejectedValueOnce('string error');

    const result = await getPhase1Summary();

    expect(result.success).toBe(false);
    if (!result.success) {
      expect(result.error.code).toBe('PHASE1_READ_ERROR');
      expect(result.error.message).toBe('Unknown error');
    }
  });

  it('calls readFile with the correct path suffix', async () => {
    mockReadFile.mockResolvedValueOnce(JSON.stringify(MOCK_SUMMARY));

    await getPhase1Summary();

    expect(mockReadFile).toHaveBeenCalledTimes(1);
    const calledPath = mockReadFile.mock.calls[0][0] as string;
    expect(calledPath).toMatch(/data[\\/]outputs[\\/]phase1[\\/]phase1_summary\.json$/);
    expect(mockReadFile.mock.calls[0][1]).toBe('utf-8');
  });
});
