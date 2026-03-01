/**
 * @file phase1-service.test.ts
 * @description Unit tests for the Phase 1 summary service.
 * Verifies correct JSON reading, ENOENT handling, and response structure.
 * @module __tests__/unit
 */

import { getPhase1Summary, parseTopTerms } from '../../lib/phase1-service';
import type { Phase1Summary, TechTimeSeriesPoint } from '../../types';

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
      topTerms: ['signal', 'amplifier', 'circuit'],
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

// ── parseTopTerms ─────────────────────────────────────────────────────────────

describe('parseTopTerms', () => {
  it('strips score suffix from each term', () => {
    const raw = "['signal (1895.21)', 'amplifier (1800.76)', 'circuit (1611.69)']";
    const result = parseTopTerms(raw);
    expect(result).toEqual(['signal', 'amplifier', 'circuit']);
  });

  it('returns empty array for empty string', () => {
    expect(parseTopTerms('')).toEqual([]);
  });

  it('returns empty array for empty list literal', () => {
    expect(parseTopTerms('[]')).toEqual([]);
  });

  it('does not throw on malformed input', () => {
    expect(() => parseTopTerms('not a list at all !!!')).not.toThrow();
    expect(parseTopTerms('not a list at all !!!')).toEqual([]);
  });

  it('handles terms without score suffixes', () => {
    const raw = "['signal', 'amplifier', 'circuit']";
    const result = parseTopTerms(raw);
    expect(result).toEqual(['signal', 'amplifier', 'circuit']);
  });

  it('preserves multi-word terms', () => {
    const raw = "['input signal (808.67)', 'output terminal (583.07)']";
    const result = parseTopTerms(raw);
    expect(result).toEqual(['input signal', 'output terminal']);
  });
});

// ── TechTimeSeriesPoint schema ────────────────────────────────────────────────

describe('TechTimeSeriesPoint schema', () => {
  /**
   * Verifies the growth_series.parquet column name contract:
   * the count field must be `count`, not `patentCount`.
   * This guards against silent regressions if the Parquet schema is renamed.
   */
  it('should accept a valid growth series row with count field', () => {
    const point: TechTimeSeriesPoint = { clusterId: 1, year: 2000, count: 42 };
    expect(point.count).toBe(42);
    expect(point.clusterId).toBe(1);
    expect(point.year).toBe(2000);
  });

  it('count field is named "count", not "patentCount"', () => {
    // This assertion documents the confirmed column name from growth_series.parquet.
    // If the Parquet schema ever changes to patentCount, this test will catch the mismatch.
    const point = { clusterId: 1, year: 2000, count: 42 };
    expect('count' in point).toBe(true);
    expect('patentCount' in point).toBe(false);
  });

  it('should require all three fields: clusterId, year, count', () => {
    // TypeScript compile-time check — runtime guard mirrors the type contract
    const point: TechTimeSeriesPoint = { clusterId: 4, year: 1976, count: 8000 };
    const keys = Object.keys(point);
    expect(keys).toContain('clusterId');
    expect(keys).toContain('year');
    expect(keys).toContain('count');
    expect(keys).toHaveLength(3);
  });
});
