/**
 * @jest-environment node
 * @file __tests__/unit/phase3-run-resolution.test.ts
 * @description Focused regression tests for Phase 3 manifest-driven run
 * resolution, cross-phase analytical identity alignment (Phase 1 -> Phase 2 ->
 * Phase 3), fail-closed error handling, and canonical leaderboard/cluster checks.
 */

import fs from 'fs';
import { resolveActivePhase3Run, Phase3RunUnavailableError } from '@/lib/phase3-run';
import { getPhase3Summary } from '@/lib/phase3-service';
import { GET as getPhase3Cluster } from '@/app/api/phase3/cluster/[id]/route';
import { GET as getPhase3Search } from '@/app/api/phase3/search/route';

describe('Phase 3 manifest-driven run resolution & cross-phase identity', () => {
  it('resolves the canonical Taxonomy C Phase 3 Path A run aligned with Phase 1 and Phase 2', () => {
    const run = resolveActivePhase3Run();
    expect(run.phase3RunId).toBe('v2-tfidf-pathA-20261213');
    expect(run.phase2RunId).toBe('v2-tfidf-pathA-20261213');
    expect(run.phase1RunId).toBe('v2-tfidf-2026-03-30T07:51:58.693275');
    expect(run.taxonomyTrack).toBe('tfidf');
    expect(run.methodologyLabel).toBe('Historical Methodology Reproduction — Path A');
    expect(run.embeddingModel).toEqual({
      name: 'Xenova/all-MiniLM-L6-v2',
      dim: 384,
      pooling: 'mean',
      normalize: true,
    });
    expect(run.volatilityDdofHistorical).toBe(0);
    expect(run.scoringWindow).toEqual([2021, 2022, 2023]);
  });

  it('returns all 200 canonical clusters and verified Top 5 GPS leaderboard in getPhase3Summary()', async () => {
    const res = await getPhase3Summary();
    expect(res.success).toBe(true);
    if (!res.success) return;

    expect(res.data.totalScored).toBe(200);
    expect(res.data.leaderboard).toHaveLength(200);
    expect(res.data.provenance?.phase3RunId).toBe('v2-tfidf-pathA-20261213');
    expect(res.data.provenance?.phase2RunId).toBe('v2-tfidf-pathA-20261213');
    expect(res.data.provenance?.phase1RunId).toBe('v2-tfidf-2026-03-30T07:51:58.693275');
    expect(res.data.provenance?.methodologyLabel).toBe('Historical Methodology Reproduction — Path A');

    const top5 = res.data.leaderboard.slice(0, 5).map((r) => ({
      id: r.cluster_label,
      name: r.cluster_name,
      gps: Number(r.growth_potential_score.toFixed(6)),
    }));
    expect(top5).toEqual([
      { id: 143, name: 'Surgical Instruments and Devices', gps: 0.993333 },
      { id: 122, name: 'Carbon-based Material Processing', gps: 0.968333 },
      { id: 32, name: 'Household and Laboratory Equipment', gps: 0.961667 },
      { id: 0, name: 'Vehicle and Work Vehicle Technology', gps: 0.928333 },
      { id: 72, name: 'Electric Vehicle Power Systems', gps: 0.905 },
    ]);
  });

  it('fails closed with PHASE3_RUN_UNAVAILABLE when active_run.json is missing (no silent fallback)', () => {
    const spy = jest.spyOn(fs, 'existsSync').mockImplementation((p) => {
      if (String(p).endsWith('phase3\\active_run.json') || String(p).endsWith('phase3/active_run.json')) {
        return false;
      }
      return jest.requireActual('fs').existsSync(p);
    });

    try {
      expect(() => resolveActivePhase3Run()).toThrow(Phase3RunUnavailableError);
      try {
        resolveActivePhase3Run();
      } catch (err) {
        expect((err as Phase3RunUnavailableError).code).toBe('PHASE3_RUN_UNAVAILABLE');
      }
    } finally {
      spy.mockRestore();
    }
  });

  it('fails closed with TAXONOMY_MISMATCH when manifest taxonomyTrack does not match active_run.json', () => {
    const realReadFileSync = jest.requireActual('fs').readFileSync;
    const spy = jest.spyOn(fs, 'readFileSync').mockImplementation((p, enc) => {
      const pStr = String(p);
      if (pStr.endsWith('phase3_manifest.json')) {
        const parsed = JSON.parse(realReadFileSync(p, 'utf-8'));
        parsed.taxonomyTrack = 'mpnet';
        return JSON.stringify(parsed);
      }
      return realReadFileSync(p, enc as BufferEncoding);
    });

    try {
      expect(() => resolveActivePhase3Run()).toThrow(Phase3RunUnavailableError);
      try {
        resolveActivePhase3Run();
      } catch (err) {
        expect((err as Phase3RunUnavailableError).code).toBe('TAXONOMY_MISMATCH');
      }
    } finally {
      spy.mockRestore();
    }
  });

  it('returns 404 NOT_FOUND for nonexistent cluster ID and 400 INVALID_ID for malformed ID', async () => {
    const res404 = await getPhase3Cluster(
      new Request('http://localhost:3000/api/phase3/cluster/9999'),
      { params: { id: '9999' } }
    );
    expect(res404.status).toBe(404);
    expect((await res404.json()).error.code).toBe('NOT_FOUND');

    const res400 = await getPhase3Cluster(
      new Request('http://localhost:3000/api/phase3/cluster/abc'),
      { params: { id: 'abc' } }
    );
    expect(res400.status).toBe(400);
    expect((await res400.json()).error.code).toBe('INVALID_ID');
  });

  it('handles empty queries gracefully in /api/phase3/search without invoking embedder', async () => {
    const res = await getPhase3Search(new Request('http://localhost:3000/api/phase3/search?q=%20%20%20'));
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data).toEqual({ results: [], query: '' });
  });
});
