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
  topTerms: string[];
  onClearYear?: () => void;
}

export default function ClusterDrilldown({
  clusterId,
  year,
  clusterName: _clusterName,
  topTerms,
  onClearYear,
}: Props) {
  const [data, setData] = useState<DrilldownData | null>(null);
  const [loading, setLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (clusterId === null) {
      setData(null);
      return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setLoading(true);

    const url = year
      ? `/api/phase1/cluster/${clusterId}/drilldown?year=${year}`
      : `/api/phase1/cluster/${clusterId}/drilldown`;

    fetch(url, { signal: controller.signal })
      .then((r) => r.json())
      .then((json) => {
        if (json?.success && json.data) {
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
  }, [clusterId, year]); // eslint-disable-line react-hooks/exhaustive-deps

  // Merge topTerms into existing data whenever topTerms prop changes and
  // we already have a response that had no terms (common on first load).
  useEffect(() => {
    if (data && !data.topTerms?.length && topTerms?.length) {
      setData((prev) => prev ? { ...prev, topTerms } : prev);
    }
  }, [topTerms]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <ClusterDrilldownPanel
      data={data}
      loading={loading}
      selectedYear={year}
      onClearYear={onClearYear}
    />
  );
}
