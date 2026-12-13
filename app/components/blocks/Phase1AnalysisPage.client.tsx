/**
 * @file Phase1AnalysisPage.client.tsx
 * @description World-class interactive Phase 1 analysis page for the IntroSection.
 *
 * Three-row layout:
 *   Row 1: Selected cluster summary (wide) + Labels/CPC toggle panel (narrow)
 *   Row 2: Patent Growth line chart with Brush range selector (full width)
 *   Row 3: Sample patents table (full width)
 *
 * Key interactions:
 *   - Brush on line chart selects a year range (selectedRange)
 *   - Clicking a line / legend pill / ranked bar selects a cluster (selectedClusterId)
 *   - All drilldown panels are driven by (selectedClusterId, selectedRange)
 *   - "Reset range" button restores to last-10-years default
 *
 * @module components/blocks
 *
 * Leakage prevention: structural Phase 1 outputs only. No growth labels or Phase 2 features.
 */
'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Bar, BarChart, Brush, CartesianGrid, Cell, Line, LineChart, ReferenceLine,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts';
import { getCpcDisplayLabel } from '@/constants/cpcLabels';

// ─── Types ────────────────────────────────────────────────────────────────────

interface GrowthPoint {
  year: number;
  count: number;
}

interface ClusterInput {
  clusterId: number;
  clusterName: string;
  totalPatents: number;
  endYear?: number;
  growthSeries?: GrowthPoint[];
}

interface SelectedRange { startYear: number; endYear: number; }

interface CpcCodeEntry {
  code: string;
  title: string | null;
  label: string;
  freq: number;
}

interface DrilldownKpi {
  rangeCount: number;
  rangeTotalAll: number;
  sharePct: number | null;
  yoy: number | null;
  yoyPct: number | null;
  peakYear: number | null;
  allTimeCount: number;
  startYear: number | null;
  endYear: number | null;
}

interface DrilldownPatent {
  patent_id: number | string;
  year: number;
  title: string;
  abstract: string;
  cpc_tokens: unknown;
}

interface RangeDrilldownData {
  clusterId: number;
  clusterName: string;
  kpi: DrilldownKpi;
  topTerms: string[];
  topCpcCodes: CpcCodeEntry[];
  samplePatents: DrilldownPatent[];
}

const PALETTE = [
  '#2997ff', '#30d158', '#ffd60a', '#ff7ab6', '#a78bfa',
  '#ff9f0a', '#64d2ff', '#ff6961', '#5e5ce6', '#34c759',
  '#ff2d55', '#ac8e68', '#32ade6', '#ff6b35', '#9b59b6',
  '#1abc9c', '#e74c3c', '#3498db', '#f39c12', '#2ecc71',
];
const DEFAULT_RANGE_YEARS = 10;

// ─── Helpers ─────────────────────────────────────────────────────────────────

function fmt(n: number): string { return n.toLocaleString(); }
function fmtPct(n: number): string { return `${n >= 0 ? '+' : ''}${n.toFixed(1)}%`; }

function formatCpcTokens(raw: unknown): string {
  if (!raw) return '';
  if (Array.isArray(raw)) return (raw as unknown[]).map(String).join(' ');
  return String(raw);
}

function truncate(s: string, max: number): string {
  return s.length <= max ? s : s.slice(0, max).trimEnd() + '…';
}

// Extract primary 4-char subclass code from patent.cpc_tokens string
function primaryCpcCode(raw: unknown): string | null {
  if (!raw) return null;
  if (Array.isArray(raw) && raw.length > 0) return String(raw[0]).slice(0, 4).toUpperCase();
  const s = String(raw).trim();
  if (!s) return null;
  // If JSON array encoded string
  try {
    const p = JSON.parse(s);
    if (Array.isArray(p) && p.length > 0) return String(p[0]).slice(0, 4).toUpperCase();
  } catch { /* ignore */ }
  // split on whitespace and take first token
  const tok = s.split(/\s+/)[0];
  return tok ? String(tok).slice(0, 4).toUpperCase() : null;
}

// ─── Sub-components ───────────────────────────────────────────────────────────

/** Compact inline KPI statistic — used in the horizontal KPI strip */
function KpiStat({
  label, value, sub, color, last,
}: { label: string; value: string; sub?: string; color?: string; last?: boolean }) {
  return (
    <div
      style={{
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        flex: '0 0 auto',
        minWidth: 0,
        padding: '6px 16px',
        borderRight: last ? 'none' : '1px solid #3a3a3c',
      }}
    >
      <span style={{ fontSize: 10, color: '#a1a1a6', letterSpacing: '0.08em', textTransform: 'uppercase', whiteSpace: 'nowrap' }}>
        {label}
      </span>
      <span
        style={{
          fontSize: 16,
          fontWeight: 700,
          color: color ?? '#f5f5f7',
          letterSpacing: '-0.02em',
          fontVariantNumeric: 'tabular-nums',
          whiteSpace: 'nowrap',
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {value}
      </span>
      {sub && (
        <span style={{ fontSize: 10, color: '#9aa0a6', fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}>{sub}</span>
      )}
    </div>
  );
}

/** Expandable patent row */
function PatentRow({ patent }: { patent: DrilldownPatent }) {
  const [open, setOpen] = useState(false);
  const cpcStr = formatCpcTokens(patent.cpc_tokens);
  // primary subclass display (e.g. "G06F — Electric digital data processing")
  const primaryCode = primaryCpcCode(patent.cpc_tokens);
  const primaryDisplay = primaryCode ? getCpcDisplayLabel(primaryCode) : (cpcStr || '—');
  return (
    <div style={{ borderBottom: '1px solid #2c2c2e', padding: '10px 0' }}>
      <div
        style={{
          display: 'grid',
          gridTemplateColumns: '56px 1fr 72px 28px',
          gap: 12,
          alignItems: 'start',
          cursor: 'pointer',
        }}
        onClick={() => setOpen((p) => !p)}
        role="button"
        aria-expanded={open}
        tabIndex={0}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && setOpen((p) => !p)}
      >
        <span style={{ color: '#a1a1a6', fontSize: 11, paddingTop: 2, fontVariantNumeric: 'tabular-nums' }}>{patent.year}</span>
        <span style={{ color: '#f5f5f7', fontSize: 12, lineHeight: 1.45 }}>{patent.title || '(no title)'}</span>
        <span
          style={{
            color: '#a1a1a6',
            fontSize: 11,
            paddingTop: 2,
            display: '-webkit-box',
            WebkitLineClamp: 2,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            maxWidth: '100%'
          }}
          title={primaryDisplay}
        >
          {primaryDisplay || '—'}
        </span>
        <span style={{ color: '#2997ff', fontSize: 11, paddingTop: 2, userSelect: 'none', textAlign: 'right' }}>
          {open ? '▲' : '▼'}
        </span>
      </div>
      {open && (
        <div style={{ marginTop: 8, padding: '10px 12px', background: '#0b0b0d', borderRadius: 8, display: 'flex', flexDirection: 'column', gap: 8 }}>
          {patent.abstract && (
            <div>
              <div style={{ fontSize: 11, color: '#a1a1a6', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Abstract</div>
              <p style={{ fontSize: 12, color: '#a1a1a6', lineHeight: 1.6, margin: '4px 0 0' }}>{patent.abstract}</p>
            </div>
          )}
          {cpcStr && (
            <div>
              <div style={{ fontSize: 11, color: '#a1a1a6', letterSpacing: '0.08em', textTransform: 'uppercase' }}>CPC codes</div>
              <div style={{ fontSize: 11, color: '#a1a1a6', margin: '4px 0 0', lineHeight: 1.5 }}>
                {(() => {
                  // render tokens with labels
                  const tokens = (() => {
                    try {
                      if (Array.isArray(patent.cpc_tokens)) return patent.cpc_tokens.map(String);
                      const s = String(patent.cpc_tokens || '').trim();
                      if (!s) return [] as string[];
                      if (s.startsWith('[')) {
                        const parsed = JSON.parse(s);
                        if (Array.isArray(parsed)) return parsed.map(String);
                      }
                      return s.split(/\s+/).filter(Boolean);
                    } catch { return [] as string[]; }
                  })();
                  if (!tokens.length) return <span>—</span>;
                  return tokens.map((t, i) => {
                    const code = String(t).slice(0, 4).toUpperCase();
                    const label = getCpcDisplayLabel(code);
                    return <div key={i} style={{ marginBottom: 4 }}>{label}</div>;
                  });
                })()}
              </div>
            </div>
          )}
          <span style={{ fontSize: 11, color: '#9aa0a6', fontVariantNumeric: 'tabular-nums' }}>Patent ID: {patent.patent_id}</span>
        </div>
      )}
    </div>
  );
}

/** Custom tooltip for line chart */
function LineTooltip({
  active, payload, label, yearTotals, data, colorMap, orderedClusterIds, clusterAllTimeMap,
}: {
  active?: boolean;
  payload?: Array<{ dataKey: string; value: number; name: string }>;
  label?: string;
  yearTotals: Record<number, number>;
  data: Array<Record<string, string | number>>;
  colorMap: Map<number, string>;
  // ordered cluster ids reflecting display order (desc)
  orderedClusterIds: number[];
  // map clusterId -> all-time total for tie-breaking in tooltip ordering
  clusterAllTimeMap: Record<number, number>;
}) {
  if (!active || !payload?.length) return null;
  // `orderedClusterIds` is accepted for API stability but not used in this
  // tooltip implementation; reference it to satisfy unused-variable checks.
  void orderedClusterIds;
  const yr = Number(label);
  const yt = yearTotals[yr];
  // Year-based previous-year lookup — robust to non-contiguous year series
  const prevYr = yr - 1;
  const prevRow = data.find((d) => Number(d.year) === prevYr);
  // Deduplicate payload entries by dataKey to avoid duplicate React keys
  const uniquePayload = (() => {
    const seen = new Set<string>();
    const out: Array<{ dataKey: string; value: number; name: string }> = [];
    for (const p of payload) {
      if (!p || !p.dataKey) continue;
      if (seen.has(p.dataKey)) continue;
      seen.add(p.dataKey);
      out.push(p);
    }
    // IMPORTANT: sort tooltip entries by the hovered year's value (desc).
    // Tie-breaker: all-time total (desc) using clusterAllTimeMap.
    out.sort((a, b) => {
      const aVal = Number(a.value ?? 0);
      const bVal = Number(b.value ?? 0);
      if (bVal - aVal !== 0) return bVal - aVal;
      const aid = Number(a.dataKey.startsWith('c') ? a.dataKey.slice(1) : NaN);
      const bid = Number(b.dataKey.startsWith('c') ? b.dataKey.slice(1) : NaN);
      const aAll = Number(clusterAllTimeMap?.[aid] ?? 0);
      const bAll = Number(clusterAllTimeMap?.[bid] ?? 0);
      if (bAll - aAll !== 0) return bAll - aAll;
      // fallback to cluster id desc for deterministic ordering
      return (bid - aid);
    });
    return out;
  })();
  return (
    <div style={{ background: '#1d1d1f', border: '1px solid #3a3a3c', borderRadius: 10, fontSize: 12, padding: '8px 10px', color: '#f5f5f7', minWidth: 190 }}>
      <div style={{ color: '#a1a1a6', marginBottom: 6 }}>{label}</div>
            {yt && (
              <div style={{ fontSize: 11, color: '#9aa0a6', marginBottom: 6, borderBottom: '1px solid #3a3a3c', paddingBottom: 6 }}>
                All clusters · <span style={{ color: '#9aa0a6', fontVariantNumeric: 'tabular-nums' }}>{fmt(yt)}</span> patents
              </div>
            )}
      {uniquePayload.map((p) => {
        const cid = p.dataKey.startsWith('c') ? parseInt(p.dataKey.slice(1), 10) : NaN;
        const color = (!isNaN(cid) && colorMap.get(cid)) || '#a1a1a6';
        const cur = Number(p.value || 0);
        const prev = prevRow ? Number(prevRow[p.dataKey] ?? 0) : 0;
        const delta = cur - prev;
        const pct = prev === 0 ? (cur === 0 ? 0 : 100) : ((cur - prev) / prev) * 100;
        const dc = delta > 0 ? '#30d158' : delta < 0 ? '#ff453a' : '#a1a1a6';
        const share = yt && yt > 0 ? (cur / yt) * 100 : null;
        return (
          <div key={p.dataKey} style={{ display: 'flex', alignItems: 'flex-start', gap: 8, marginBottom: 6 }}>
            <span aria-hidden style={{ width: 10, height: 10, display: 'inline-block', background: color, borderRadius: 2, flex: '0 0 10px', marginTop: 3 }} />
            <div style={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
              <span style={{ color: '#f5f5f7', fontSize: 11 }}>{p.name}</span>
              <div style={{ display: 'flex', gap: 6, alignItems: 'baseline' }}>
                <span style={{ color, fontSize: 12, fontVariantNumeric: 'tabular-nums' }}>{fmt(cur)}</span>
                <span style={{ color: dc, fontSize: 11, fontVariantNumeric: 'tabular-nums' }}>
                  {delta >= 0 ? '▲ +' : '▼ −'}{fmt(Math.abs(delta))} ({Math.abs(pct).toFixed(1)}%)
                </span>
              </div>
              {share !== null && (
                <span style={{ color: '#9aa0a6', fontSize: 11, fontVariantNumeric: 'tabular-nums' }}>{share.toFixed(1)}% share</span>
              )}
            </div>
          </div>
        );
      })}
    </div>
  );
}

// ─── Wrapped Y-axis tick for the ranking horizontal bar chart ─────────────
// Splits long labels into up to 3 lines so nothing is ever clipped.
// Uses absolute dy offsets from y so lines are always centred on the row.
const LINE_H = 13; // px between lines (matches fontSize 11)
function wrapLabel(label: string): string[] {
  // Try to split into ≤3 word-boundary segments of roughly equal length
  const words = label.split(' ');
  if (words.length <= 3) return [label]; // short enough as one line
  // Target: split into 2 lines first, then 3 if either line is still very long
  const half = Math.ceil(words.length / 2);
  const l1 = words.slice(0, half).join(' ');
  const l2 = words.slice(half).join(' ');
  if (l1.length <= 30 && l2.length <= 30) return [l1, l2];
  // 3 lines
  const third = Math.ceil(words.length / 3);
  return [
    words.slice(0, third).join(' '),
    words.slice(third, third * 2).join(' '),
    words.slice(third * 2).join(' '),
  ].filter(Boolean);
}
function YAxisTickWrap(props: {
  x?: number; y?: number; payload?: { value: string };
}) {
  const { x = 0, y = 0, payload } = props;
  const label = payload?.value ?? '';
  const lines = wrapLabel(label);
  if (lines.length === 1) {
    return (
      <text x={x} y={y} fill="#D1D5DB" fontSize={11} textAnchor="end" dominantBaseline="middle">
        {label}
      </text>
    );
  }
  // Centre the line block on y
  const totalH = (lines.length - 1) * LINE_H;
  const startDy = -(totalH / 2);
  return (
    <text x={x} y={y} fill="#D1D5DB" fontSize={11} textAnchor="end" dominantBaseline="middle">
      {lines.map((line, i) => (
        <tspan key={i} x={x} dy={i === 0 ? startDy : LINE_H}>{line}</tspan>
      ))}
    </text>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

interface Props {
  clusters: ClusterInput[];
  showLegend?: boolean;
  taxonomyTrack?: string;
  analyticalRunId?: string;
}

export default function Phase1AnalysisPage({
  clusters,
  showLegend = true,
  taxonomyTrack,
  analyticalRunId,
}: Props) {
  // ── Stable per-cluster series maps (year → count) ─────────────────────────
  const clusterSeriesMaps = useMemo(() => {
    const maps = new Map<number, Map<number, number>>();
    for (const c of clusters) {
      const m = new Map<number, number>();
      for (const p of (c.growthSeries ?? [])) m.set(p.year, p.count);
      maps.set(c.clusterId, m);
    }
    return maps;
  }, [clusters]);

  // ── All years across entire dataset (for brush x-axis) ───────────────────
  const allYears = useMemo(() => {
    const ys = new Set<number>();
    for (const c of clusters) for (const p of (c.growthSeries ?? [])) ys.add(p.year);
    return Array.from(ys).sort((a, b) => a - b);
  }, [clusters]);

  // ── All-time top 10 for the ranking bar chart ─────────────────────────────
  // (removed unused top10) all-time ranking is now driven by `rankingList` and `rankingBasis`

  // ── Stable color map: all-time rank order → PALETTE index ────────────────
  // Same clusterId always gets the same color regardless of topN or range.
  const clusterColorMap = useMemo(() => {
    const sorted = [...clusters].sort((a, b) => b.totalPatents - a.totalPatents);
    const m = new Map<number, string>();
    sorted.forEach((c, i) => m.set(c.clusterId, PALETTE[i % PALETTE.length]));
    return m;
  }, [clusters]);

  // ── State ─────────────────────────────────────────────────────────────────
  const [topN, setTopN] = useState<number>(5);
  const [rankingBasis, setRankingBasis] = useState<'range' | 'alltime'>('range');
  // Allow brush sliding with a fixed-width window
  const [brushIndices, setBrushIndices] = useState<{ startIndex: number; endIndex: number } | null>(null);
  // Pending range updated during brush drag; committed to selectedRange on mouse-up
  const [pendingRange, setPendingRange] = useState<SelectedRange | null>(null);
  const [selectedClusterId, setSelectedClusterId] = useState<number | null>(null);
  const [selectedRange, setSelectedRange] = useState<SelectedRange | null>(null);
  const [yearTotals, setYearTotals] = useState<Record<number, number>>({});
  const [drilldown, setDrilldown] = useState<RangeDrilldownData | null>(null);
  const [drilldownLoading, setDrilldownLoading] = useState(false);
  const [taxonomyMismatch, setTaxonomyMismatch] = useState<string | null>(null);
  // Fallback sample when primary range returns no patents
  const [fallbackPatents, setFallbackPatents] = useState<DrilldownPatent[]>([]);
  const [isFallbackSample, setIsFallbackSample] = useState(false);
  // Modal state for sample patents
  const [showSamplesModal, setShowSamplesModal] = useState(false);
  // Samples modal state: pool, pagination, year filter
  const [samplesPool, setSamplesPool] = useState<DrilldownPatent[]>([]);
  const [modalYearFilter, setModalYearFilter] = useState<number | ''>('');
  const [modalLoading, setModalLoading] = useState(false);
  const [modalPage, setModalPage] = useState(1);
  const SAMPLES_PER_PAGE = 10;
  useEffect(() => {
    if (!showSamplesModal) return undefined;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setShowSamplesModal(false); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [showSamplesModal]);

  // Auto-load random samples when modal opens (default behavior)
  // (moved below where effectiveClusterId is defined to avoid TDZ)

  // Helper: build year options for current selectedRange / coverage
  // (defined after defaultRange below to avoid TDZ)

  
  async function loadSamplePool(yearFilter: number | '') {
    if (effectiveClusterId === null || taxonomyMismatch) return;
    setModalLoading(true);
    setSamplesPool([]);
    const range = selectedRange ?? defaultRange;
    const start = range?.startYear ?? undefined;
    const end = range?.endYear ?? undefined;
    const selectedCluster = clusters.find((c) => c.clusterId === effectiveClusterId);

    try {
      const params = new URLSearchParams();
      if (yearFilter !== '') {
        params.set('startYear', String(yearFilter));
        params.set('endYear', String(yearFilter));
      } else {
        if (typeof start === 'number') params.set('startYear', String(start));
        if (typeof end === 'number') params.set('endYear', String(end));
      }
      params.set('expectedTrack', taxonomyTrack ?? 'unknown');
      if (analyticalRunId) params.set('expectedRunId', analyticalRunId);
      if (selectedCluster?.clusterName) {
        params.set('expectedName', selectedCluster.clusterName);
      }
      const url = `/api/phase1/cluster/${effectiveClusterId}/range-drilldown?${params.toString()}`;
      const res = await fetch(url);
      const json = await res.json();
      if (!res.ok || !json?.success) {
        if (json?.error?.code === 'TAXONOMY_MISMATCH') {
          setTaxonomyMismatch(json.error.message);
        }
        setSamplesPool([]);
        return;
      }
      const items: DrilldownPatent[] = json.data?.samplePatents ?? [];
      setSamplesPool(items);
    } catch {
      // non-fatal
    } finally {
      setModalLoading(false);
    }
  }
  // Right panel toggle: Labels (cluster ranking) vs CPC (subclass distribution)
  const [rightPanelTab, setRightPanelTab] = useState<'labels' | 'cpc'>('labels');

  // ── Range-dependent memos (require committed selectedRange + topN state) ───
  // Note: clusterRangeTotals removed — ranking is presented using all-time totals and clarified in the UI.

  // ── Compute default range (last DEFAULT_RANGE_YEARS years) ────────────────
  const defaultRange = useMemo((): SelectedRange | null => {
    if (allYears.length === 0) return null;
    const endY = allYears[allYears.length - 1];
    const startY = allYears.length >= DEFAULT_RANGE_YEARS
      ? allYears[allYears.length - DEFAULT_RANGE_YEARS]
      : allYears[0];
    return { startYear: startY, endYear: endY };
  }, [allYears]);

  const defaultBrushIndices = useMemo(() => {
    if (!defaultRange || allYears.length === 0) return null;
    const si = allYears.indexOf(defaultRange.startYear);
    const ei = allYears.indexOf(defaultRange.endYear);
    return { startIndex: si >= 0 ? si : 0, endIndex: ei >= 0 ? ei : allYears.length - 1 };
  }, [defaultRange, allYears]);

  // activeTopN: true Top N for the active rankingBasis ('range' computes true Top N within
  // the selected window across all 200 clusters; 'alltime' uses all-time Top N).
  // Used consistently for growth lines, legend pills, and the ranking bar chart (DEF-O04B-03/04).
  const sortedTopN = useMemo(() => {
    const activeRange = pendingRange ?? selectedRange ?? defaultRange;
    const start = activeRange?.startYear ?? allYears[0];
    const end = activeRange?.endYear ?? allYears[allYears.length - 1];

    const mapped = clusters.map((c) => {
      let windowTotal = 0;
      if (c.growthSeries && c.growthSeries.length && start !== undefined && end !== undefined) {
        const series = clusterSeriesMaps.get(c.clusterId);
        if (series) {
          for (let y = start; y <= end; y += 1) {
            windowTotal += series.get(y) ?? 0;
          }
        }
      }
      if (activeRange == null && windowTotal === 0) windowTotal = c.totalPatents ?? 0;
      return {
        ...c,
        windowTotal,
        allTimeTotal: c.totalPatents ?? 0,
      };
    });

    if (rankingBasis === 'alltime') {
      mapped.sort((a, b) => (b.allTimeTotal - a.allTimeTotal) || (b.clusterId - a.clusterId));
    } else {
      mapped.sort(
        (a, b) =>
          (b.windowTotal - a.windowTotal) ||
          (b.allTimeTotal - a.allTimeTotal) ||
          (b.clusterId - a.clusterId)
      );
    }
    return mapped.slice(0, topN);
  }, [clusters, topN, rankingBasis, pendingRange, selectedRange, defaultRange, allYears, clusterSeriesMaps]);

  const fixedTopN = sortedTopN;
  // ── Default selected cluster (computed early so helpers can reference it)
  const defaultClusterId = sortedTopN[0]?.clusterId ?? null;

  const effectiveClusterId = selectedClusterId ?? defaultClusterId;
  // Auto-load random samples when modal opens or selection/range changes while open
  useEffect(() => {
    if (!showSamplesModal) return;
    setModalYearFilter('');
    setModalPage(1);
    void loadSamplePool('');
  }, [showSamplesModal, selectedClusterId, defaultClusterId, selectedRange]);
  // Wrapper for selection updates — debug instrumentation.
  // Use this everywhere instead of calling setSelectedClusterId directly so we can trace resets.
  const setSelectedCluster = useCallback((reason: string, clusterId: number | null) => {
    const prev = selectedClusterId;
    if (typeof window !== 'undefined' && process.env.NODE_ENV === 'development' && window.location.search.includes('debug_nav=1')) {
      console.log(`[setSelectedCluster] ${reason} -> ${String(clusterId)} (prev: ${String(prev)})`);
      if (clusterId !== null && clusterId === defaultClusterId && prev !== clusterId) {
        console.trace('selected reset to defaultClusterId');
      }
    }
    if (prev === clusterId) return;
    setSelectedClusterId(clusterId);
  }, [selectedClusterId, defaultClusterId]);

  // Keep user selection stable across recomputes of top clusters or range changes.
  // Only update selectedClusterId when it's null or when the previously selected id is no longer present.
  useEffect(() => {
    const topIds = fixedTopN.map((c) => c.clusterId);
    if (selectedClusterId == null) {
      if (topIds.length > 0) setSelectedCluster('DEFAULT_INIT', topIds[0]);
      return;
    }
    if (!topIds.includes(selectedClusterId)) {
      // selectedClusterId is not in the new top list — fall back to first top cluster or null
      setSelectedCluster('TOPN_CHANGE', topIds[0] ?? null);
    }
  }, [fixedTopN, selectedClusterId, setSelectedCluster]);

  // Chart data: one row per year in the full dataset, one column per selected cluster
  const chartData = useMemo(() => {
    return allYears.map((y) => {
      const row: Record<string, string | number> = { year: String(y) };
      for (const c of sortedTopN) {
        row[`c${c.clusterId}`] = clusterSeriesMaps.get(c.clusterId)?.get(y) ?? 0;
      }
      return row;
    });
  }, [allYears, sortedTopN, clusterSeriesMaps]);

  // Helper: build year options for current selectedRange / coverage
  const modalYearOptions = useMemo(() => {
    // Determine the actual years that exist for the effective cluster, constrained by the selected range
    const range = selectedRange ?? defaultRange;
    if (!range || effectiveClusterId === null) return [] as number[];
    const seriesMap = clusterSeriesMaps.get(effectiveClusterId);
    if (!seriesMap) return [] as number[];
    const out: number[] = [];
    for (let y = range.endYear; y >= range.startYear; y -= 1) {
      if ((seriesMap.get(y) ?? 0) > 0) out.push(y);
    }
    return out;
  }, [selectedRange, defaultRange, effectiveClusterId, clusterSeriesMaps]);

  // Initialise selection on mount / data load
  useEffect(() => {
    if (defaultRange && selectedRange === null) {
      setSelectedRange(defaultRange);
    }
    // initialise brush indices to default (fixed window)
    if (defaultBrushIndices && brushIndices === null) {
      setBrushIndices(defaultBrushIndices);
    }
  }, [defaultRange, defaultBrushIndices]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Year totals fetch ──────────────────────────────────────────────────────
  useEffect(() => {
    fetch('/api/phase1/year-totals')
      .then((r) => r.json())
      .then((json) => {
        if (json?.success && Array.isArray(json.data)) {
          const map: Record<number, number> = {};
          for (const { year, total_all } of json.data) map[Number(year)] = Number(total_all);
          setYearTotals(map);
        }
      })
      .catch(() => {/* non-critical */});
  }, []);

  // ── Drilldown fetch ────────────────────────────────────────────────────────
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    if (effectiveClusterId === null) return;

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    setDrilldown(null);
    setSamplesPool([]);
    setTaxonomyMismatch(null);
    setDrilldownLoading(true);
    // Reset fallback whenever a fresh primary fetch starts
    setFallbackPatents([]);
    setIsFallbackSample(false);

    const range = selectedRange ?? defaultRange;
    const params = new URLSearchParams();
    if (range) {
      params.set('startYear', String(range.startYear));
      params.set('endYear', String(range.endYear));
    }
    params.set('expectedTrack', taxonomyTrack ?? 'unknown');
    if (analyticalRunId) params.set('expectedRunId', analyticalRunId);
    const selectedCluster = clusters.find((c) => c.clusterId === effectiveClusterId);
    if (selectedCluster?.clusterName) {
      params.set('expectedName', selectedCluster.clusterName);
    }
    const url = `/api/phase1/cluster/${effectiveClusterId}/range-drilldown?${params.toString()}`;

    fetch(url, { signal: controller.signal })
      .then((r) => r.json())
      .then((json) => {
        if (controller.signal.aborted) return;
        if (!json?.success) {
          setDrilldown(null);
          if (json?.error?.code === 'TAXONOMY_MISMATCH' || json?.error?.code === 'PROVENANCE_UNAVAILABLE') {
            setTaxonomyMismatch(json.error.message);
          }
          return;
        }
        if (json.data) {
          setTaxonomyMismatch(null);
          setDrilldown(json.data as RangeDrilldownData);
        }
      })
      .catch((e) => { if (e.name !== 'AbortError') { /* leave previous */ } })
      .finally(() => {
        if (!controller.signal.aborted) setDrilldownLoading(false);
      });

    return () => controller.abort();
  }, [effectiveClusterId, selectedRange, taxonomyTrack, analyticalRunId]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Fallback patent fetch (when primary range returns no samples) ──────────
  useEffect(() => {
    if (drilldownLoading || effectiveClusterId === null || taxonomyMismatch) return;
    if ((drilldown?.samplePatents?.length ?? 0) > 0) {
      setFallbackPatents([]);
      setIsFallbackSample(false);
      return;
    }
    // Primary returned 0 — fetch without range filter, propagating full taxonomy context
    const params = new URLSearchParams();
    params.set('expectedTrack', taxonomyTrack ?? 'unknown');
    if (analyticalRunId) params.set('expectedRunId', analyticalRunId);
    const selectedCluster = clusters.find((c) => c.clusterId === effectiveClusterId);
    if (selectedCluster?.clusterName) {
      params.set('expectedName', selectedCluster.clusterName);
    }
    fetch(`/api/phase1/cluster/${effectiveClusterId}/range-drilldown?${params.toString()}`)
      .then((r) => r.json())
      .then((json) => {
        if (!json?.success) {
          if (json?.error?.code === 'TAXONOMY_MISMATCH') {
            setTaxonomyMismatch(json.error.message);
          }
          return;
        }
        if (json.data?.samplePatents?.length) {
          setFallbackPatents(json.data.samplePatents as DrilldownPatent[]);
          setIsFallbackSample(true);
        }
      })
      .catch(() => {/* non-critical */});
  }, [drilldown, drilldownLoading, effectiveClusterId, taxonomyMismatch, taxonomyTrack, analyticalRunId]); // eslint-disable-line react-hooks/exhaustive-deps

  // Brush interaction: allow sliding the fixed-width window but prevent resizing

  // Ref holds the latest in-flight brush indices (avoids extra renders during drag)
  const pendingBrushRef = useRef<{ startIndex: number; endIndex: number } | null>(null);

  // fixed window size (in indices)
  const fixedWindowSize = useMemo(() => {
    if (defaultBrushIndices) return defaultBrushIndices.endIndex - defaultBrushIndices.startIndex + 1;
    return DEFAULT_RANGE_YEARS;
  }, [defaultBrushIndices]);

  const handleBrushChange = useCallback(
    (range: { startIndex?: number; endIndex?: number }) => {
      if (!allYears || allYears.length === 0) return;
      const rawStart = typeof range.startIndex === 'number'
        ? range.startIndex
        : (typeof range.endIndex === 'number' ? range.endIndex - (fixedWindowSize - 1) : brushIndices?.startIndex ?? 0);
      // clamp start so window fits
      const maxStart = Math.max(0, allYears.length - fixedWindowSize);
      const si = Math.min(Math.max(0, rawStart), maxStart);
      const ei = si + fixedWindowSize - 1;
      setBrushIndices({ startIndex: si, endIndex: ei });
      const startYear = allYears[si];
      const endYear = allYears[ei];
      if (startYear !== undefined && endYear !== undefined) {
        setPendingRange({ startYear, endYear });
        pendingBrushRef.current = { startIndex: si, endIndex: ei };
      }
    },
    [allYears, fixedWindowSize, brushIndices]
  );

  // Fired on mouse-up / touch-end (including outside chart) — commits pending range
  const handleBrushCommit = useCallback(() => {
    const pending = pendingBrushRef.current;
    if (!pending) return;
    const startYear = allYears[pending.startIndex];
    const endYear = allYears[pending.endIndex];
    if (startYear !== undefined && endYear !== undefined) {
      setSelectedRange({ startYear, endYear });
    }
    setPendingRange(null);
    pendingBrushRef.current = null;
  }, [allYears]);

  // Commit brush drag even if mouse/touch is released outside the chart container (DEF-O04B-01)
  useEffect(() => {
    if (!pendingRange) return undefined;
    const onRelease = () => handleBrushCommit();
    window.addEventListener('mouseup', onRelease);
    window.addEventListener('touchend', onRelease);
    return () => {
      window.removeEventListener('mouseup', onRelease);
      window.removeEventListener('touchend', onRelease);
    };
  }, [pendingRange, handleBrushCommit]);

  const handleResetRange = useCallback(() => {
    if (defaultRange) setSelectedRange(defaultRange);
    if (defaultBrushIndices) setBrushIndices(defaultBrushIndices);
    setPendingRange(null);
    pendingBrushRef.current = null;
  }, [defaultRange, defaultBrushIndices]);

  const isCustomRange = Boolean(
    defaultRange &&
    selectedRange &&
    (selectedRange.startYear !== defaultRange.startYear || selectedRange.endYear !== defaultRange.endYear)
  );

  // ── Selected cluster display name ──────────────────────────────────────────
  const selectedCluster = (fixedTopN.find((c) => c.clusterId === effectiveClusterId) ??
    clusters.find((c) => c.clusterId === effectiveClusterId)) ?? null;

  // ── Range label — shows pending range while dragging, committed range otherwise
  const rangeLabel = (pendingRange ?? selectedRange)
    ? `${(pendingRange ?? selectedRange)!.startYear}–${(pendingRange ?? selectedRange)!.endYear}`
    : 'All years';

  // Full dataset coverage label (used in titles/subtitles to clarify ranking basis)
  const coverageLabel = allYears.length ? `${allYears[0]}–${allYears[allYears.length - 1]}` : 'All years';

  // ── CPC chart data ─────────────────────────────────────────────────────────
  const cpcChartData = useMemo(() => {
    if (!drilldown?.topCpcCodes?.length) return [];
    // map into augmented entries first
    const mapped = [...drilldown.topCpcCodes].map((c) => {
      const rangeCount = Number((c as any).freq ?? 0);
      const allTime = Number((c as any).total ?? (c as any).allTime ?? rangeCount);
      const rest = Math.max(0, allTime - rangeCount);
      return ({
        name: c.code,
        fullLabel: c.label,
        allTime,
        rangeCount,
        restCount: rest,
      });
    });

    // Debug validation (gated behind ?debug_cpc=1 in development)
    if (process.env.NODE_ENV === 'development' && typeof window !== 'undefined' && window.location.search.includes('debug_cpc=1')) {
      try {
        for (const entry of mapped) {
          const ok = entry.rangeCount <= entry.allTime;
          console.log(`${entry.name} | ${entry.rangeCount} | ${entry.allTime} | ${ok}`);
          if (!ok) {
            console.warn(`Data inconsistency: range count exceeds total count for CPC subclass ${entry.name} (range=${entry.rangeCount} total=${entry.allTime})`);
          }
        }
      } catch { /* ignore */ }
    }

    // Sort according to rankingBasis: range -> sort by rangeCount, alltime -> sort by allTime
    const sorted = mapped.sort((a, b) => {
      if (rankingBasis === 'range') return (b.rangeCount ?? 0) - (a.rangeCount ?? 0);
      return (b.allTime ?? 0) - (a.allTime ?? 0);
    });

    return sorted;
  }, [drilldown, rankingBasis, selectedRange]);

  // ── Ranked bar chart data (matches sortedTopN / active rankingBasis) ──────
  const rankedBarData = useMemo(() => {
    return sortedTopN.map((c) => {
      const all = c.allTimeTotal ?? c.totalPatents ?? 0;
      const rangeCnt = c.windowTotal ?? 0;
      return {
        clusterId: c.clusterId,
        fullName: c.clusterName,
        name: c.clusterName.length > 40 ? c.clusterName.slice(0, 40).trimEnd() + '…' : c.clusterName,
        allTime: all,
        rangeCount: rangeCnt,
        restCount: Math.max(0, all - rangeCnt),
      };
    });
  }, [sortedTopN]);

  // Deterministic, data-driven ranking summary (O05.4 — replaces orphaned Taxonomy A copy)
  const rankingSummaryText = useMemo(() => {
    if (!rankedBarData.length) return null;
    const leader = rankedBarData[0];
    const runnerUp = rankedBarData[1];
    const activeRange = pendingRange ?? selectedRange ?? defaultRange;
    const includes2025 = (activeRange?.endYear ?? 0) >= 2025 || rankingBasis === 'alltime';
    const scopeLabel = rankingBasis === 'alltime' ? `across ${coverageLabel}` : `in ${rangeLabel}`;
    const leaderCount = rankingBasis === 'alltime' ? leader.allTime : leader.rangeCount;
    const baseText = runnerUp
      ? `${leader.fullName} leads ${scopeLabel} with ${fmt(leaderCount)} patents, followed by ${runnerUp.fullName} (${fmt(rankingBasis === 'alltime' ? runnerUp.allTime : runnerUp.rangeCount)} patents).`
      : `${leader.fullName} leads ${scopeLabel} with ${fmt(leaderCount)} patents.`;
    const caveat = includes2025
      ? ' Note: 2025 patent counts reflect a potentially incomplete corpus year.'
      : '';
    return `${baseText}${caveat}`;
  }, [rankedBarData, pendingRange, selectedRange, defaultRange, rankingBasis, coverageLabel, rangeLabel]);

  // ── KPI row values ─────────────────────────────────────────────────────────
  const kpi = drilldown?.kpi ?? null;
  // Compute trajectory comparison: first 3 years (early) vs remaining years (later)
  const windowComparison = useMemo(() => {
    if (!selectedRange || effectiveClusterId === null) return null;
    const { startYear, endYear } = selectedRange;
    const span = endYear - startYear + 1;
    if (span <= 0) return null;

    const rangeYears = (s: number, e: number) => {
      const out: number[] = [];
      for (let y = s; y <= e; y += 1) out.push(y);
      return out;
    };

    // Early: first 3 years (or up to endYear)
    const earlyEnd = Math.min(startYear + 2, endYear);
    const earlyYears = rangeYears(startYear, earlyEnd);
    // Later: remaining years after the early window
    const laterStart = earlyEnd + 1;
    const lateYears = laterStart <= endYear ? rangeYears(laterStart, endYear) : [];

    const seriesMap = clusterSeriesMaps.get(effectiveClusterId);
    if (!seriesMap) return null;

    const avgFor = (years: number[]) => {
      if (!years?.length) return 0;
      let s = 0;
      for (const y of years) s += seriesMap.get(y) ?? 0;
      return s / years.length;
    };

    const earlyAvg = avgFor(earlyYears);
    const lateAvg = avgFor(lateYears);

    // Trajectory change defined as (laterAvg - earlyAvg) / earlyAvg
    let pct: number | null = null;
    if (earlyAvg === 0) {
      // undefined percent change when dividing by zero — fall back to null (display as '—')
      pct = lateAvg === 0 ? 0 : null;
    } else {
      pct = (lateAvg - earlyAvg) / earlyAvg;
    }

    const val = pct === null || !Number.isFinite(pct) ? '—' : fmtPct(pct * 100);
    const color = pct === null ? '#a1a1a6' : pct > 0 ? '#30d158' : pct < 0 ? '#ff453a' : '#a1a1a6';

    const earlyLabel = earlyYears.length > 1 ? `${earlyYears[0]}–${earlyYears[earlyYears.length - 1]}` : `${earlyYears[0]}`;
    const lateLabel = lateYears.length > 1 ? `${lateYears[0]}–${lateYears[lateYears.length - 1]}` : (lateYears.length === 1 ? `${lateYears[0]}` : '—');
    const yearsLabel = `Early (${earlyLabel}) vs Later (${lateLabel})`;

    return {
      earlyYears,
      lateYears,
      earlyAvg,
      lateAvg,
      pct,
      displayVal: val,
      color,
      yearsLabel,
    };
  }, [selectedRange, effectiveClusterId, clusterSeriesMaps]);

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 12, flex: 1, minHeight: 0 }}>

      {/* ── SECTION 1: SUMMARY — full width single card ───── */}
      <div
        style={{
          background: '#1d1d1f',
          border: '1px solid #3a3a3c',
          borderRadius: 16,
          padding: '12px 14px',
          display: 'flex',
          flexDirection: 'column',
          gap: 6,
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12, flexWrap: 'wrap' }}>
          <div>
            <div style={{ fontSize: 11, color: '#a1a1a6', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 3 }}>
              Selected cluster
            </div>
            <div style={{ fontSize: 20, fontWeight: 700, color: '#f5f5f7', letterSpacing: '-0.01em', lineHeight: 1.2 }}>
              {drilldown?.clusterName ?? selectedCluster?.clusterName ?? `Cluster ${effectiveClusterId}`}
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }}>
              <span style={{ background: 'rgba(41,151,255,0.12)', border: '1px solid rgba(41,151,255,0.3)', borderRadius: 980, padding: '4px 12px', fontSize: 11, color: '#2997ff', whiteSpace: 'nowrap' }}>
                {rangeLabel}
              </span>
              <button
                type="button"
                disabled={Boolean(taxonomyMismatch)}
                onClick={() => { if (!taxonomyMismatch) setShowSamplesModal(true); }}
                title={taxonomyMismatch ? 'Disabled due to taxonomy mismatch' : 'View sample patents'}
                style={{
                  marginLeft: 6,
                  background: 'transparent',
                  border: '1px solid #3a3a3c',
                  color: taxonomyMismatch ? '#636366' : '#a1a1a6',
                  padding: '6px 10px',
                  borderRadius: 8,
                  cursor: taxonomyMismatch ? 'not-allowed' : 'pointer',
                  fontSize: 12,
                  opacity: taxonomyMismatch ? 0.5 : 1,
                }}
              >
                View Sample Patents
              </button>
          </div>
        </div>

        {/* KPI grid — seven metrics laid out in a 7-column grid for even spacing */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(7, minmax(0,1fr))', background: '#0e0e10', border: '1px solid #3a3a3c', borderRadius: 12, overflowX: 'auto', gap: 8, padding: '6px' }}>
          <KpiStat label="Range patents" value={kpi ? fmt(kpi.rangeCount) : '—'} sub={kpi ? `of ${fmt(kpi.allTimeCount)} total patents` : undefined} />
          <KpiStat label="Share" value={kpi && kpi.sharePct !== null ? `${kpi.sharePct.toFixed(1)}%` : '—'} sub="of all clusters" color="#2997ff" />
          <KpiStat label="Peak year" value={kpi && kpi.peakYear !== null ? String(kpi.peakYear) : '—'} sub="within range" />
          <KpiStat label="All-time patents" value={kpi ? fmt(kpi.allTimeCount) : '—'} sub="total patents" />
          <KpiStat
            label="Early period avg"
            value={windowComparison ? `${fmt(Math.round(windowComparison.earlyAvg))} /yr` : '—'}
            sub={windowComparison ? (windowComparison.earlyYears.length > 1 ? `${windowComparison.earlyYears[0]}–${windowComparison.earlyYears[windowComparison.earlyYears.length - 1]}` : String(windowComparison.earlyYears[0])) : undefined}
          />
          <KpiStat
            label="Later period avg"
            value={windowComparison && windowComparison.lateYears.length ? `${fmt(Math.round(windowComparison.lateAvg))} /yr` : '—'}
            sub={windowComparison ? (windowComparison.lateYears.length > 1 ? `${windowComparison.lateYears[0]}–${windowComparison.lateYears[windowComparison.lateYears.length - 1]}` : (windowComparison.lateYears.length === 1 ? String(windowComparison.lateYears[0]) : undefined)) : undefined}
            color={windowComparison && windowComparison.lateYears.length ? undefined : '#a1a1a6'}
          />
          <KpiStat
            label="Change"
            value={windowComparison && windowComparison.pct !== null && Number.isFinite(windowComparison.pct) ? fmtPct(windowComparison.pct * 100) : '—'}
            sub={windowComparison ? 'selected window' : undefined}
            color={windowComparison?.color}
            last
          />
        </div>

        {/* Top TF-IDF terms */}
        {drilldown?.topTerms && drilldown.topTerms.length > 0 && (
          <div>
            <div style={{ fontSize: 11, color: '#a1a1a6', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 8 }}>
              Top TF-IDF terms
            </div>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {drilldown.topTerms.slice(0, 15).map((term) => (
                <span key={term} style={{ display: 'inline-block', background: '#2c2c2e', border: '1px solid #3a3a3c', borderRadius: 980, padding: '3px 10px', fontSize: 11, color: '#f5f5f7', whiteSpace: 'nowrap' }}>
                  {term}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* ── INSIGHT BLOCK (O05.4 deterministic summary) ── */}
      {rankingSummaryText && (
        <div style={{ padding: '4px 2px 0', maxWidth: 860 }}>
          <span style={{ fontSize: 12, fontWeight: 600, color: '#e5e5e7', letterSpacing: '0.02em' }}>Ranking pattern</span>
          <p style={{ margin: '4px 0 0', fontSize: 13, color: '#c7cfdb', lineHeight: 1.75 }}>
            {rankingSummaryText}
          </p>
        </div>
      )}

      {/* ── SECTION 2: ANALYSIS — two-column row (left: growth chart, right: ranking/CPC) ───── */}
      <div style={{ display: 'grid', gridTemplateColumns: '1.98fr 1.32fr', gap: 16, marginTop: 0, flex: 1, gridTemplateRows: '1fr', minHeight: 0 }}>
        {/* LEFT: Patent Growth Chart (moved here) */}
        <div
          style={{
            background: '#1d1d1f',
            border: '1px solid #3a3a3c',
            borderRadius: 16,
            padding: '24px 20px 16px',
            display: 'flex',
            flexDirection: 'column',
            gap: 14,
            position: 'relative',
            minHeight: 0,
          }}
          className="phase1-growth-chart"
        >
          {/* Header */}
          <div>
            <div style={{ fontSize: 11, color: '#a1a1a6', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 4 }}>
              Patent Growth by Cluster
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
              <div style={{ fontSize: 16, fontWeight: 600, color: '#f5f5f7', letterSpacing: '-0.01em' }}>
                {rankingBasis === 'range'
                  ? `Top ${topN} technology clusters (${rangeLabel})`
                  : `Top ${topN} technology clusters by all-time patents (${coverageLabel})`}
              </div>
              <div style={{ fontSize: 12, color: '#a1a1a6' }}>
                Displayed over selected window: <span style={{ color: '#2997ff' }}>{rangeLabel}</span>
                {((pendingRange ?? selectedRange ?? defaultRange)?.endYear ?? 0) >= 2025 && (
                  <span style={{ color: '#9aa0a6' }}> · 2025 partial year</span>
                )}
              </div>
            </div>
          </div>

          {/* Controls overlay */}
          <div style={{ position: 'absolute', top: 24, right: 20, zIndex: 20, pointerEvents: 'none' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8, pointerEvents: 'auto' }}>
              {isCustomRange && (
                <button
                  type="button"
                  onClick={handleResetRange}
                  style={{
                    background: 'transparent',
                    border: '1px solid #3a3a3c',
                    borderRadius: 980,
                    padding: '3px 10px',
                    fontSize: 11,
                    color: '#a1a1a6',
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                  }}
                >
                  Reset range
                </button>
              )}
              <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
                <span style={{ fontSize: 11, color: '#a1a1a6', whiteSpace: 'nowrap' }}>Top</span>
                {([5, 10] as const).map((n) => (
                  <button
                    key={n}
                    onClick={() => setTopN(n)}
                    style={{
                      background: topN === n ? 'rgba(41,151,255,0.15)' : 'transparent',
                      border: `1px solid ${topN === n ? '#2997ff' : '#3a3a3c'}`,
                      borderRadius: 980,
                      padding: '3px 10px',
                      fontSize: 11,
                      color: topN === n ? '#2997ff' : '#a1a1a6',
                      cursor: 'pointer',
                      transition: 'all 0.15s',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Chart container — stretches to fill available card height */}
          <div style={{ flex: 1, minHeight: 0, overflow: 'visible' }} onMouseUp={handleBrushCommit} onTouchEnd={handleBrushCommit}>
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#262626" strokeDasharray="3 3" />
                <XAxis dataKey="year" tick={{ fill: '#D1D5DB', fontSize: 12 }} />
                <YAxis tick={{ fill: '#D1D5DB', fontSize: 12 }} width={48} />
                <Tooltip content={(props) => (
                  <LineTooltip
                    active={props.active}
                    payload={props.payload as Array<{ dataKey: string; value: number; name: string }>}
                    label={props.label as string}
                    yearTotals={yearTotals}
                    data={chartData}
                    colorMap={clusterColorMap}
                    orderedClusterIds={sortedTopN.map((c) => c.clusterId)}
                    clusterAllTimeMap={Object.fromEntries(sortedTopN.map((c) => [c.clusterId, Number((c as any).allTimeTotal ?? c.totalPatents ?? 0)]))}
                  />
                )} cursor={{ stroke: 'rgba(255,255,255,0.08)', strokeWidth: 2 }} />

                {sortedTopN.map((c) => {
                  const color = clusterColorMap.get(c.clusterId) ?? PALETTE[0];
                  return (
                    <Line
                      key={`v-${c.clusterId}`}
                      type="monotone"
                      dataKey={`c${c.clusterId}`}
                      stroke={color}
                      strokeWidth={c.clusterId === effectiveClusterId ? 3 : 1.5}
                      strokeOpacity={c.clusterId === effectiveClusterId || effectiveClusterId === null ? 1 : 0.35}
                      dot={false}
                      name={c.clusterName}
                      activeDot={{ r: 4, strokeWidth: 0 }}
                      style={{ cursor: 'pointer' }}
                    />
                  );
                })}

                {sortedTopN.map((c) => {
                  const hitKey = `c${c.clusterId}`;
                  const hitHandler = (evt: any) => {
                    try {
                      evt?.stopPropagation?.();
                      if (evt?.nativeEvent?.stopImmediatePropagation) evt.nativeEvent.stopImmediatePropagation();
                    } catch (e) { }
                    setSelectedCluster('LINE_CLICK', c.clusterId);
                  };
                  return (
                    <Line key={`h-${c.clusterId}`} type="monotone" dataKey={hitKey} stroke="transparent" strokeWidth={12} dot={false} activeDot={false} isAnimationActive={false} onClick={hitHandler} onMouseDown={(e: any) => { e?.stopPropagation?.(); setSelectedCluster('LINE_CLICK', c.clusterId); }} style={{ cursor: 'pointer' }} />
                  );
                })}

                {selectedRange && (
                  <>
                    <ReferenceLine x={String(selectedRange.startYear)} stroke="rgba(41,151,255,0.25)" strokeDasharray="4 2" strokeWidth={1.5} />
                    <ReferenceLine x={String(selectedRange.endYear)} stroke="rgba(41,151,255,0.25)" strokeDasharray="4 2" strokeWidth={1.5} />
                  </>
                )}
                {/* Fixed overview Brush (visible but non-interactive) */}
                <Brush
                  dataKey="year"
                  height={14}
                  stroke="rgba(41,151,255,0.22)"
                  fill="rgba(41,151,255,0.06)"
                  travellerWidth={4}
                  startIndex={brushIndices?.startIndex ?? defaultBrushIndices?.startIndex ?? undefined}
                  endIndex={brushIndices?.endIndex ?? defaultBrushIndices?.endIndex ?? undefined}
                  onChange={handleBrushChange}
                  style={{ cursor: 'ew-resize' }}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>

          {/* Legend */}
          {showLegend && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }} role="list" aria-label="Cluster legend">
              {sortedTopN.map((c) => {
                const isSelected = c.clusterId === effectiveClusterId;
                const color = clusterColorMap.get(c.clusterId) ?? PALETTE[0];
                const label = truncate(c.clusterName, 28);
                return (
                  <button key={c.clusterId} type="button" role="listitem" title={c.clusterName} onClick={(e) => { e?.stopPropagation?.(); setSelectedCluster('LEGEND_CLICK', c.clusterId); }} style={{ display: 'flex', alignItems: 'center', gap: 6, background: isSelected ? 'rgba(255,255,255,0.06)' : 'transparent', border: `1px solid ${isSelected ? color : '#3a3a3c'}`, borderRadius: 980, padding: '4px 12px', cursor: 'pointer', transition: 'all 0.15s' }} aria-pressed={isSelected}>
                    <span aria-hidden style={{ width: 10, height: 10, background: color, borderRadius: 2, flex: '0 0 10px', display: 'inline-block' }} />
                    <span style={{ fontSize: 12, color: '#f5f5f7' }}>{label}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* RIGHT: Unified Ranking / CPC panel aligned with growth chart */}
        <div style={{ background: '#1d1d1f', border: '1px solid #3a3a3c', borderRadius: 16, padding: '18px 18px 12px', display: 'flex', flexDirection: 'column', gap: 8, minWidth: 352, minHeight: 0, overflow: 'hidden' }}>
          {taxonomyMismatch && (
            <div
              role="alert"
              style={{
                background: 'rgba(255, 159, 10, 0.12)',
                border: '1px solid rgba(255, 159, 10, 0.45)',
                borderRadius: 10,
                padding: '8px 10px',
                fontSize: 11,
                color: '#ffd60a',
                lineHeight: 1.4,
              }}
            >
              <strong>Drilldown disabled (taxonomy mismatch):</strong> {taxonomyMismatch}
            </div>
          )}
          {/* Shared shell rows:
              1. Section label
              2. Main title
              3. Subtitle/helper row (reserved space)
              4. Controls row 1: Labels/CPC toggle
              5. Controls row 2: Range / All-time toggle (or placeholder)
              6. Chart area (fixed height)
              7. Footer chips row (reserved min-height)
          */}

          {/* 1. Section label */}
          <div style={{ fontSize: 11, color: '#a1a1a6', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
            {rightPanelTab === 'labels' ? 'Cluster Ranking' : 'CPC Classification'}
          </div>

          {/* 2. Main title */}
          <div style={{ fontSize: 14, fontWeight: 600, color: '#f5f5f7' }}>
            {rightPanelTab === 'labels'
              ? (rankingBasis === 'range'
                ? `Top ${topN} by range patents (${rangeLabel})`
                : `Top ${topN} by all-time patents (${coverageLabel})`)
              : (rankingBasis === 'range'
                ? `Top CPC subclasses · ${rangeLabel}`
                : `Top CPC subclasses · All-time (${coverageLabel})`)}
          </div>

          {/* 3. Subtitle/helper row — reserve same vertical space for both modes */}
          <div style={{ minHeight: 20, color: '#a1a1a6', fontSize: 11 }}>
            {rightPanelTab === 'labels'
              ? (rankingBasis === 'range'
                ? `Ranked within selected window (${rangeLabel})`
                : `Ranked across full dataset coverage (${coverageLabel})`)
              : (rankingBasis === 'range'
                ? `Displayed over selected window: ${rangeLabel}`
                : `All-time totals vs ${rangeLabel} highlighted`)}
          </div>

          {/* Combined controls row: Labels/CPC (left) and Range/All-time (right) in a single compact row */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
            <div style={{ display: 'flex', gap: 6, background: '#0b0b0d', borderRadius: 8, padding: 3, border: '1px solid #3a3a3c' }}>
              <button onClick={() => setRightPanelTab('labels')} aria-pressed={rightPanelTab === 'labels'} style={{ padding: '5px 10px', borderRadius: 6, border: 'none', background: rightPanelTab === 'labels' ? '#2997ff' : 'transparent', color: rightPanelTab === 'labels' ? '#fff' : '#a1a1a6', cursor: 'pointer', fontSize: 11, whiteSpace: 'nowrap' }}>Labels</button>
              <button onClick={() => setRightPanelTab('cpc')} aria-pressed={rightPanelTab === 'cpc'} style={{ padding: '5px 10px', borderRadius: 6, border: 'none', background: rightPanelTab === 'cpc' ? '#2997ff' : 'transparent', color: rightPanelTab === 'cpc' ? '#fff' : '#a1a1a6', cursor: 'pointer', fontSize: 11, whiteSpace: 'nowrap' }}>CPC</button>
            </div>

            <div style={{ display: 'flex', gap: 6, background: '#0b0b0d', borderRadius: 8, padding: 3, border: '1px solid #3a3a3c' }}>
              <button onClick={() => setRankingBasis('range')} aria-pressed={rankingBasis === 'range'} style={{ padding: '5px 9px', borderRadius: 6, border: 'none', background: rankingBasis === 'range' ? '#2997ff' : 'transparent', color: rankingBasis === 'range' ? '#fff' : '#a1a1a6', cursor: 'pointer', fontSize: 11 }}>Range</button>
              <button onClick={() => setRankingBasis('alltime')} aria-pressed={rankingBasis === 'alltime'} style={{ padding: '5px 9px', borderRadius: 6, border: 'none', background: rankingBasis === 'alltime' ? '#2997ff' : 'transparent', color: rankingBasis === 'alltime' ? '#fff' : '#a1a1a6', cursor: 'pointer', fontSize: 11 }}>All-time</button>
            </div>
          </div>

          {/* 6. Chart area — stretches to fill available card height */}
          <div style={{ flex: 1, minHeight: 320, overflow: 'visible' }}>
            {rightPanelTab === 'labels' ? (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  // key forces remount when rankedBarData order changes so YAxis categories follow data order
                  key={`bar-${rankingBasis}-${rankedBarData.map((r) => r.clusterId).join('-')}`}
                  data={rankedBarData}
                  layout="vertical"
                  margin={{ top: 0, right: 16, left: 8, bottom: 0 }}
                  barCategoryGap="10%"
                  onClick={(e: { activePayload?: Array<{ payload?: { clusterId?: number } }> } | null) => {
                    // Only treat clicks when in Labels mode — forward to shared selection handler
                    const cid = e?.activePayload?.[0]?.payload?.clusterId;
                    if (typeof cid === 'number') setSelectedCluster('BAR_CLICK', cid);
                  }}
                >
                  <CartesianGrid horizontal={false} stroke="#262626" strokeDasharray="3 3" />
                  <XAxis type="number" tick={{ fill: '#D1D5DB', fontSize: 11 }} />
                  <YAxis type="category" dataKey="name" width={300} tickLine={false} interval={0} tick={<YAxisTickWrap />} />
                  <Tooltip content={({ active, payload }: { active?: boolean; payload?: Array<{ payload?: any }> }) => {
                    if (!active || !payload?.length) return null;
                    const d = payload[0].payload;
                    // All-time mode: show full totals + selected-range breakdown
                    if (rankingBasis === 'alltime') {
                      const all = Number(d?.allTime ?? 0);
                      const rc = Number(d?.rangeCount ?? 0);
                      const pct = all > 0 ? (rc / all) * 100 : 0;
                      return (
                        <div style={{ background: '#1d1d1f', border: '1px solid #3a3a3c', borderRadius: 10, padding: '8px 12px', fontSize: 12 }}>
                          <div style={{ color: '#f5f5f7', marginBottom: 6 }}>{d?.fullName}</div>
                          <div style={{ color: '#a1a1a6', fontSize: 11, marginBottom: 6 }}>All-time · <span style={{ color: '#a1a1a6', fontVariantNumeric: 'tabular-nums' }}>{fmt(all)}</span></div>
                          <div style={{ color: '#2997ff', fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>{fmt(rc)} patents</div>
                          <div style={{ color: '#a1a1a6', fontSize: 11 }}>{pct.toFixed(1)}% of cluster all-time total</div>
                        </div>
                      );
                    }
                    // Range mode: show range count
                    const val = Number(d?.rangeCount ?? d?.allTime ?? 0);
                    return (
                      <div style={{ background: '#1d1d1f', border: '1px solid #3a3a3c', borderRadius: 10, padding: '8px 12px', fontSize: 12 }}>
                        <div style={{ color: '#f5f5f7', marginBottom: 4 }}>{d?.fullName}</div>
                        <div style={{ color: '#2997ff', fontVariantNumeric: 'tabular-nums' }}>{fmt(val)} patents</div>
                      </div>
                    );
                  }} />

                  {/* All-time mode: single muted all-time bar + small per-cluster marker for selected-range count */}
                  {rankingBasis === 'alltime' ? (
                    <>
                      {/* highlighted segment = selected-range count (left) */}
                      <Bar dataKey="rangeCount" stackId="a" radius={[0, 0, 0, 0]} cursor="pointer">
                        {rankedBarData.map((entry) => {
                          const paletteColor = clusterColorMap.get(entry.clusterId) ?? '#4a4a4c';
                          const isSelected = entry.clusterId === effectiveClusterId;
                          const opacity = 1; // full-strength for highlighted segment
                          return (
                            <Cell
                              key={`r-${entry.clusterId}`}
                              fill={paletteColor}
                              fillOpacity={opacity}
                              stroke={isSelected ? paletteColor : 'transparent'}
                              strokeWidth={isSelected ? 1.5 : 0}
                            />
                          );
                        })}
                      </Bar>
                      {/* faded remainder = all-time minus range (right) */}
                      <Bar dataKey="restCount" stackId="a" radius={[0, 6, 6, 0]} cursor="pointer">
                        {rankedBarData.map((entry) => {
                          const paletteColor = clusterColorMap.get(entry.clusterId) ?? '#4a4a4c';
                          const isSelected = entry.clusterId === effectiveClusterId;
                          const opacity = isSelected ? 0.85 : 0.28; // muted remainder
                          return (<Cell key={`b-${entry.clusterId}`} fill={paletteColor} fillOpacity={opacity} stroke={isSelected ? paletteColor : 'transparent'} strokeWidth={isSelected ? 1.5 : 0} />);
                        })}
                      </Bar>
                    </>
                  ) : (
                    // Range mode: single bar showing the selected-range counts (cluster color)
                    <Bar dataKey="rangeCount" radius={[0, 6, 6, 0]} cursor="pointer">
                      {rankedBarData.map((entry) => {
                        const paletteColor = clusterColorMap.get(entry.clusterId) ?? '#4a4a4c';
                        const isSelected = entry.clusterId === effectiveClusterId;
                        const hasSelection = effectiveClusterId !== null;
                        const opacity = isSelected || !hasSelection ? 1 : 0.28;
                        return (<Cell key={entry.clusterId} fill={paletteColor} fillOpacity={opacity} stroke={isSelected ? paletteColor : 'transparent'} strokeWidth={isSelected ? 1.5 : 0} />);
                      })}
                    </Bar>
                  )}
                </BarChart>
              </ResponsiveContainer>
            ) : (
              drilldownLoading ? (
                <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#9aa0a6', fontSize: 12 }}>Loading…</div>
                  ) : cpcChartData.length > 0 ? (
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={cpcChartData} layout="vertical" margin={{ top: 0, right: 20, left: 0, bottom: 0 }} barCategoryGap="10%">
                    <CartesianGrid horizontal={false} stroke="#262626" strokeDasharray="3 3" />
                    <XAxis type="number" tick={{ fill: '#a1a1a6', fontSize: 10 }} />
                    <YAxis type="category" dataKey="name" tick={{ fill: '#a1a1a6', fontSize: 11 }} width={42} />
                    <Tooltip content={({ active, payload }: { active?: boolean; payload?: Array<{ payload?: any }> }) => {
                      if (!active || !payload?.length) return null;
                      const d = payload[0].payload;
                      // Show all-time + selected-range breakdown when available
                      const all = Number(d?.allTime ?? 0);
                      const rc = Number(d?.rangeCount ?? 0);
                      const pct = all > 0 ? (rc / all) * 100 : 0;
                      return (
                        <div style={{ background: '#1d1d1f', border: '1px solid #3a3a3c', borderRadius: 10, padding: '8px 12px', fontSize: 12, maxWidth: 260 }}>
                          <div style={{ color: '#f5f5f7', marginBottom: 6, lineHeight: 1.3 }}>{d?.fullLabel ?? d?.name}</div>
                          <div style={{ color: '#a1a1a6', fontSize: 11, marginBottom: 6 }}>All-time · <span style={{ color: '#a1a1a6', fontVariantNumeric: 'tabular-nums' }}>{fmt(all)}</span></div>
                          <div style={{ color: '#30d158', fontVariantNumeric: 'tabular-nums', fontWeight: 700 }}>{fmt(rc)} patents</div>
                          <div style={{ color: '#a1a1a6', fontSize: 11 }}>{pct.toFixed(1)}% of all-time</div>
                        </div>
                      );
                    }} />

                    {rankingBasis === 'alltime' ? (
                      <>
                        {/* left = selected-range CPC count (bright green) */}
                        <Bar dataKey="rangeCount" stackId="a" radius={[0, 0, 0, 0]} cursor="pointer">
                          {cpcChartData.map((entry) => (
                            <Cell key={`r-${entry.name}`} fill="#30d158" fillOpacity={1} />
                          ))}
                        </Bar>
                        {/* right = remaining all-time CPC count (muted green) */}
                        <Bar dataKey="restCount" stackId="a" radius={[0, 6, 6, 0]} cursor="pointer">
                          {cpcChartData.map((entry) => (
                            <Cell key={`b-${entry.name}`} fill="#30d158" fillOpacity={0.32} />
                          ))}
                        </Bar>
                      </>
                    ) : (
                      <Bar dataKey="rangeCount" fill="#30d158" fillOpacity={0.8} radius={[0, 6, 6, 0]} />
                    )}
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, padding: '16px', textAlign: 'center' }}>
                  <span style={{ fontSize: 12, color: '#a1a1a6', lineHeight: 1.6 }}>
                    {taxonomyMismatch
                      ? 'CPC classification unavailable due to taxonomy mismatch.'
                      : 'No CPC classifications found for the selected window.'}
                  </span>
                  {!taxonomyMismatch && isCustomRange && (
                    <button
                      type="button"
                      onClick={handleResetRange}
                      style={{ fontSize: 11, color: '#2997ff', background: '#1d1d1f', border: '1px solid #3a3a3c', borderRadius: 980, padding: '4px 12px', cursor: 'pointer' }}
                    >
                      Reset to default range
                    </button>
                  )}
                </div>
              )
            )}
          </div>

          {/* 7. Footer chips row — reserved min-height for consistent layout */}
          <div style={{ minHeight: 44, display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
            {rightPanelTab === 'cpc' ? (
              cpcChartData.slice(0, 8).map((c) => {
                const full = drilldown?.topCpcCodes.find((d) => d.code === c.name);
                return (<span key={c.name} title={full?.label ?? c.name} style={{ display: 'inline-block', background: '#2c2c2e', border: '1px solid #3a3a3c', borderRadius: 980, padding: '2px 8px', fontSize: 10, color: '#a1a1a6', whiteSpace: 'nowrap', cursor: 'default' }}>{c.name}</span>);
              })
            ) : (
              // Labels mode footer placeholder (keeps spacing consistent)
              <div style={{ color: '#a1a1a6', fontSize: 11 }}>{/* placeholder */}</div>
            )}
          </div>
        </div>
      </div>

      {/* Sample patents are now shown on-demand in a modal to keep the dashboard single-page */}

      {/* Modal: Sample Patents */}
      {showSamplesModal && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={(e) => { if (e.target === e.currentTarget) setShowSamplesModal(false); }}
          style={{ position: 'fixed', inset: 0, zIndex: 1200, display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'rgba(0,0,0,0.6)' }}
        >
          <div style={{ width: '90%', maxWidth: 1100, maxHeight: '88vh', overflow: 'auto', background: '#1d1d1f', border: '1px solid #3a3a3c', borderRadius: 12, padding: 20, boxShadow: '0 8px 40px rgba(0,0,0,0.6)' }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12, gap: 12 }}>
              <div>
                <div style={{ fontSize: 11, color: '#a1a1a6', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Sample patents</div>
                  <div style={{ fontSize: 16, fontWeight: 700, color: '#f5f5f7' }}>{drilldown?.clusterName ?? selectedCluster?.clusterName ?? '—'} · {rangeLabel}</div>
                  <div style={{ fontSize: 11, color: '#a1a1a6', marginTop: 6 }}>up to 10 random patents</div>
              </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  {/* Year filter dropdown + load button */}
                  <select
                    aria-label="Filter sample year"
                    value={modalYearFilter === '' ? '' : String(modalYearFilter)}
                    onChange={(e) => {
                      const v = e.target.value === '' ? '' : Number(e.target.value);
                      setModalYearFilter(v as number | '');
                      // reset to first page and reload pool for the newly-selected filter
                      setModalPage(1);
                      void loadSamplePool(v as number | '');
                    }}
                    style={{ background: '#111112', border: '1px solid #3a3a3c', color: '#f5f5f7', padding: '6px 8px', borderRadius: 8 }}
                  >
                    <option value="">All years (random)</option>
                    {modalYearOptions.map((y) => (
                      <option key={y} value={String(y)}>{y}</option>
                    ))}
                  </select>
                  <button
                    onClick={() => { setModalPage(1); void loadSamplePool(modalYearFilter); }}
                    disabled={modalLoading}
                    style={{ background: 'transparent', border: '1px solid #3a3a3c', color: '#a1a1a6', padding: '6px 10px', borderRadius: 8, cursor: 'pointer' }}
                  >
                    {modalLoading ? 'Loading…' : 'Load samples'}
                  </button>
                  <button onClick={() => setShowSamplesModal(false)} style={{ background: 'transparent', border: '1px solid #3a3a3c', color: '#a1a1a6', padding: '6px 10px', borderRadius: 8, cursor: 'pointer' }}>Close</button>
                </div>
            </div>

            {/* Table header */}
            <div style={{ display: 'grid', gridTemplateColumns: '56px 1fr 72px 28px', gap: 12, paddingBottom: 8, borderBottom: '1px solid #3a3a3c', marginBottom: 8 }}>
              <span style={{ fontSize: 10, color: '#a1a1a6', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Year</span>
              <span style={{ fontSize: 10, color: '#a1a1a6', letterSpacing: '0.08em', textTransform: 'uppercase' }}>Title</span>
              <span style={{ fontSize: 10, color: '#a1a1a6', letterSpacing: '0.08em', textTransform: 'uppercase' }}>CPC</span>
              <span />
            </div>

            {/* Fallback badge */}
            {isFallbackSample && !modalLoading && samplesPool.length === 0 && (
              <div style={{ marginBottom: 8 }}>
                <span style={{ display: 'inline-block', background: 'rgba(255,214,10,0.1)', border: '1px solid rgba(255,214,10,0.3)', borderRadius: 980, padding: '3px 10px', fontSize: 10, color: '#ffd60a' }}>
                  Fallback: All-time sample · no patents matched the selected range
                </span>
              </div>
            )}

            {/* Content: samplesPool (paginated) or fallback */}
            {(() => {
              if (modalLoading) return <div style={{ padding: '24px 0', textAlign: 'center', color: '#9aa0a6', fontSize: 13 }}>Loading patents…</div>;
              const patents = samplesPool.length > 0 ? samplesPool : ((drilldown?.samplePatents?.length ?? 0) > 0 ? drilldown!.samplePatents : fallbackPatents);
              if (patents.length > 0) {
                // paginate
                const start = (modalPage - 1) * SAMPLES_PER_PAGE;
                const pageItems = patents.slice(start, start + SAMPLES_PER_PAGE);
                return (
                  <div>
                    {pageItems.map((p) => <PatentRow key={String(p.patent_id)} patent={p} />)}
                    {/* Pagination controls */}
                    {patents.length > SAMPLES_PER_PAGE && (
                      <div style={{ display: 'flex', justifyContent: 'center', gap: 8, marginTop: 12 }}>
                        <button
                          onClick={() => setModalPage((s) => Math.max(1, s - 1))}
                          disabled={modalPage <= 1}
                          style={{ background: 'transparent', border: '1px solid #3a3a3c', color: '#a1a1a6', padding: '6px 10px', borderRadius: 8, cursor: 'pointer' }}
                        >Prev</button>
                        <div style={{ color: '#a1a1a6', padding: '6px 10px', borderRadius: 8 }}>{modalPage} / {Math.ceil(patents.length / SAMPLES_PER_PAGE)}</div>
                        <button
                          onClick={() => setModalPage((s) => Math.min(Math.ceil(patents.length / SAMPLES_PER_PAGE), s + 1))}
                          disabled={modalPage >= Math.ceil(patents.length / SAMPLES_PER_PAGE)}
                          style={{ background: 'transparent', border: '1px solid #3a3a3c', color: '#a1a1a6', padding: '6px 10px', borderRadius: 8, cursor: 'pointer' }}
                        >Next</button>
                      </div>
                    )}
                  </div>
                );
              }
              return (
                <div style={{ padding: '32px 0', textAlign: 'center', display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 6 }}>
                  <span style={{ fontSize: 13, color: '#a1a1a6' }}>No patent samples found for this selection.</span>
                  <span style={{ fontSize: 11, color: '#9aa0a6' }}>Try selecting a different cluster or widening the range.</span>
                </div>
              );
            })()}
          </div>
        </div>
      )}

      {/* Responsive override */}
      <style>{`
        @media (max-width: 900px) {
          .phase1-row1 {
            grid-template-columns: 1fr !important;
          }
        }
        /* Brush — slim range slider; visible as a fixed overview but non-interactive */
        .recharts-brush .recharts-brush-traveller rect {
          fill: #4a4a4c !important;
          stroke: rgba(41,151,255,0.5) !important;
        }
        .recharts-brush .recharts-brush-texts text {
          display: none;
        }
        /* Keep the mini-chart visible (interactive behavior handled in JS) */
        .recharts-layer.recharts-brush-internal-chart {
          opacity: 1 !important;
        }
      `}</style>
    </div>
  );
}
