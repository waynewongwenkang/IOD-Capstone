'use client';

import React, { useEffect, useState } from 'react';
import type { DatasetMetadata } from '@/types/index';

/**
 * DatasetIntro Component - Story 01 Phase 1
 *
 * @description
 * Displays dataset metadata at the start of the workflow to provide context.
 * Shows source provenance, time coverage, fields used, and record count.
 * Supports loading, error, and success states.
 *
 * @component
 * @returns {JSX.Element} Dataset introduction card with metadata
 */
export default function DatasetIntro() {
  const [metadata, setMetadata] = useState<DatasetMetadata | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        setLoading(true);
        const res = await fetch('/api/data/metadata');
        const payload = await res.json();
        if (cancelled) return;
        if (payload?.success) setMetadata(payload.data as DatasetMetadata);
        else setError(payload?.error?.message ?? 'Failed to load metadata');
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Unknown error');
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, []);

  // Loading state
  if (loading) {
    return (
      <section
        aria-label="dataset-intro-loading"
        className="mb-8 bg-white border border-slate-200 rounded-lg p-6 shadow-sm"
      >
        <div className="flex items-center justify-center h-24">
          <div className="text-sm text-slate-600">Loading dataset information…</div>
        </div>
      </section>
    );
  }

  // Error state
  if (error) {
    return (
      <section
        aria-label="dataset-intro-error"
        className="mb-8 bg-red-50 border border-red-200 rounded-lg p-6 shadow-sm"
      >
        <h2 className="text-lg font-semibold text-red-900 mb-2">Dataset Error</h2>
        <p className="text-sm text-red-700">{error}</p>
      </section>
    );
  }

  // No metadata state
  if (!metadata) {
    return (
      <section
        aria-label="dataset-intro-empty"
        className="mb-8 bg-slate-50 border border-slate-200 rounded-lg p-6 shadow-sm"
      >
        <p className="text-sm text-slate-600">No dataset information available</p>
      </section>
    );
  }

  // Success state
  return (
    <section
      aria-label="dataset-intro"
      className="mb-8 bg-white border border-slate-200 rounded-lg p-6 shadow-sm"
    >
      {/* Header: Title and Source */}
      <div className="mb-6">
        <h2 className="text-2xl font-semibold text-slate-900 mb-1">Dataset Introduction</h2>
        <p className="text-sm text-slate-600">
          {metadata.provenance || metadata.source}
        </p>
      </div>

      {/* Two-column layout: Coverage and Fields */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-0">
        {/* Left: Time Coverage */}
        <dl>
          <dt className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">
            Time Coverage
          </dt>
          <dd className="text-base text-slate-900 font-medium">
            {metadata.timeCoverage.start}–{metadata.timeCoverage.end}
          </dd>
          {typeof metadata.recordCount === 'number' && metadata.recordCount > 0 && (
            <dd className="text-xs text-slate-600 mt-1">
              {metadata.recordCount.toLocaleString()} records
            </dd>
          )}
        </dl>

        {/* Right: Fields Used */}
        <dl>
          <dt className="text-xs font-semibold text-slate-600 uppercase tracking-wide mb-2">
            Fields Used
          </dt>
          <dd className="text-sm text-slate-900">
            <ul className="list-disc list-inside space-y-1">
              {metadata.fieldsUsed.map((field, index) => (
                <li key={index} className="text-slate-700">
                  {field}
                </li>
              ))}
            </ul>
          </dd>
        </dl>
      </div>

      {/* Footer: Source attribution */}
      <div className="mt-6 pt-4 border-t border-slate-100">
        <p className="text-xs text-slate-500">
          Data sourced from <strong>{metadata.source}</strong>
        </p>
      </div>
    </section>
  );
}

