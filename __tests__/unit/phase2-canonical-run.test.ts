/**
 * @jest-environment node
 * @file __tests__/unit/phase2-canonical-run.test.ts
 * @description O06C integration tests verifying manifest-driven Phase 2 run
 *   resolution (v2-tfidf-pathA-20261213), exact O06B numerical parity, SNR
 *   population, anchorFailures surfacing, and Phase 3 Taxonomy A boundary.
 */

import { resolveActivePhase2Run } from '@/lib/phase2-run';
import { getPhase2Summary } from '@/lib/phase2-service';
import { getFindingsData, getSupportingInsightsData } from '@/lib/phase2-findings-service';

describe('O06C Canonical Phase 2 Application Integration', () => {
  it('resolves active Phase 2 run v2-tfidf-pathA-20261213 aligned with canonical Phase 1 tfidf', () => {
    const run = resolveActivePhase2Run();
    expect(run.phase2RunId).toBe('v2-tfidf-pathA-20261213');
    expect(run.phase1RunId).toBe('v2-tfidf-2026-03-30T07:51:58.693275');
    expect(run.taxonomyTrack).toBe('tfidf');
    expect(run.methodologyLabel).toBe('Historical Methodology Reproduction — Path A');
    expect(run.inSampleSurvivalAucRoc).toBeCloseTo(0.7457, 3);
    expect(run.anchorFailures.some((f) => f.anchor_year === 2007)).toBe(true);
  });

  it('serves exact O06B metrics from getPhase2Summary()', async () => {
    const res = await getPhase2Summary();
    expect(res.success).toBe(true);
    if (!res.success) return;

    const d = res.data;
    expect(d.phase2RunId).toBe('v2-tfidf-pathA-20261213');
    expect(d.taxonomyTrack).toBe('tfidf');
    expect(d.totalClusters).toBe(200);
    expect(d.sustainedCount).toBe(108);
    expect(d.notSustainedCount).toBe(92);

    const surv = d.modelPerformance.find((m) => m.model.includes('Survival'));
    const imp = d.modelPerformance.find((m) => m.model.includes('Impact'));
    const qual = d.modelPerformance.find((m) => m.model.includes('Quality'));
    expect(surv?.value).toBeCloseTo(0.7197, 4);
    expect(imp?.value).toBeCloseTo(0.8233, 4);
    expect(qual?.value).toBeCloseTo(0.3283, 4);

    // SNR populated (CR-016 fix)
    const h2 = d.hypothesisSummary?.find((r) => r.hypothesis === 'H2 Scale');
    expect(h2?.snr).toBeCloseTo(2.7327, 3);
  });

  it('serves canonical O06B focal inference and anchor failures from getFindingsData()', async () => {
    const findings = await getFindingsData();
    expect(findings.live).toBe(true);
    expect(findings.provenance?.phase2RunId).toBe('v2-tfidf-pathA-20261213');
    expect(findings.provenance?.anchorFailures.some((f) => f.anchor_year === 2007)).toBe(true);

    const h1 = findings.tests.find((t) => t.id === 'H1');
    const h2 = findings.tests.find((t) => t.id === 'H2');
    const h3 = findings.tests.find((t) => t.id === 'H3');
    expect(h1?.baseline.coefficientRaw).toBeCloseTo(0.032118, 5);
    expect(h1?.baseline.pValueTwoSided).toBeCloseTo(0.002009, 5);
    expect(h2?.baseline.coefficientRaw).toBeCloseTo(0.976685, 5);
    expect(h3?.baseline.coefficientRaw).toBeCloseTo(0.110703, 5);

    const supporting = await getSupportingInsightsData();
    expect(supporting.coefficients).toHaveLength(5);
    expect(supporting.anchorStability).toHaveLength(3);
  });
});
