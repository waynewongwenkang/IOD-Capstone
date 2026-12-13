/**
 * @jest-environment node
 * @file __tests__/unit/taxonomy-compatibility.test.ts
 * @description O04A.5 adversarial regression tests verifying:
 *   1. Taxonomy & analytical run identity checks across all Phase 1 routes.
 *   2. Rejection of missing context (400), whitespace params (400),
 *      nonexistent cluster ID 9999 (404), mismatched track/run/name (409),
 *      and missing provenance metadata (503 fail-closed).
 *   3. Phase 1 summary routes expose authoritative taxonomyTrack & analyticalRunId.
 *   4. Phase 3 cluster detail reads compatible top_terms & sample_title from
 *      phase3_scored_clusters.parquet with null patent_id/year (no fabrication).
 */

import * as projectDuckdb from '@/lib/project-duckdb';
import { GET as getSummary } from '@/app/api/phase1/summary/route';
import { GET as getSample } from '@/app/api/phase1/cluster/[id]/route';
import { GET as getDetails } from '@/app/api/phase1/cluster/[id]/details/route';
import { GET as getDrilldown } from '@/app/api/phase1/cluster/[id]/drilldown/route';
import { GET as getRangeDrilldown } from '@/app/api/phase1/cluster/[id]/range-drilldown/route';
import { GET as getPhase3Cluster } from '@/app/api/phase3/cluster/[id]/route';

const TFIDF_RUN_ID = 'v2-tfidf-2026-03-30T07:51:58.693275';

describe('O04A.1 & O04A.5 Taxonomy Identity & Adversarial Regression Suite', () => {
  it('exposes canonical tfidf taxonomyTrack & analyticalRunId on Phase 1 summary (JSON & ?live=1 aligned)', async () => {
    const resJson = await getSummary(new Request('http://localhost:3000/api/phase1/summary'));
    const bodyJson = await resJson.json();
    expect(resJson.status).toBe(200);
    expect(bodyJson.data.taxonomyTrack).toBe('tfidf');
    expect(bodyJson.data.analyticalRunId).toBe(TFIDF_RUN_ID);
    expect(bodyJson.data.clusters[0].clusterId).toBe(192);
    expect(bodyJson.data.clusters[0].clusterName).toBe('Smart Actuator Holders');

    const resLive = await getSummary(new Request('http://localhost:3000/api/phase1/summary?live=1'));
    const bodyLive = await resLive.json();
    expect(resLive.status).toBe(200);
    expect(bodyLive.data.taxonomyTrack).toBe('tfidf');
    expect(bodyLive.data.analyticalRunId).toBe(TFIDF_RUN_ID);
  });

  it('allows matching taxonomyTrack, analyticalRunId, and clusterName', async () => {
    const url =
      `http://localhost:3000/api/phase1/cluster/68/range-drilldown?startYear=2016&endYear=2025` +
      `&expectedTrack=tfidf&expectedRunId=${encodeURIComponent(TFIDF_RUN_ID)}` +
      `&expectedName=Modular%20Distributed%20Security%20Computing`;
    const res = await getRangeDrilldown(new Request(url), { params: { id: '68' } });
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.taxonomyTrack).toBe('tfidf');
    expect(json.data.analyticalRunId).toBe(TFIDF_RUN_ID);
    expect(json.data.clusterName).toBe('Modular Distributed Security Computing');
    expect(json.data.kpi.rangeCount).toBe(22565);
  });

  it('allows explicit standalone=1 API access when DuckDB tfidf source is explicit', async () => {
    const res = await getSample(
      new Request('http://localhost:3000/api/phase1/cluster/68?standalone=1'),
      { params: { id: '68' } }
    );
    const json = await res.json();
    expect(res.status).toBe(200);
    expect(json.data.taxonomyTrack).toBe('tfidf');
    expect(json.data.analyticalRunId).toBe(TFIDF_RUN_ID);
  });

  it('rejects missing taxonomy context (400 MISSING_TAXONOMY_CONTEXT) on all cluster endpoints', async () => {
    for (const [fn, path] of [
      [getSample, '/api/phase1/cluster/68'],
      [getDetails, '/api/phase1/cluster/68/details'],
      [getDrilldown, '/api/phase1/cluster/68/drilldown?year=2020'],
      [getRangeDrilldown, '/api/phase1/cluster/68/range-drilldown?startYear=2016&endYear=2025'],
    ] as const) {
      const res = await fn(new Request(`http://localhost:3000${path}`), { params: { id: '68' } });
      const json = await res.json();
      expect(res.status).toBe(400);
      expect(json.error.code).toBe('MISSING_TAXONOMY_CONTEXT');
    }

    // Track identity alone (without expectedRunId) must also be rejected (O05.1)
    const resTrackOnly = await getDrilldown(
      new Request('http://localhost:3000/api/phase1/cluster/68/drilldown?expectedTrack=tfidf'),
      { params: { id: '68' } }
    );
    expect(resTrackOnly.status).toBe(400);
    expect((await resTrackOnly.json()).error.code).toBe('MISSING_TAXONOMY_CONTEXT');
  });

  it('rejects whitespace-only parameters (400 INVALID_TAXONOMY_PARAM)', async () => {
    const res1 = await getDrilldown(
      new Request('http://localhost:3000/api/phase1/cluster/68/drilldown?expectedTrack=tfidf&expectedName=%20%20'),
      { params: { id: '68' } }
    );
    expect(res1.status).toBe(400);
    expect((await res1.json()).error.code).toBe('INVALID_TAXONOMY_PARAM');

    const res2 = await getRangeDrilldown(
      new Request('http://localhost:3000/api/phase1/cluster/68/range-drilldown?expectedTrack=%20'),
      { params: { id: '68' } }
    );
    expect(res2.status).toBe(400);
    expect((await res2.json()).error.code).toBe('INVALID_TAXONOMY_PARAM');
  });

  it('returns 409 TAXONOMY_MISMATCH for mismatched track (mpnet vs tfidf)', async () => {
    const res = await getRangeDrilldown(
      new Request(
        'http://localhost:3000/api/phase1/cluster/68/range-drilldown?expectedTrack=mpnet&expectedRunId=v2-mpnet-2026-03-30T06%3A19%3A58.691361&expectedName=Sports%20and%20Recreational%20Equipment'
      ),
      { params: { id: '68' } }
    );
    const json = await res.json();
    expect(res.status).toBe(409);
    expect(json.error.code).toBe('TAXONOMY_MISMATCH');
    expect(json.error.details.reason).toBe('TRACK_MISMATCH');
  });

  it('returns 409 TAXONOMY_MISMATCH for same taxonomy (tfidf) but different analyticalRunId', async () => {
    const res = await getDetails(
      new Request('http://localhost:3000/api/phase1/cluster/68/details?expectedTrack=tfidf&expectedRunId=v1-tfidf-legacy'),
      { params: { id: '68' } }
    );
    const json = await res.json();
    expect(res.status).toBe(409);
    expect(json.error.code).toBe('TAXONOMY_MISMATCH');
    expect(json.error.details.reason).toBe('RUN_ID_MISMATCH');
  });

  it('returns 409 TAXONOMY_MISMATCH for incorrect clusterName even when track matches', async () => {
    const res = await getDrilldown(
      new Request(
        `http://localhost:3000/api/phase1/cluster/68/drilldown?expectedTrack=tfidf&expectedRunId=${encodeURIComponent(TFIDF_RUN_ID)}&expectedName=Wrong%20Cluster%20Name`
      ),
      { params: { id: '68' } }
    );
    const json = await res.json();
    expect(res.status).toBe(409);
    expect(json.error.code).toBe('TAXONOMY_MISMATCH');
    expect(json.error.details.reason).toBe('CLUSTER_NAME_MISMATCH');
  });

  it('returns 404 CLUSTER_NOT_FOUND for nonexistent cluster ID 9999 (never bypasses)', async () => {
    const res1 = await getDrilldown(
      new Request(
        `http://localhost:3000/api/phase1/cluster/9999/drilldown?expectedTrack=tfidf&expectedRunId=${encodeURIComponent(TFIDF_RUN_ID)}&expectedName=Sports`
      ),
      { params: { id: '9999' } }
    );
    expect(res1.status).toBe(404);
    expect((await res1.json()).error.code).toBe('CLUSTER_NOT_FOUND');

    const res2 = await getRangeDrilldown(
      new Request('http://localhost:3000/api/phase1/cluster/9999/range-drilldown?standalone=1'),
      { params: { id: '9999' } }
    );
    expect(res2.status).toBe(404);
    expect((await res2.json()).error.code).toBe('CLUSTER_NOT_FOUND');
  });

  it('fails closed (503 PROVENANCE_UNAVAILABLE) when taxonomy metadata is unavailable', async () => {
    const spy = jest
      .spyOn(projectDuckdb.provenanceProvider, 'get')
      .mockRejectedValueOnce(new Error('PROVENANCE_UNAVAILABLE: missing phase1_metadata'));

    try {
      const res = await getDrilldown(
        new Request(
          `http://localhost:3000/api/phase1/cluster/68/drilldown?expectedTrack=tfidf&expectedRunId=${encodeURIComponent(TFIDF_RUN_ID)}`
        ),
        { params: { id: '68' } }
      );
      const json = await res.json();
      expect(res.status).toBe(503);
      expect(json.error.code).toBe('PROVENANCE_UNAVAILABLE');
    } finally {
      spy.mockRestore();
    }
  });

  it('returns canonical Phase 3 cluster 143 with cross-phase provenance and real 2021-2023 patents', async () => {
    const res = await getPhase3Cluster(
      new Request('http://localhost:3000/api/phase3/cluster/143'),
      { params: { id: '143' } }
    );
    const json = await res.json();

    expect(res.status).toBe(200);
    expect(json.success).toBe(true);
    expect(json.data.clusterName).toBe('Surgical Instruments and Devices');
    expect(json.data.growthPotentialRank).toBe(1);
    expect(json.data.growthPotentialScore).toBeCloseTo(0.993333, 5);
    expect(json.data.topTerms.length).toBeGreaterThan(0);
    expect(json.data.provenance).toMatchObject({
      phase3RunId: 'v2-tfidf-pathA-20261213',
      phase2RunId: 'v2-tfidf-pathA-20261213',
      phase1RunId: 'v2-tfidf-2026-03-30T07:51:58.693275',
      taxonomyTrack: 'tfidf',
    });
    expect(json.data.titlesSource).toBe('projectDuckDB_phase1_cluster_assignments');
    expect(json.data.representativePatents.length).toBeGreaterThan(0);
    expect(json.data.representativePatents[0].patent_id).toBeTruthy();
    expect(json.data.representativePatents[0].year).toBeGreaterThanOrEqual(2021);
    expect(json.data.representativePatents[0].year).toBeLessThanOrEqual(2023);
  });
});
