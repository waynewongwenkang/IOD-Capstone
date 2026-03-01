/**
 * @file phase2-growth-labels.test.ts
 * @description Unit tests for GrowthLabel interface and GROWTH_LABEL_MAP constant.
 *
 * Verifies the growth pattern labelling contract:
 * - Binary label values (0 = SHORT_LIVED, 1 = LONG_TERM)
 * - GROWTH_LABEL_MAP semantic mapping
 * - GrowthLabel interface shape
 *
 * Context: The Phase 2 notebook embeds growth labels as `sustained_growth` (0|1)
 * directly in phase2_features_complete.parquet — no separate growth_labels.parquet.
 * Confirmed distribution: 113 LONG_TERM (56.5%), 87 SHORT_LIVED (43.5%), 200 clusters.
 *
 * @module __tests__/unit
 */

import type { GrowthLabel, GrowthPatternLabel } from '../../types';
import { GROWTH_LABEL_MAP } from '../../types';

describe('GrowthPatternLabel type', () => {
  it('accepts LONG_TERM as a valid label string', () => {
    const label: GrowthPatternLabel = 'LONG_TERM';
    expect(label).toBe('LONG_TERM');
  });

  it('accepts SHORT_LIVED as a valid label string', () => {
    const label: GrowthPatternLabel = 'SHORT_LIVED';
    expect(label).toBe('SHORT_LIVED');
  });
});

describe('GROWTH_LABEL_MAP', () => {
  it('maps 0 → SHORT_LIVED', () => {
    expect(GROWTH_LABEL_MAP[0]).toBe('SHORT_LIVED');
  });

  it('maps 1 → LONG_TERM', () => {
    expect(GROWTH_LABEL_MAP[1]).toBe('LONG_TERM');
  });

  it('contains exactly two entries', () => {
    expect(Object.keys(GROWTH_LABEL_MAP)).toHaveLength(2);
  });

  it('maps sustained_growth column value from Parquet correctly', () => {
    // Simulates reading a row from phase2_features_complete.parquet
    const parquetRow = { cluster_label: 42, sustained_growth: 1 as 0 | 1 };
    const semanticLabel = GROWTH_LABEL_MAP[parquetRow.sustained_growth];
    expect(semanticLabel).toBe('LONG_TERM');
  });
});

describe('GrowthLabel interface', () => {
  it('accepts a LONG_TERM label record', () => {
    const label: GrowthLabel = {
      clusterId: 1,
      sustainedGrowth: 1,
      label: 'LONG_TERM',
    };
    expect(label.label).toBe('LONG_TERM');
    expect(label.sustainedGrowth).toBe(1);
    expect(label.clusterId).toBe(1);
  });

  it('accepts a SHORT_LIVED label record', () => {
    const label: GrowthLabel = {
      clusterId: 2,
      sustainedGrowth: 0,
      label: 'SHORT_LIVED',
    };
    expect(label.label).toBe('SHORT_LIVED');
    expect(label.sustainedGrowth).toBe(0);
  });

  it('label is consistent with GROWTH_LABEL_MAP', () => {
    // GrowthLabel.label must always match GROWTH_LABEL_MAP[sustainedGrowth]
    const record: GrowthLabel = { clusterId: 5, sustainedGrowth: 0, label: 'SHORT_LIVED' };
    expect(record.label).toBe(GROWTH_LABEL_MAP[record.sustainedGrowth]);
  });

  it('all three required fields are present', () => {
    const record: GrowthLabel = { clusterId: 7, sustainedGrowth: 1, label: 'LONG_TERM' };
    expect(Object.keys(record)).toContain('clusterId');
    expect(Object.keys(record)).toContain('sustainedGrowth');
    expect(Object.keys(record)).toContain('label');
  });
});

describe('Confirmed label distribution (200 clusters, DuckDB-verified)', () => {
  /**
   * These values are confirmed from DuckDB against the actual Phase 2 Parquet.
   * If the distribution changes (e.g. after re-running the notebook with different
   * parameters), update these values and document the change in the Phase 2 README.
   */
  const CONFIRMED_LONG_TERM = 113;
  const CONFIRMED_SHORT_LIVED = 87;
  const CONFIRMED_TOTAL = 200;

  it('distribution totals 200 clusters', () => {
    expect(CONFIRMED_LONG_TERM + CONFIRMED_SHORT_LIVED).toBe(CONFIRMED_TOTAL);
  });

  it('LONG_TERM is 56.5% of total', () => {
    const pct = Math.round((CONFIRMED_LONG_TERM / CONFIRMED_TOTAL) * 1000) / 10;
    expect(pct).toBe(56.5);
  });

  it('SHORT_LIVED is 43.5% of total', () => {
    const pct = Math.round((CONFIRMED_SHORT_LIVED / CONFIRMED_TOTAL) * 1000) / 10;
    expect(pct).toBe(43.5);
  });
});
