'use client';

/**
 * @file ClusterDrilldown.client.tsx
 * @description Self-contained cluster drilldown panel for the dashboard.
 *
 * Fetches enriched cluster details from /api/phase1/cluster/:id/drilldown
 * and renders sample patents, top TF-IDF terms, and top CPC tokens.
 *
 * Used by ShadcnDashboardBlock when a cluster (and optional year) is selected.
 * Accepts pre-loaded topTerms from the summary to avoid an extra fetch.
 *
 * @module components/blocks
 */

import React, { useEffect, useRef, useState } from 'react';
import type { DrilldownData } from './ClusterDrilldownPanel.client';
import dynamic from 'next/dynamic';

const ClusterDrilldownPanel = dynamic(
  () => import('./ClusterDrilldownPanel.client'),
  { ssr: false }
);

interface Props {
  clusterId: number | null;
  year: number | null;
  clusterName: string;
  expectedTrack?: string;
  expectedRunId?: string;
  topTerms: string[];
  onClearYear?: () => void;
}

export default function ClusterDrilldown({
  clusterId,
  year,
  clusterName: _clusterName,
  expectedTrack,
  expectedRunId,
  topTerms,
  onClearYear,
}: Props) {
  const [data, setData] = useState<DrilldownData | null>(null);
  const [loading, setLoading] = useState(false);
  const [mismatchMessage, setMismatchMessage] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (clusterId === null) {
      setData(null);
      setMismatchMessage(null);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setData(null);
    setMismatchMessage(null);
    setLoading(true);

    const params = new URLSearchParams();
    if (year) params.set('year', String(year));
    params.set('expectedTrack', expectedTrack ?? 'unknown');
    if (expectedRunId) params.set('expectedRunId', expectedRunId);
    if (_clusterName) params.set('expectedName', _clusterName);
    const qs = params.toString();
    const url = `/api/phase1/cluster/${clusterId}/drilldown${qs ? `?${qs}` : ''}`;

    fetch(url, { signal: controller.signal })
      .then((r) => r.json())
      .then((json) => {
        if (!json?.success) {
          setData(null);
          if (json?.error?.code === 'TAXONOMY_MISMATCH' || json?.error?.code === 'PROVENANCE_UNAVAILABLE') {
            setMismatchMessage(json.error.message);
          }
          return;
        }
        if (json.data) {
          setMismatchMessage(null);
          // Merge pre-loaded topTerms if the API returned none
          const d = json.data as DrilldownData;
          if (!d.topTerms?.length && topTerms?.length) {
            d.topTerms = topTerms;
          }
          setData(d);
        }
      })
      .catch((e) => {
        if (e.name !== 'AbortError') { /* leave previous data */ }
      })
      .finally(() => setLoading(false));

    return () => controller.abort();
  }, [clusterId, year, _clusterName, expectedTrack, expectedRunId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Merge topTerms into existing data whenever topTerms prop changes and
  // we already have a response that had no terms (common on first load).
  useEffect(() => {
    if (data && !data.topTerms?.length && topTerms?.length) {
      setData((prev) => prev ? { ...prev, topTerms } : prev);
    }
  }, [topTerms]); // eslint-disable-line react-hooks/exhaustive-deps

  if (mismatchMessage) {
    return (
      <div
        role="alert"
        className="mt-4 rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs text-amber-300"
      >
        <strong>Drilldown disabled (taxonomy mismatch):</strong> {mismatchMessage}
      </div>
    );
  }

  return (
    <ClusterDrilldownPanel
      data={data}
      loading={loading}
      selectedYear={year}
      onClearYear={onClearYear}
    />
  );
}
