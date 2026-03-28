"use client";

/**
 * @file FeatureEngineeringDashboard.tsx
 * @description Feature Engineering Dashboard — Phase 2 sub-section.
 * Presents computed early-stage feature statistics across all 200 clusters.
 * Includes window definition, per-feature distribution bars, growth label split,
 * citation quality stats, and the feature construction table.
 *
 * @module pages/Phase2
 * @inputs
 * - features: Phase2ClusterFeature[] — from phase2_features_complete.parquet
 * @outputs JSX dashboard section with id="phase2-feature-dashboard"
 *
 * @assumptions
 * - Early observation window = Relative Years 0–2 (3 years per cluster)
 * - All early_* columns use only years 0–2 — no future information
 * - Feature data may be empty if Phase 2 pipeline has not run
 *
 * Leakage prevention: target columns (sustained_growth, total_cluster_citations,
 * Y_total_impact, Y_avg_quality) are read only for summary stats, never for input features.
 */

import React, { useEffect, useRef, useState } from 'react';

import type { Phase2ClusterFeature } from '@/types';

// ── Feature metadata ──────────────────────────────────────────────────────────

type EarlyFeatureKey =
  | 'early_scale'
  | 'early_growth_slope'
  | 'early_acceleration'
  | 'early_volatility'
  | 'early_quality_z';

interface FeatureMeta {
  key: EarlyFeatureKey;
  step: string;
  label: string;
  variable: string;
  accent: string;
  unit: string;
  formula: string;
  signal: string;
}

// Shared display label map to ensure consistent user-facing names for early features
// Includes a few downstream/outcome keys too so displayLabel() can render them.
// NOTE (Conceptual → Modeled mapping):
// - Survival (conceptual)       → modeled as `sustained_growth` (binary label; UI: pred_survival_prob)
// - Impact / Empire (conceptual) → modeled as `Y_total_impact` (continuous; log-transformed in modeling)
// - Future Quality / Diamond     → modeled as `Y_avg_quality` (continuous; percentile/mean quality metric)
// The UI shows friendly names below; modeling code may apply transforms (e.g. log(1 + citations)) when training.
const LABEL_MAP: Record<string, string> = {
  early_scale: 'Early Scale',
  early_growth_slope: 'Early growth rate',
  early_acceleration: 'Growth acceleration',
  early_volatility: 'Growth volatility',
  early_quality_z: 'Early Quality (Z-score)',
  sustained_growth: 'Long-term growth outcome',
  Y_total_impact: 'Long-term Total Impact',
  Y_avg_quality: 'Long-term Average Quality',
};
const FEATURE_META: FeatureMeta[] = [
  {
    key: 'early_scale',
    step: '01',
    label: LABEL_MAP.early_scale,
    variable: 'early_scale',
    accent: '#ffb86b',
    unit: 'log (patents)',
    formula: 'log(1 + total patents in Years 0–2)',
    signal: 'Early breadth of activity',
  },
  {
    key: 'early_growth_slope',
    step: '02',
    label: LABEL_MAP.early_growth_slope,
    variable: 'early_growth_slope',
    accent: '#7bd389',
    unit: 'patents / yr',
    formula: 'slope(count_t), t = 0, 1, 2',
    signal: 'Directional momentum',
  },
  {
    key: 'early_acceleration',
    step: '03',
    label: LABEL_MAP.early_acceleration,
    variable: 'early_acceleration',
    accent: '#7fb7ff',
    unit: 'Δ per year',
    formula: '(count_2 − count_1) − (count_1 − count_0)',
    signal: 'Change in momentum',
  },
  {
    key: 'early_volatility',
    step: '04',
    label: LABEL_MAP.early_volatility,
    variable: 'early_volatility',
    accent: '#ffd57a',
    unit: 'std dev',
    formula: 'sd(count_0, count_1, count_2)',
    signal: 'Stability of emergence',
  },
  {
    key: 'early_quality_z',
    step: '05',
    label: LABEL_MAP.early_quality_z,
    variable: 'early_quality_z',
    accent: '#7ad0e6',
    unit: 'z-score',
    formula: 'mean(citation_z) for patents in Years 0–2',
    signal: 'Early technological influence',
  },
];
// prevent unused-variable TS errors in environments where parts of this file are imported but not all helpers are used
void FEATURE_META;

// ── Descriptive statistics ────────────────────────────────────────────────────

interface Stats {
  min: number;
  max: number;
  mean: number;
  median: number;
  q1: number;
  q3: number;
}

function computeStats(values: number[]): Stats {
  if (values.length === 0) return { min: 0, max: 0, mean: 0, median: 0, q1: 0, q3: 0 };
  const sorted = [...values].sort((a, b) => a - b);
  const n = sorted.length;
  const min = sorted[0];
  const max = sorted[n - 1];
  const mean = values.reduce((s, v) => s + v, 0) / n;
  const median = n % 2 === 0 ? (sorted[n / 2 - 1] + sorted[n / 2]) / 2 : sorted[Math.floor(n / 2)];
  const q1 = sorted[Math.floor(n * 0.25)];
  const q3 = sorted[Math.floor(n * 0.75)];
  return { min, max, mean, median, q1, q3 };
}
void computeStats;

function fmt(n: number, decimals = 2): string {
  if (!isFinite(n)) return '—';
  return n.toFixed(decimals);
}

function fmtLarge(n: number): string {
  if (!isFinite(n)) return '—';
  if (Math.abs(n) >= 1_000_000) return (n / 1_000_000).toFixed(1) + 'M';
  if (Math.abs(n) >= 1_000) return (n / 1_000).toFixed(1) + 'K';
  return n.toFixed(1);
}
void fmtLarge;

/** Normalise a value to 0–100 for CSS bar widths. */
function barPct(value: number, min: number, max: number): number {
  if (max === min) return 50;
  return Math.round(((value - min) / (max - min)) * 100);
}
void barPct;

// ── Scatter / correlation helpers (module-level so useEffect + render can share them) ──

/** Keys that map to a continuous numeric scale (vs binary sustained_growth). */
const NUMERIC_COLOR_MODES = [
  'early_scale',
  'early_growth_slope',
  'early_acceleration',
  'early_volatility',
  'early_quality_z',
  'avg_citations_per_patent',
  'early_quality_percentile',
  'Y_total_impact',
  'Y_avg_quality',
];

/** Map a 0–1 value to a blue→green colour for continuous scatter colouring. */

/** Return an rgba(...) string for a 0..1 t value and alpha. */
function interpolateRGBA(t: number, alpha = 0.9): string {
  const r = Math.round(41 + (48 - 41) * t);
  const g = Math.round(151 + (209 - 151) * t);
  const b = Math.round(255 + (88 - 255) * t);
  return `rgba(${r},${g},${b},${alpha})`;
}
void interpolateRGBA;

/** Slightly darker stroke color for the same t. */
function darkerRGBA(t: number, alpha = 0.95): string {
  const r = Math.max(0, Math.round(41 + (48 - 41) * t) - 28);
  const g = Math.max(0, Math.round(151 + (209 - 151) * t) - 28);
  const b = Math.max(0, Math.round(255 + (88 - 255) * t) - 28);
  return `rgba(${r},${g},${b},${alpha})`;
}
void darkerRGBA;

/** Pearson product-moment correlation coefficient. */
function pearsonStatic(xs: number[], ys: number[]): number {
  const n = xs.length;
  if (n < 2) return NaN;
  const mx = xs.reduce((s, v) => s + v, 0) / n;
  const my = ys.reduce((s, v) => s + v, 0) / n;
  let num = 0, sdx = 0, sdy = 0;
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx, dy = ys[i] - my;
    num += dx * dy;
    sdx += dx * dx;
    sdy += dy * dy;
  }
  const denom = Math.sqrt(sdx * sdy);
  return denom === 0 ? NaN : num / denom;
}

/** Percentile (linear interpolation). */
function percentileStatic(arr: number[], p: number): number {
  if (arr.length === 0) return NaN;
  const s = [...arr].sort((a, b) => a - b);
  const idx = (s.length - 1) * p;
  const lo = Math.floor(idx);
  const hi = Math.ceil(idx);
  if (lo === hi) return s[lo];
  return s[lo] + (s[hi] - s[lo]) * (idx - lo);
}

// Palette helpers (continuous & categorical)
function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const h = hex.replace('#', '');
  const bigint = parseInt(h.length === 3 ? h.split('').map((c) => c + c).join('') : h, 16);
  const r = (bigint >> 16) & 255;
  const g = (bigint >> 8) & 255;
  const b = bigint & 255;
  return { r, g, b };
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function lerpColor(c1: string, c2: string, t: number, alpha = 1) {
  const a = hexToRgb(c1);
  const b = hexToRgb(c2);
  const r = Math.round(lerp(a.r, b.r, t));
  const g = Math.round(lerp(a.g, b.g, t));
  const bl = Math.round(lerp(a.b, b.b, t));
  return `rgba(${r},${g},${bl},${alpha})`;
}

const CONTINUOUS_PALETTES: Record<string, string[]> = {
  blueGreen: ['#0074D9', '#7AD0E6', '#FFD60A'],
  magma: ['#2b0b33', '#7b5b8a', '#ff9f7a'],
  cool: ['#0f172a', '#3b82f6', '#7ad0e6'],
};

const CATEGORICAL_PALETTES: Record<string, string[]> = {
  // twoTone maps outcome classes: sustained, short-lived
  // Use semantic colors (blue = sustained, red = short-lived) while keeping values driven from this palette
  twoTone: ['#2997FF', '#FF453A'],
  alt: ['#7ad0e6', '#ffd57a'],
};

function getContinuousColorFromPalette(t: number, paletteName = 'blueGreen', alpha = 0.92) {
  const stops = CONTINUOUS_PALETTES[paletteName] ?? CONTINUOUS_PALETTES.blueGreen;
  if (stops.length === 1) return `${stops[0]}${Math.round(alpha * 255).toString(16)}`;
  const scaled = Math.max(0, Math.min(1, t)) * (stops.length - 1);
  const lo = Math.floor(scaled);
  const hi = Math.min(stops.length - 1, Math.ceil(scaled));
  const localT = scaled - lo;
  return lerpColor(stops[lo], stops[hi], localT, alpha);
}

function getDarkerFromPalette(t: number, paletteName = 'blueGreen', alpha = 0.95) {
  // darken by blending towards black slightly
  const c = getContinuousColorFromPalette(t, paletteName, 1);
  // c is rgba(r,g,b,1)
  const m = c.match(/rgba\((\d+),(\d+),(\d+),(.*)\)/);
  if (!m) return `rgba(0,0,0,${alpha})`;
  const r = Math.max(0, Math.round(Number(m[1]) * 0.7));
  const g = Math.max(0, Math.round(Number(m[2]) * 0.7));
  const b = Math.max(0, Math.round(Number(m[3]) * 0.7));
  return `rgba(${r},${g},${b},${alpha})`;
}

// ── Component ─────────────────────────────────────────────────────────────────

interface Props {
  features: Phase2ClusterFeature[];
}

export default function FeatureEngineeringDashboard({ features }: Props) {
  // ── Empty state ──────────────────────────────────────────────────────────────
  if (features.length === 0) {
    return (
      <div
        id="phase2-feature-dashboard"
        style={{
          background: '#0b0b0d',
          padding: '48px 24px',
          minHeight: 'calc(100vh - 52px)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <p
            style={{
              fontSize: 11,
              letterSpacing: '0.3em',
              textTransform: 'uppercase',
              color: '#a1a1a6',
              marginBottom: 12,
            }}
          >
            FEATURE ENGINEERING DASHBOARD
          </p>
          <p style={{ color: '#a1a1a6', fontSize: 14 }}>
            Feature data unavailable — run the Phase 2 pipeline to populate.
          </p>
        </div>
      </div>
    );
  }

  // ── Computed statistics ──────────────────────────────────────────────────────
  const totalClusters = features.length;
  const longTermCount = features.filter((f) => f.sustained_growth === 1).length;

  // ── Layout constants ─────────────────────────────────────────────────────────
  const cardBg = '#111113';
  const cardBorder = '1px solid #2a2a2c';
  const cardRadius = 16;
  const labelColor = '#BFC7D5';
  const valueColor = '#f5f5f7';
  const sansFont = "'SF Pro Text', -apple-system, BlinkMacSystemFont, 'Helvetica Neue', sans-serif";

  // ── Scatterplot state & helpers
  // X/Y axes must be restricted to early engineered features only (Years 0–2)
  const scatterKeys = [
    'early_scale',
    'early_growth_slope',
    'early_acceleration',
    'early_volatility',
    'early_quality_z',
  ];

  // Human-friendly labels for display only (do not change keys)
  const OTHER_LABELS: Record<string, string> = {
    avg_citations_per_patent: 'Avg citations / patent',
    early_quality_percentile: 'Quality percentile',
    Y_total_impact: 'Long-term Total Impact',
    Y_avg_quality: 'Long-term Average Quality',
    sustained_growth: 'Long-term growth outcome',
  };

  const displayLabel = (k: string) => {
    if ((LABEL_MAP as any)[k]) return (LABEL_MAP as any)[k];
    return OTHER_LABELS[k] ?? k;
  };

  // Refs for the imperative SVG scatter chart and its tooltip overlay
  const svgRef = useRef<SVGSVGElement>(null);
  const tooltipRef = useRef<HTMLDivElement>(null);

  // Default axes: X = early_scale, Y = early_quality_z
  const [xKey, setXKey] = useState<string>('early_scale');
  const [yKey, setYKey] = useState<string>('early_quality_z');
  const [colorBy, setColorBy] = useState<string>('sustained_growth');
  const [pointSize, setPointSize] = useState<number>(5);
  const [colorRange, setColorRange] = useState<{ min: number; max: number } | null>(null);

  const [activeTab, setActiveTab] = useState<string>('h1_momentum');
  const [selectedCluster, setSelectedCluster] = useState<Phase2ClusterFeature | null>(null);
  const [relStats, setRelStats] = useState<{
    corr: number | null;
    slope: number | null;
    x_q1: number | null;
    x_q3: number | null;
    y_q1: number | null;
    y_q3: number | null;
    x_iqr: number | null;
    y_iqr: number | null;
  }>({ corr: null, slope: null, x_q1: null, x_q3: null, y_q1: null, y_q3: null, x_iqr: null, y_iqr: null });
  // Palette selection for free exploration
  const [continuousPalette, setContinuousPalette] = useState<string>('blueGreen');
  const [categoricalPalette, setCategoricalPalette] = useState<string>('twoTone');

  // Developer-only debug mode — disabled for demos
  const DEBUG_ENABLED = false;
  const [showDebug, setShowDebug] = useState(false);

  // Helper to prefer human-readable cluster labels when available.
  const getClusterDisplayLabel = (c: Phase2ClusterFeature | null) => {
    if (!c) return null;
    const anyc = c as any;
    // prefer explicit label fields if present
    return anyc.cluster_name ?? anyc.cluster_display_label ?? anyc.topic_label ?? null;
  };

  // Tab presets and associated insight text
  const TAB_CONFIG: Record<string, { x: string; y: string; color: string; id?: string; title: string }> = {
    h1_momentum: {
      x: 'early_growth_slope',
      y: 'early_scale',
      color: 'sustained_growth',
      id: 'H1',
      title: 'Growth vs survival lens',
    },
    h2_scale: {
      x: 'early_scale',
      y: 'Y_total_impact',
      color: 'Y_total_impact',
      id: 'H2',
      title: 'Scale vs impact lens',
    },
    h3_quality_trap: {
      x: 'early_quality_z',
      y: 'Y_avg_quality',
      color: 'Y_avg_quality',
      id: 'H3',
      title: 'Quality vs future quality lens',
    },
    free: {
      x: xKey,
      y: yKey,
      color: colorBy,
      title: 'Explore',
    },
    feature_correlation: {
      x: xKey,
      y: yKey,
      color: colorBy,
      title: 'Predictor Relationships',
    },
  };

  // Keep chart axes and color synced to the guided tab presets (use raw keys only).
  useEffect(() => {
    if (activeTab === 'free') {
      // On entering Explore: guided tabs may have set outcome variables (e.g. Y_total_impact)
      // as axes. Those fields are not in the Explore dropdowns (scatterKeys), which would
      // cause a hidden state/dropdown mismatch. Reset to early-feature axes when invalid.
      setXKey((prev) => (scatterKeys.includes(prev) ? prev : 'early_scale'));
      setYKey((prev) => (scatterKeys.includes(prev) ? prev : 'early_quality_z'));
      return;
    }
    const cfg = TAB_CONFIG[activeTab];
    if (!cfg) return;
    setXKey(cfg.x);
    setYKey(cfg.y);
    setColorBy(cfg.color);
  }, [activeTab]);

  useEffect(() => {
    // draw scatter when inputs change — use ref so we always have the current mounted element
    const svg = svgRef.current;
    const tooltip = tooltipRef.current;
    if (!svg) return;
    const W = 800;
    const H = 480;
    const pad = 60; // increased padding for labels and ticks
    // clear
    while (svg.firstChild) svg.removeChild(svg.firstChild);

    const pairs = features
      .map((f) => ({ x: Number((f as any)[xKey] ?? NaN), y: Number((f as any)[yKey] ?? NaN) }))
      .filter((p) => isFinite(p.x) && isFinite(p.y));
    const valuesX = pairs.map((p) => p.x);
    const valuesY = pairs.map((p) => p.y);
    if (valuesX.length === 0 || valuesY.length === 0) return;
    let xmin = Math.min(...valuesX);
    let xmax = Math.max(...valuesX);
    let ymin = Math.min(...valuesY);
    let ymax = Math.max(...valuesY);

    // H2 and H3 lenses: force zero into domain (both axes must include 0).
    // All other tabs (Momentum, Free) use the full data range with padding.
    const isOutcomeLens = activeTab === 'h2_scale' || activeTab === 'h3_quality_trap';
    if (isOutcomeLens) {
      xmin = Math.min(0, xmin);
      ymin = Math.min(0, ymin);
      // add padding only to max side (min side anchored at 0)
      const xSpanO = (xmax - xmin) || 1;
      const ySpanO = (ymax - ymin) || 1;
      xmax = xmax + xSpanO * 0.06;
      ymax = ymax + ySpanO * 0.06;
    } else {
      // add a small domain padding on both sides to avoid points hugging the axes
      const xSpan = (xmax - xmin) || 1;
      const ySpan = (ymax - ymin) || 1;
      xmin = xmin - xSpan * 0.06;
      xmax = xmax + xSpan * 0.06;
      ymin = ymin - ySpan * 0.06;
      ymax = ymax + ySpan * 0.06;
    }

    // xSpan / ySpan used by formatTick — must be defined after domain finalisation
    const xSpan = (xmax - xmin) || 1;
    const ySpan = (ymax - ymin) || 1;

    const normX = (v: number) => pad + ((v - xmin) / (xmax - xmin || 1)) * (W - pad * 2);
    const normY = (v: number) => H - pad - ((v - ymin) / (ymax - ymin || 1)) * (H - pad * 2);

    // setup color range for legend and mapping (compute locally so mapping uses correct range immediately)
    let localColorRange: { min: number; max: number } | null = null;
    if (colorBy === 'sustained_growth') {
      localColorRange = null;
    } else if (NUMERIC_COLOR_MODES.includes(colorBy)) {
      const vals = features.map((f) => Number((f as any)[colorBy] ?? NaN)).filter((v) => isFinite(v));
      if (vals.length > 0) {
        const cmin = Math.min(...vals);
        const cmax = Math.max(...vals);
        localColorRange = { min: cmin, max: cmax };
      } else {
        localColorRange = null;
      }
    } else {
      localColorRange = null;
    }
    // update state for legend (will re-render) but use localColorRange for immediate mapping below
    setColorRange(localColorRange);

    // draw gridlines, ticks and axes with improved styling
    // Note: gridColor must have enough contrast vs the #111113 background
    const gridColor = '#4a4a60';
    const axisColor = '#2a2a32';

    function niceTicks(min: number, max: number, count: number) {
      const ticks: number[] = [];
      const step = (max - min) / (count - 1);
      for (let i = 0; i < count; i++) ticks.push(min + step * i);
      return ticks;
    }

    function formatTick(v: number, span: number) {
      const absSpan = Math.abs(span);
      if (absSpan > 20) return String(Math.round(v));
      if (absSpan > 2) return String(Number(v.toFixed(1)));
      return String(Number(v.toFixed(2)));
    }

    const tickCount = activeTab === 'h1_momentum' ? 3 : 5; // fewer ticks for Momentum for clarity
    const xTicks = niceTicks(xmin, xmax, tickCount);
    const yTicks = niceTicks(ymin, ymax, 5);

    // compute percentiles for optional dashed reference lines (25th and 75th)
    function percentile(arr: number[], p: number) {
      if (arr.length === 0) return NaN;
      const s = [...arr].sort((a, b) => a - b);
      const idx = (s.length - 1) * p;
      const lo = Math.floor(idx);
      const hi = Math.ceil(idx);
      if (lo === hi) return s[lo];
      return s[lo] + (s[hi] - s[lo]) * (idx - lo);
    }

    const x_q1 = percentile(valuesX, 0.25);
    const x_q3 = percentile(valuesX, 0.75);
    const y_q1 = percentile(valuesY, 0.25);
    const y_q3 = percentile(valuesY, 0.75);

    // draw subtle dashed reference lines at 25th and 75th percentiles
    const refColor = '#3a3a3f';
    [x_q1, x_q3].forEach((qx) => {
      if (!isFinite(qx)) return;
      const x = normX(qx as number);
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', String(x));
      line.setAttribute('y1', String(pad));
      line.setAttribute('x2', String(x));
      line.setAttribute('y2', String(H - pad));
      line.setAttribute('stroke', refColor);
      line.setAttribute('stroke-width', '1');
      line.setAttribute('opacity', '0.18');
      line.setAttribute('stroke-dasharray', '4,4');
      svg.appendChild(line);
    });
    [y_q1, y_q3].forEach((qy) => {
      if (!isFinite(qy)) return;
      const y = normY(qy as number);
      const line = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      line.setAttribute('x1', String(pad));
      line.setAttribute('y1', String(y));
      line.setAttribute('x2', String(W - pad));
      line.setAttribute('y2', String(y));
      line.setAttribute('stroke', refColor);
      line.setAttribute('stroke-width', '1');
      line.setAttribute('opacity', '0.14');
      line.setAttribute('stroke-dasharray', '4,4');
      svg.appendChild(line);
    });

    // compute relationship statistics (Pearson correlation, IQRs, linear regression slope)
    function pearson(xs: number[], ys: number[]) {
      const n = xs.length;
      if (n < 2) return NaN;
      const mx = xs.reduce((s, v) => s + v, 0) / n;
      const my = ys.reduce((s, v) => s + v, 0) / n;
      let num = 0;
      let sx = 0;
      let sy = 0;
      for (let i = 0; i < n; i++) {
        const dx = xs[i] - mx;
        const dy = ys[i] - my;
        num += dx * dy;
        sx += dx * dx;
        sy += dy * dy;
      }
      const den = Math.sqrt(sx * sy);
      if (den === 0) return NaN;
      return num / den;
    }

    function linReg(xs: number[], ys: number[]): { slope: number; intercept: number } {
      const n = xs.length;
      if (n < 2) return { slope: NaN, intercept: NaN };
      const mx = xs.reduce((s, v) => s + v, 0) / n;
      const my = ys.reduce((s, v) => s + v, 0) / n;
      let num = 0;
      let denom = 0;
      for (let i = 0; i < n; i++) {
        num += (xs[i] - mx) * (ys[i] - my);
        denom += (xs[i] - mx) * (xs[i] - mx);
      }
      if (denom === 0) return { slope: NaN, intercept: NaN };
      const slope = num / denom;
      return { slope, intercept: my - slope * mx };
    }

    const corr = pearson(valuesX, valuesY);
    const lr = linReg(valuesX, valuesY);
    const x_iqr = isFinite(x_q1) && isFinite(x_q3) ? x_q3 - x_q1 : NaN;
    const y_iqr = isFinite(y_q1) && isFinite(y_q3) ? y_q3 - y_q1 : NaN;
    setRelStats({ corr: isFinite(corr) ? corr : null, slope: isFinite(lr.slope) ? lr.slope : null, x_q1: isFinite(x_q1) ? x_q1 : null, x_q3: isFinite(x_q3) ? x_q3 : null, y_q1: isFinite(y_q1) ? y_q1 : null, y_q3: isFinite(y_q3) ? y_q3 : null, x_iqr: isFinite(x_iqr) ? x_iqr : null, y_iqr: isFinite(y_iqr) ? y_iqr : null });



    // vertical gridlines & x ticks
    xTicks.forEach((t) => {
      const x = normX(t);
      // grid line
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      g.setAttribute('x1', String(x));
      g.setAttribute('y1', String(pad));
      g.setAttribute('x2', String(x));
      g.setAttribute('y2', String(H - pad));
      g.setAttribute('stroke', gridColor);
      g.setAttribute('stroke-width', '1');
      g.setAttribute('opacity', '0.38');
      svg.appendChild(g);

      // tick mark
      const tk = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      tk.setAttribute('x1', String(x));
      tk.setAttribute('y1', String(H - pad));
      tk.setAttribute('x2', String(x));
      tk.setAttribute('y2', String(H - pad + 6));
      tk.setAttribute('stroke', axisColor);
      tk.setAttribute('stroke-width', '1');
      svg.appendChild(tk);

      // tick label
      const tl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      tl.setAttribute('x', String(x));
      tl.setAttribute('y', String(H - pad + 20));
      tl.setAttribute('fill', '#9aa0a6');
      tl.setAttribute('font-size', '12');
      tl.setAttribute('font-family', sansFont);
      tl.setAttribute('text-anchor', 'middle');
      tl.textContent = formatTick(t, xSpan);
      svg.appendChild(tl);
    });

    // horizontal gridlines & y ticks
    yTicks.forEach((t) => {
      const y = normY(t);
      // grid line
      const g = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      g.setAttribute('x1', String(pad));
      g.setAttribute('y1', String(y));
      g.setAttribute('x2', String(W - pad));
      g.setAttribute('y2', String(y));
      g.setAttribute('stroke', gridColor);
      g.setAttribute('stroke-width', '1');
      g.setAttribute('opacity', '0.28');
      svg.appendChild(g);

      // tick mark
      const tk = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      tk.setAttribute('x1', String(pad - 6));
      tk.setAttribute('y1', String(y));
      tk.setAttribute('x2', String(pad));
      tk.setAttribute('y2', String(y));
      tk.setAttribute('stroke', axisColor);
      tk.setAttribute('stroke-width', '1');
      svg.appendChild(tk);

      // tick label
      const tl = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      tl.setAttribute('x', String(pad - 10));
      tl.setAttribute('y', String(y + 4));
      tl.setAttribute('fill', '#9aa0a6');
      tl.setAttribute('font-size', '12');
      tl.setAttribute('font-family', sansFont);
      tl.setAttribute('text-anchor', 'end');
      tl.textContent = formatTick(t, ySpan);
      svg.appendChild(tl);
    });

    // draw axis baseline lines on top
    const axisX = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    axisX.setAttribute('x1', String(pad));
    axisX.setAttribute('y1', String(H - pad));
    axisX.setAttribute('x2', String(W - pad));
    axisX.setAttribute('y2', String(H - pad));
    axisX.setAttribute('stroke', axisColor);
    axisX.setAttribute('stroke-width', '1.25');
    svg.appendChild(axisX);

    const axisY = document.createElementNS('http://www.w3.org/2000/svg', 'line');
    axisY.setAttribute('x1', String(pad));
    axisY.setAttribute('y1', String(pad));
    axisY.setAttribute('x2', String(pad));
    axisY.setAttribute('y2', String(H - pad));
    axisY.setAttribute('stroke', axisColor);
    axisY.setAttribute('stroke-width', '1.25');
    svg.appendChild(axisY);

    // x=0 reference line removed from Momentum lens — replaced by the OLS trend line below

// Zero reference lines for H2 (Scale) and H3 (Quality) lenses — dotted grey anchors at x=0 and y=0.
    // Domain is forced to include 0 for isOutcomeLens so these always render within the visible plot area.
    if (activeTab === 'h2_scale' || activeTab === 'h3_quality_trap') {
      const zeroRefStyle = { stroke: '#888899', width: '1', dasharray: '4 4', opacity: '0.45' };
      // vertical line at x = 0 (always rendered — domain guarantees 0 is in range)
      const xz = normX(0);
      const vl = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      vl.setAttribute('x1', String(xz)); vl.setAttribute('y1', String(pad));
      vl.setAttribute('x2', String(xz)); vl.setAttribute('y2', String(H - pad));
      vl.setAttribute('stroke', zeroRefStyle.stroke);
      vl.setAttribute('stroke-width', zeroRefStyle.width);
      vl.setAttribute('stroke-dasharray', zeroRefStyle.dasharray);
      vl.setAttribute('opacity', zeroRefStyle.opacity);
      svg.appendChild(vl);
      // horizontal line at y = 0 (always rendered — domain guarantees 0 is in range)
      const yz = normY(0);
      const hl = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      hl.setAttribute('x1', String(pad)); hl.setAttribute('y1', String(yz));
      hl.setAttribute('x2', String(W - pad)); hl.setAttribute('y2', String(yz));
      hl.setAttribute('stroke', zeroRefStyle.stroke);
      hl.setAttribute('stroke-width', zeroRefStyle.width);
      hl.setAttribute('stroke-dasharray', zeroRefStyle.dasharray);
      hl.setAttribute('opacity', zeroRefStyle.opacity);
      svg.appendChild(hl);
    }

    // points
    features.forEach((f) => {
      const xv = Number((f as any)[xKey]);
      const yv = Number((f as any)[yKey]);
      if (!isFinite(xv) || !isFinite(yv)) return;
      const cx = normX(xv);
      const cy = normY(yv);
      const r = pointSize;
      // color — outcome lenses (H2/H3) use a single flat color; target is already encoded on the y-axis
      let fill = '#7fb7ff55';
      let strokeColor = '#00000033';
      if (isOutcomeLens) {
        fill = 'rgba(100, 153, 255, 0.65)';
        strokeColor = 'rgba(70, 110, 200, 0.80)';
      } else if (colorBy === 'sustained_growth') {
        // categorical overlay — use selected categorical palette
        const pal = CATEGORICAL_PALETTES[categoricalPalette] ?? CATEGORICAL_PALETTES.twoTone;
        fill = f.sustained_growth === 1 ? pal[0] : pal[1];
        strokeColor = '#00000033';
      } else if (NUMERIC_COLOR_MODES.includes(colorBy)) {
        // continuous overlay — compute normalization using localColorRange
        const val = Number((f as any)[colorBy]);
        if (isFinite(val) && localColorRange) {
          const t = localColorRange.max === localColorRange.min ? 0.5 : (val - localColorRange.min) / (localColorRange.max - localColorRange.min);
          const clamped = Math.max(0, Math.min(1, t));
          // use palette-based color for fill and a slightly darker stroke so points are visible on dark bg
          fill = getContinuousColorFromPalette(clamped, continuousPalette, 0.92);
          strokeColor = getDarkerFromPalette(clamped, continuousPalette, 0.95);
        } else {
          // fallback neutral
          fill = '#7fb7ffbb';
          strokeColor = '#00000022';
        }
      } else {
        // default fallback
        fill = '#7fb7ff55';
        strokeColor = '#00000033';
      }

      // create SVG circle for this point
      const inner = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
      inner.setAttribute('cx', String(cx));
      inner.setAttribute('cy', String(cy));
      inner.setAttribute('r', String(r));
      inner.setAttribute('fill', fill);
      inner.setAttribute('stroke', strokeColor);
      inner.setAttribute('stroke-width', '0.6');

      // tooltip handlers
      const attachTooltip = (el: SVGElement) => {
        el.addEventListener('mouseenter', (_ev) => {
          if (!tooltip) return;
          tooltip.style.display = 'block';
          tooltip.innerHTML = `
            <div style="font-weight:700;color:${valueColor};margin-bottom:6px">Cluster: ${String((f as any).cluster_label ?? (f as any).clusterId ?? '')}</div>
            <div style="font-size:12px;color:#a1a1a6;margin-bottom:6px"><strong style=\"color:${valueColor}\">Early features</strong></div>
            <div style="font-size:11px;color:#a1a1a6;line-height:1.4;margin-bottom:8px">
              ${displayLabel('early_scale')}: ${fmt(Number((f as any).early_scale), 2)}<br/>
              ${displayLabel('early_growth_slope')}: ${fmt(Number((f as any).early_growth_slope), 2)}<br/>
              ${displayLabel('early_acceleration')}: ${fmt(Number((f as any).early_acceleration), 2)}<br/>
              ${displayLabel('early_volatility')}: ${fmt(Number((f as any).early_volatility), 2)}<br/>
              ${displayLabel('early_quality_z')}: ${fmt(Number((f as any).early_quality_z), 2)}
            </div>
          `;
        });
        el.addEventListener('mousemove', (ev) => {
          if (!tooltip) return;
          const rect = svg.getBoundingClientRect();
          tooltip.style.left = `${ev.clientX - rect.left + 12}px`;
          tooltip.style.top = `${ev.clientY - rect.top + 12}px`;
        });
        el.addEventListener('mouseleave', () => {
          if (!tooltip) return;
          tooltip.style.display = 'none';
        });
      };

      // click selects cluster for Cluster Inspector
      inner.style.cursor = 'pointer';
      inner.addEventListener('click', () => setSelectedCluster(f));
      svg.appendChild(inner);
      attachTooltip(inner);
    });

    // Linear trend line for H1, H2 and H3 lenses — simple OLS fit, drawn above points
    if ((activeTab === 'h1_momentum' || activeTab === 'h2_scale' || activeTab === 'h3_quality_trap') && isFinite(lr.slope) && isFinite(lr.intercept)) {
      // clamp trend line endpoints to the visible plot area
      const tlX1 = xmin;
      const tlX2 = xmax;
      const tlY1 = lr.slope * tlX1 + lr.intercept;
      const tlY2 = lr.slope * tlX2 + lr.intercept;
      const trendLine = document.createElementNS('http://www.w3.org/2000/svg', 'line');
      trendLine.setAttribute('x1', String(normX(tlX1)));
      trendLine.setAttribute('y1', String(Math.max(pad, Math.min(H - pad, normY(tlY1)))));
      trendLine.setAttribute('x2', String(normX(tlX2)));
      trendLine.setAttribute('y2', String(Math.max(pad, Math.min(H - pad, normY(tlY2)))));
      trendLine.setAttribute('stroke', '#7878a8');
      trendLine.setAttribute('stroke-width', '1.5');
      trendLine.setAttribute('opacity', '0.70');
      svg.appendChild(trendLine);
    }

    // axis labels (use friendly labels)
    // Axis title labels (larger, sentence-case, sans-serif)
    const axisLabel = (text: string, x: number, y: number, rotate = 0, anchor = 'middle') => {
      const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
      if (rotate !== 0) {
        t.setAttribute('transform', `rotate(${rotate} ${x} ${y})`);
      }
      t.setAttribute('x', String(x));
      t.setAttribute('y', String(y));
      t.setAttribute('fill', valueColor);
      t.setAttribute('font-size', '13');
      t.setAttribute('font-family', sansFont);
      t.setAttribute('font-weight', '600');
      t.setAttribute('text-anchor', anchor);
      t.textContent = text;
      svg.appendChild(t);
    };

    // X axis title: centered below axis
    axisLabel(displayLabel(xKey), W / 2, H - pad + 36, 0, 'middle');
    // Y axis title: rotated vertically
    axisLabel(displayLabel(yKey), pad - 44, H / 2, -90, 'middle');

  }, [features, xKey, yKey, colorBy, pointSize, activeTab, continuousPalette, categoricalPalette]);

  // Compute pair summary and correlation matrix for Free Exploration (computed per render)
  const currentPairValues = features
    .map((f) => ({ x: Number((f as any)[xKey] ?? NaN), y: Number((f as any)[yKey] ?? NaN) }))
    .filter((p) => isFinite(p.x) && isFinite(p.y));

  const pairXs = currentPairValues.map((p) => p.x);
  const pairYs = currentPairValues.map((p) => p.y);
  const pairCorr = isFinite(pairXs[0]) && pairXs.length > 1 ? pearsonStatic(pairXs, pairYs) : NaN;
  const pairXMin = pairXs.length ? Math.min(...pairXs) : NaN;
  const pairXMax = pairXs.length ? Math.max(...pairXs) : NaN;
  const pairYMin = pairYs.length ? Math.min(...pairYs) : NaN;
  const pairYMax = pairYs.length ? Math.max(...pairYs) : NaN;
  const pairXQ1 = percentileStatic(pairXs, 0.25);
  const pairXQ3 = percentileStatic(pairXs, 0.75);
  const pairYQ1 = percentileStatic(pairYs, 0.25);
  const pairYQ3 = percentileStatic(pairYs, 0.75);
  const pairXIQR = isFinite(pairXQ1) && isFinite(pairXQ3) ? pairXQ3 - pairXQ1 : NaN;
  const pairYIQR = isFinite(pairYQ1) && isFinite(pairYQ3) ? pairYQ3 - pairYQ1 : NaN;

  // Correlation matrix for the five early engineered features
  const matrixKeys: EarlyFeatureKey[] = [
    'early_scale',
    'early_growth_slope',
    'early_acceleration',
    'early_volatility',
    'early_quality_z',
  ];

  const corrMatrix: Record<string, Record<string, number>> = {};
  for (const k1 of matrixKeys) {
    corrMatrix[k1] = {};
    for (const k2 of matrixKeys) {
      // Align by index only using rows where both are finite
      const paired: [number, number][] = features
        .map((f) => [Number((f as any)[k1]), Number((f as any)[k2])])
        .filter(([a, b]) => isFinite(a) && isFinite(b)) as [number, number][];
      const xs = paired.map((p) => p[0]);
      const ys = paired.map((p) => p[1]);
      corrMatrix[k1][k2] = xs.length > 1 ? pearsonStatic(xs, ys) : NaN;
    }
  }

  // Live correlations for compact summary strip above tabs
  const summaryCorr = (xField: string, yField: string): number => {
    const pairs = features
      .map((f) => [Number((f as any)[xField]), Number((f as any)[yField])] as [number, number])
      .filter(([a, b]) => isFinite(a) && isFinite(b));
    if (pairs.length < 2) return NaN;
    return pearsonStatic(pairs.map((p) => p[0]), pairs.map((p) => p[1]));
  };
  const h1Corr = summaryCorr('early_growth_slope', 'early_scale');
  const h2Corr = summaryCorr('early_scale', 'Y_total_impact');
  const h3Corr = summaryCorr('early_quality_z', 'Y_avg_quality');
  const corrLabel = (c: number): string =>
    !isFinite(c) ? '—' : Math.abs(c) >= 0.5 ? 'Strong positive' : Math.abs(c) >= 0.2 ? 'Moderate' : 'Weak';
  const corrLabelColor = (c: number): string =>
    !isFinite(c) ? '#BFC7D5' : Math.abs(c) >= 0.5 ? '#30D158' : Math.abs(c) >= 0.2 ? '#FFD60A' : '#BFC7D5';

  // ── Debug harness — mirrors exact WHERE filters from the phase2_features DuckDB queries ─
  type TabDebugData = { rowCount: number; corr: number; sample: Record<string, unknown>[] };
  const debugData: Record<string, TabDebugData> | null = DEBUG_ENABLED ? {
    momentum: (() => {
      const rows = features.filter(
        (f) => Number.isFinite(f.early_growth_slope) && Number.isFinite(f.early_scale) && Number.isFinite(f.sustained_growth),
      );
      return {
        rowCount: rows.length,
        corr: rows.length > 1 ? pearsonStatic(rows.map((f) => f.early_growth_slope), rows.map((f) => f.early_scale)) : NaN,
        sample: rows.slice(0, 3).map((r) => ({ cluster_label: (getClusterDisplayLabel(r) ?? (r as any).cluster_label ?? ''), early_growth_slope: r.early_growth_slope, early_scale: r.early_scale, sustained_growth: r.sustained_growth })),
      };
    })(),
    scale: (() => {
      const rows = features.filter((f) => Number.isFinite(f.early_scale) && Number.isFinite((f as any).Y_total_impact));
      return {
        rowCount: rows.length,
        corr: rows.length > 1 ? pearsonStatic(rows.map((f) => f.early_scale), rows.map((f) => (f as any).Y_total_impact as number)) : NaN,
        sample: rows.slice(0, 3).map((r) => ({ cluster_label: (getClusterDisplayLabel(r) ?? (r as any).cluster_label ?? ''), early_scale: r.early_scale, Y_total_impact: (r as any).Y_total_impact })),
      };
    })(),
    quality: (() => {
      const rows = features.filter((f) => Number.isFinite(f.early_quality_z) && Number.isFinite((f as any).Y_avg_quality));
      return {
        rowCount: rows.length,
        corr: rows.length > 1 ? pearsonStatic(rows.map((f) => f.early_quality_z), rows.map((f) => (f as any).Y_avg_quality as number)) : NaN,
        sample: rows.slice(0, 3).map((r) => ({ cluster_label: (getClusterDisplayLabel(r) ?? (r as any).cluster_label ?? ''), early_quality_z: r.early_quality_z, Y_avg_quality: (r as any).Y_avg_quality })),
      };
    })(),
  } : null;

  // Active tab config (raw keys) and derived display strings for the side panel
  const activeCfg = TAB_CONFIG[activeTab] ?? { x: xKey, y: yKey, color: colorBy, title: '' };
  const mapping = activeCfg
    ? activeCfg.x === 'early_quality_z' && activeCfg.color === 'Y_avg_quality'
      ? `Predictors: ${displayLabel(activeCfg.x)} and growth metrics (${displayLabel('early_growth_slope')}) → Target: ${displayLabel(activeCfg.color)}`
      : `Predictor: ${displayLabel(activeCfg.x)} → Target: ${displayLabel(activeCfg.color)}`
    : '';
 

  // legend palette for categorical overlays (keeps legend colors in sync with plotted points)
  const legendPalette = CATEGORICAL_PALETTES[categoricalPalette] ?? CATEGORICAL_PALETTES.twoTone;
  const showLegend = activeTab !== 'free' && colorBy === 'sustained_growth';

  return (
    <div
      id="phase2-feature-dashboard"
      style={{
        background: '#0b0b0d',
        padding: '32px 24px 40px',
        minHeight: 'calc(100vh - 52px)',
        display: 'flex',
        alignItems: 'center',
      }}
    >
      <div style={{ maxWidth: '1200px', margin: '0 auto', width: '100%' }}>

        {/* ── Header ────────────────────────────────────────────────────────── */}
        <p
          style={{
            fontSize: 11,
            letterSpacing: '0.3em',
            textTransform: 'uppercase',
            color: '#BFC7D5',
            marginBottom: 6,
          }}
        >
          PHASE 2 · GUIDED SIGNAL EXPLORATION
        </p>
        <h2
          style={{
            fontSize: 'clamp(1.6rem, 3.5vw, 2.2rem)',
            fontWeight: 600,
            letterSpacing: '-0.02em',
            color: '#f5f5f7',
            marginBottom: 4,
          }}
        >
          Visual intuition from early signals{' '}
          <span style={{ fontSize: '0.55em', fontWeight: 400, color: '#BFC7D5', letterSpacing: '0.01em', verticalAlign: 'middle' }}>
            (Anchor 1976)
          </span>
        </h2>
        <p
          style={{
            fontSize: 13,
            color: '#C7CFDB',
            marginBottom: 8,
            maxWidth: 760,
            lineHeight: 1.45,
          }}
        >
          Selected views of early-stage features to inspect possible relationships with long-term growth before formal driver testing.
        </p>

        {/* ── Compact inline metadata line ─────────────────────────────────── */}
        <p style={{ fontSize: 12, color: '#BFC7D5', marginBottom: 16, letterSpacing: '0.01em' }}>
          <span style={{ color: '#BFC7D5' }}>{totalClusters} clusters</span>
          <span style={{ margin: '0 8px', color: '#3a3a3c' }}>·</span>
          <span style={{ color: '#BFC7D5' }}>Relative Years 0–2</span>
          <span style={{ margin: '0 8px', color: '#3a3a3c' }}>·</span>
          <span style={{ color: '#BFC7D5' }}>{longTermCount} sustained-growth clusters</span>
        </p>

        {/* ── Hypothesis summary strip ─────────────────────────────────── */}
        <div style={{ display: 'flex', gap: 8, marginBottom: 12, flexWrap: 'wrap' }}>
          {([
            { label: 'H1 Growth vs survival', corr: h1Corr },
            { label: 'H2 Scale vs impact', corr: h2Corr },
            { label: 'H3 Quality vs future quality', corr: h3Corr },
          ] as { label: string; corr: number }[]).map(({ label, corr }) => (
            <div
              key={label}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                background: '#1a1a1c',
                border: '1px solid #2a2a2c',
                borderRadius: 999,
                padding: '4px 12px',
                fontSize: 12,
              }}
            >
              <span style={{ color: '#E6EBF2', fontWeight: 600 }}>{label}</span>
              <span style={{ color: '#6e6e73' }}>·</span>
              <span style={{ color: corrLabelColor(corr) }}>{corrLabel(corr)}</span>
              {isFinite(corr) && (
                <span style={{ color: '#6e6e73', fontSize: 11 }}>r = {fmt(corr, 2)}</span>
              )}
            </div>
          ))}
        </div>

        {/* Tabs directly below metadata line */}

        {/* ── Grouped tab bar ─────────────────────────────────────────────── */}
        <div style={{ marginBottom: 12, display: 'flex', gap: 6, alignItems: 'center', flexWrap: 'wrap' }}>
          {/* Group 1 — Guided Signals: H1 H2 H3 */}
          {[
            { id: 'h1_momentum', label: 'Growth vs survival' },
            { id: 'h2_scale', label: 'Scale vs impact' },
            { id: 'h3_quality_trap', label: 'Quality vs future quality' },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              style={{
                background: activeTab === t.id ? '#2997FF' : 'transparent',
                color: activeTab === t.id ? '#fff' : '#C7CFDB',
                border: '1px solid #2a2a2c',
                padding: '8px 14px',
                borderRadius: 999,
                cursor: 'pointer',
                fontSize: 13,
              }}
            >
              {t.label}
            </button>
          ))}
          {/* Divider */}
          <span style={{ width: 1, height: 20, background: '#2a2a2c', margin: '0 6px', flexShrink: 0 }} />
          {/* Group 2 — Supporting */}
          <button
            onClick={() => setActiveTab('feature_correlation')}
            style={{
              background: activeTab === 'feature_correlation' ? '#2997FF' : 'transparent',
              color: activeTab === 'feature_correlation' ? '#fff' : '#C7CFDB',
              border: '1px solid #2a2a2c',
              padding: '8px 14px',
              borderRadius: 999,
              cursor: 'pointer',
              fontSize: 13,
            }}
          >
            Predictor Relationships
          </button>
          {/* Divider */}
          <span style={{ width: 1, height: 20, background: '#2a2a2c', margin: '0 6px', flexShrink: 0 }} />
          {/* Group 3 — Exploration */}
          <button
            onClick={() => setActiveTab('free')}
            style={{
              background: activeTab === 'free' ? '#2997FF' : 'transparent',
              color: activeTab === 'free' ? '#fff' : '#C7CFDB',
              border: '1px solid #2a2a2c',
              padding: '8px 14px',
              borderRadius: 999,
              cursor: 'pointer',
              fontSize: 13,
            }}
          >
            Explore
          </button>
          {/* Debug toggle — dev only */}
          {DEBUG_ENABLED && (
            <>
              <span style={{ width: 1, height: 20, background: '#2a2a2c', margin: '0 6px', flexShrink: 0 }} />
              <button
                onClick={() => setShowDebug((v) => !v)}
                style={{
                  background: showDebug ? '#1a1a00' : 'transparent',
                  color: showDebug ? '#FFD60A' : '#6e6e73',
                  border: `1px solid ${showDebug ? '#FFD60A44' : '#2a2a2c'}`,
                  padding: '8px 14px', borderRadius: 999, cursor: 'pointer', fontSize: 13,
                }}
              >
                {showDebug ? 'Hide debug' : 'Debug'}
              </button>
            </>
          )}
        </div>

        <div style={{ display: 'grid', gridTemplateColumns: '1fr 360px', gap: 16, marginBottom: 16 }}>
          {/* Main content card (left) — scatterplot or feature correlation heatmap */}
          <div style={{ background: cardBg, border: cardBorder, borderRadius: cardRadius, padding: '8px 12px 10px', minHeight: 320, display: 'flex', flexDirection: 'column', maxHeight: 'calc(100vh - 220px)', overflow: 'auto' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                    <h3 style={{ margin: 0, color: valueColor, fontSize: 15, fontWeight: 600 }}>{TAB_CONFIG[activeTab]?.title ?? 'Feature scatterplot'}</h3>
                    {activeTab === 'h1_momentum' ? (
                      <p style={{ margin: 0, fontSize: 11, color: '#BFC7D5' }}>Early growth rate colored by sustained growth, with early scale shown as context &nbsp;&middot;&nbsp; <span style={{ color: '#6e6e73' }}>trend line = OLS fit</span></p>
                    ) : activeTab === 'h2_scale' ? (
                      <p style={{ margin: 0, fontSize: 11, color: '#BFC7D5' }}>Early scale vs long-term total impact &nbsp;&middot;&nbsp; <span style={{ color: '#6e6e73' }}>trend line = OLS fit</span></p>
                    ) : activeTab === 'h3_quality_trap' ? (
                      <p style={{ margin: 0, fontSize: 11, color: '#BFC7D5' }}>Early quality vs long-term average quality &nbsp;&middot;&nbsp; <span style={{ color: '#6e6e73' }}>trend line = OLS fit</span></p>
                    ) : (activeTab === 'free' || activeTab === 'feature_correlation') && (
                      <p style={{ margin: 0, fontSize: 11, color: '#BFC7D5' }}>{activeTab === 'free' ? 'Choose axes to explore relationships.' : 'Pairwise correlations among early predictors.'}</p>
                    )}
              </div>

              {/* legend removed from chart header to reclaim space; moved to right panel for H1 */}

              {/* Axis selects only visible in Free Exploration */}
              <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                <label style={{ fontSize: 11, color: '#a1a1a6' }}>X</label>
                <select
                  id="scatter-x"
                  value={xKey}
                  onChange={(e) => {
                    const newX = e.target.value;
                    if (newX === yKey) {
                      setYKey('early_quality_z');
                    }
                    setXKey(newX);
                  }}
                  style={{ background: '#0f0f10', color: valueColor, border: '1px solid #2a2a2c', borderRadius: 8, padding: '4px 6px', display: activeTab === 'free' ? 'inline-block' : 'none' }}
                >
                  {scatterKeys.map((k) => (
                    <option key={k} value={k}>{displayLabel(k)}</option>
                  ))}
                </select>
                <label style={{ fontSize: 11, color: '#a1a1a6', display: activeTab === 'free' ? 'inline-block' : 'none' }}>Y</label>
                <select
                  id="scatter-y"
                  value={yKey}
                  onChange={(e) => {
                    const newY = e.target.value;
                    if (newY === xKey) {
                      setYKey('early_quality_z');
                      return;
                    }
                    setYKey(newY);
                  }}
                  style={{ background: '#0f0f10', color: valueColor, border: '1px solid #2a2a2c', borderRadius: 8, padding: '4px 6px', display: activeTab === 'free' ? 'inline-block' : 'none' }}
                >
                  {scatterKeys.map((k) => (
                    <option key={k} value={k}>{displayLabel(k)}</option>
                  ))}
                </select>
              </div>
            </div>

            <div style={{ flex: 1, position: 'relative', maxHeight: 'calc(100vh - 320px)', overflow: 'hidden' }}>
              {activeTab === 'feature_correlation' ? (
                <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', gap: 12 }}>
                  <div style={{ overflow: 'auto', background: '#0b0b0d', padding: 12, borderRadius: 8 }}>
                    <table style={{ borderCollapse: 'collapse', width: '100%', minWidth: 420 }}>
                      <thead>
                        <tr>
                          <th style={{ padding: 10, color: '#a1a1a6', textAlign: 'left' }}></th>
                          {matrixKeys.map((k) => (
                            <th key={k} style={{ padding: 10, color: '#a1a1a6', textAlign: 'center' }}>{displayLabel(k)}</th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {matrixKeys.map((r) => (
                          <tr key={r}>
                            <td style={{ padding: 10, color: '#a1a1a6', fontWeight: 600 }}>{displayLabel(r)}</td>
                            {matrixKeys.map((c) => {
                              const v = corrMatrix[r][c];
                              const vv = isFinite(v) ? v : 0;
                              // diverging color: negative -> warm, positive -> cool
                              const intensity = Math.min(1, Math.abs(vv));
                              const posColor = `rgba(122,208,230,${0.09 + 0.6 * intensity})`;
                              const negColor = `rgba(255,160,107,${0.09 + 0.6 * intensity})`;
                              const bg = isFinite(v) ? (vv >= 0 ? posColor : negColor) : 'transparent';
                              return (
                                <td key={c} style={{ padding: 10, color: '#f5f5f7', textAlign: 'center', background: bg, border: '1px solid #161618' }}>{isFinite(v) ? fmt(v, 2) : '—'}</td>
                              );
                            })}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <div style={{ position: 'relative', width: '100%', height: 0, paddingBottom: '60%', display: 'block' }}>
                  <svg ref={svgRef} id="phase2-scatter" viewBox="0 0 800 480" preserveAspectRatio="xMidYMid meet" style={{ position: 'absolute', top: 0, left: 0, width: '100%', height: '100%', display: 'block' }} />
                  <div ref={tooltipRef} id="phase2-scatter-tooltip" style={{ position: 'absolute', pointerEvents: 'none', display: 'none', background: '#111113', border: '1px solid #2a2a2c', color: valueColor, padding: '6px 8px', borderRadius: 6, fontSize: 12 }} />
                </div>
              )}
            </div>
          </div>

          {/* Right panel: Insight panel or Free Exploration controls + Cluster Inspector */}
          <div style={{ background: '#141416', border: cardBorder, borderRadius: cardRadius, padding: 14 }}>
            {/* Feature Correlation interpretation (dedicated tab) */}
            {activeTab === 'feature_correlation' ? (
              <div>
                <p style={{ fontSize: 10, color: labelColor, textTransform: 'uppercase', marginBottom: 10 }}>Predictor Relationships</p>
                <h4 style={{ margin: 0, color: valueColor, fontSize: 15 }}>Early predictor relationships</h4>
                <p style={{ marginTop: 8, color: '#a1a1a6', fontSize: 13 }}>This tab evaluates predictor-to-predictor relationships, not predictor-to-target hypothesis tests.</p>
                <div style={{ marginTop: 12, padding: '10px', background: '#0f0f10', borderRadius: 8 }}>
                  <ul style={{ margin: 0, paddingLeft: 18, color: '#a1a1a6' }}>
                    <li style={{ marginBottom: 6 }}>{displayLabel('early_growth_slope')} and {displayLabel('early_acceleration')} are strongly negatively correlated.</li>
                    <li style={{ marginBottom: 6 }}>{displayLabel('early_quality_z')} is mostly weakly related to the growth metrics.</li>
                    <li style={{ marginBottom: 6 }}>{displayLabel('early_scale')} has only modest relationships to the other predictors.</li>
                  </ul>
                </div>
              </div>
            ) : (
              selectedCluster ? (
              <div>
                <p style={{ fontSize: 10, color: labelColor, textTransform: 'uppercase', marginBottom: 10 }}>Cluster Inspector</p>
                <div style={{ marginBottom: 8 }}> 
                  {/* Prefer human-readable label fields when present; show numeric ID as secondary metadata */}
                  {getClusterDisplayLabel(selectedCluster) ? (
                    <div>
                      <div style={{ marginBottom: 6 }}>
                        <span style={{ fontSize: 12, color: '#a1a1a6', marginRight: 8 }}>Cluster:</span>
                        <strong style={{ color: valueColor, fontSize: 14 }}>{String(getClusterDisplayLabel(selectedCluster))}</strong>
                      </div>
                      <div>
                        <span style={{ fontSize: 11, color: '#a1a1a6', marginRight: 8 }}>ID:</span>
                        <strong style={{ color: '#a1a1a6', fontSize: 12 }}>{String((selectedCluster as any).cluster_label ?? (selectedCluster as any).clusterId ?? '—')}</strong>
                      </div>
                    </div>
                  ) : (
                    <div>
                      {/* Fallback: no human-readable label available yet. Show cluster number and a short TODO note. */}
                      <div style={{ marginBottom: 6 }}>
                        <strong style={{ color: valueColor, fontSize: 14 }}>{`Cluster ${String((selectedCluster as any).cluster_label ?? (selectedCluster as any).clusterId ?? '—')}`}</strong>
                      </div>
                      <div>
                        <span style={{ fontSize: 10, color: '#a1a1a6' }}>TODO: display <code>cluster_name</code> once mapping table is joined</span>
                      </div>
                    </div>
                  )}
                </div>
                <div style={{ marginTop: 6, display: 'flex', flexDirection: 'column', gap: 8 }}>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#a1a1a6' }}><span>{displayLabel('early_scale')}</span><strong style={{ color: valueColor }}>{fmt(Number((selectedCluster as any).early_scale), 3)}</strong></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#a1a1a6' }}><span>{displayLabel('early_growth_slope')}</span><strong style={{ color: valueColor }}>{fmt(Number((selectedCluster as any).early_growth_slope), 3)}</strong></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#a1a1a6' }}><span>{displayLabel('early_acceleration')}</span><strong style={{ color: valueColor }}>{fmt(Number((selectedCluster as any).early_acceleration), 3)}</strong></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#a1a1a6' }}><span>{displayLabel('early_volatility')}</span><strong style={{ color: valueColor }}>{fmt(Number((selectedCluster as any).early_volatility), 3)}</strong></div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#a1a1a6' }}><span>{displayLabel('early_quality_z')}</span><strong style={{ color: valueColor }}>{fmt(Number((selectedCluster as any).early_quality_z), 3)}</strong></div>
                  <div style={{ height: 8 }} />
                  <div style={{ display: 'flex', justifyContent: 'space-between', color: '#a1a1a6' }}><span>Long-term growth</span><strong style={{ color: valueColor }}>{(selectedCluster as any).sustained_growth === 1 ? 'Yes' : 'No'}</strong></div>
                  {activeTab === 'free' && (
                    <>
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: '#a1a1a6' }}><span>Long-term Total Impact</span><strong style={{ color: valueColor }}>{fmt(Number((selectedCluster as any).Y_total_impact), 3)}</strong></div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', color: '#a1a1a6' }}><span>Long-term Average Quality</span><strong style={{ color: valueColor }}>{fmt(Number((selectedCluster as any).Y_avg_quality), 3)}</strong></div>
                    </>
                  )}
                </div>
                <div style={{ marginTop: 12 }}>
                  <button onClick={() => setSelectedCluster(null)} style={{ background: '#2a2a2c', color: '#a1a1a6', border: 'none', borderRadius: 8, padding: '8px 10px', cursor: 'pointer' }}>Close inspector</button>
                </div>
              </div>
              ) : (
              // show hypothesis panel for guided tabs, or controls for free exploration
              activeTab !== 'free' ? (
                <div>
                  {/* Hypothesis label pill + predictor→target monospace definition */}
                  <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
                    <div style={{ background: '#1a1a2e', border: '1px solid #2997FF33', borderRadius: 6, padding: '3px 9px' }}>
                      <span style={{ fontSize: 11, fontWeight: 700, color: '#2997FF', letterSpacing: '0.06em' }}>
                        {TAB_CONFIG[activeTab].id ?? ''}
                      </span>
                    </div>
                    <span style={{ fontSize: 13, fontWeight: 600, color: valueColor }}>{TAB_CONFIG[activeTab].title}</span>
                  </div>
                  <div style={{ fontSize: 11, color: '#BFC7D5', marginBottom: 12, fontFamily: "'SF Mono','JetBrains Mono',monospace" }}>
                    {activeTab === 'h1_momentum' && 'early_growth_slope → sustained_growth (logit)'}
                    {activeTab === 'h2_scale' && 'early_scale → Y_total_impact (OLS)'}
                    {activeTab === 'h3_quality_trap' && 'early_quality_z → Y_avg_quality (OLS)'}
                  </div>

                  {/* Legend (driven from palette to stay in sync with plotted points) */}
                  {showLegend && (
                    <div style={{ display: 'flex', gap: 10, alignItems: 'center', marginBottom: 8 }}>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <span style={{ width: 8, height: 8, background: legendPalette[0], borderRadius: '50%', display: 'inline-block' }} />
                        <span style={{ color: '#6e6e73', fontSize: 12 }}>Sustained</span>
                      </div>
                      <div style={{ display: 'flex', gap: 6, alignItems: 'center' }}>
                        <span style={{ width: 8, height: 8, background: legendPalette[1], borderRadius: '50%', display: 'inline-block' }} />
                        <span style={{ color: '#6e6e73', fontSize: 12 }}>Short-lived</span>
                      </div>
                    </div>
                  )}

                  {/* Supporting statistics moved above relationship for priority */}
                  <div style={{ marginTop: 0, paddingTop: 0, borderTop: 'none' }}>
                    <p style={{ fontSize: 10, color: labelColor, textTransform: 'uppercase', marginBottom: 6 }}>Supporting statistics</p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, color: '#C7CFDB', fontSize: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>Correlation</span>
                        <strong style={{ color: valueColor }}>{relStats.corr !== null ? fmt(relStats.corr, 2) : '—'}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>{activeTab === 'h1_momentum' ? 'Predictor IQR (Early Growth Rate)' : activeTab === 'h2_scale' ? 'Predictor IQR (Early Scale)' : 'Predictor IQR (Early Quality (Z-score))'}</span>
                        <strong style={{ color: valueColor }}>{relStats.x_iqr !== null ? fmt(relStats.x_iqr, 2) : '—'}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                        <span>{activeTab === 'h1_momentum' ? 'Context IQR (Early Scale)' : activeTab === 'h2_scale' ? 'Target IQR (Long-term Total Impact)' : 'Target IQR (Long-term Average Quality)'}</span>
                        <strong style={{ color: valueColor }}>{relStats.y_iqr !== null ? fmt(relStats.y_iqr, 2) : '—'}</strong>
                      </div>
                    </div>
                  </div>

                  {/* Relationship under inspection follows stats */}
                  <div style={{ marginTop: 10 }}>
                    <div style={{ padding: '8px 10px', background: '#0f0f10', borderRadius: 8 }}>
                      <div style={{ color: '#BFC7D5', fontSize: 11, marginBottom: 3 }}>Relationship under inspection</div>
                      <div style={{ color: valueColor, fontWeight: 600, fontSize: 13 }}>
                        {activeTab === 'h1_momentum' ? (
                          'How early growth rate relates to sustained growth, with early scale shown as context.'
                        ) : activeTab === 'h2_scale' ? (
                          'How early scale relates to long-term total impact.'
                        ) : activeTab === 'h3_quality_trap' ? (
                          'How early quality relates to long-term average quality.'
                        ) : (
                          mapping
                        )}
                      </div>
                    </div>
                  </div>

                  <div style={{ marginTop: 10 }}>
                    <p style={{ fontSize: 10, color: labelColor, textTransform: 'uppercase', marginBottom: 6 }}>What the chart suggests</p>
                    <div style={{ color: '#C7CFDB', fontSize: 12, lineHeight: 1.45 }}>
                      {activeTab === 'h1_momentum' ? (
                        relStats.corr !== null && relStats.corr >= 0.5
                          ? 'Early growth rate shows a strong positive relationship with sustained growth.'
                          : relStats.corr !== null && relStats.corr >= 0.2
                            ? 'Early growth rate shows a moderate positive relationship with sustained growth.'
                            : 'Clusters with sustained and short-lived outcomes appear substantially mixed, so early growth rate alone does not clearly separate the two groups.'
                      ) : activeTab === 'h2_scale' ? (
                        relStats.corr !== null && relStats.corr >= 0.5
                          ? 'Early scale shows a strong positive relationship with long-term total impact.'
                          : relStats.corr !== null && relStats.corr >= 0.2
                            ? 'Early scale shows a moderate positive relationship with long-term total impact.'
                            : 'Early scale shows a weak relationship with long-term total impact.'
                      ) : activeTab === 'h3_quality_trap' ? (
                        relStats.corr !== null && relStats.corr >= 0.5
                          ? 'Early quality shows a strong positive relationship with long-term average quality.'
                          : relStats.corr !== null && relStats.corr >= 0.2
                            ? 'Early quality shows a moderate positive relationship with long-term average quality.'
                            : 'Early quality shows a weak relationship with long-term average quality.'
                      ) : (
                        'Clusters high on the predictor axis that also carry the target color suggest association. Diverging patterns indicate competing dynamics.'
                      )}
                    </div>
                  </div>
                  {/* Removed trimmed-view language — guided lenses may still focus visuals, but text must not imply axis clipping */}
                </div>
              ) : (
                <div>
                  <p style={{ fontSize: 10, color: labelColor, textTransform: 'uppercase', marginBottom: 10 }}>Explore Relationships</p>
                  <div>
                    <label style={{ fontSize: 12, color: '#a1a1a6' }}>Color</label>
                    <select
                      id="scatter-colorby"
                      value={colorBy}
                      onChange={(e) => setColorBy(e.target.value)}
                      style={{ width: '100%', marginTop: 6, background: '#0f0f10', color: valueColor, border: '1px solid #2a2a2c', borderRadius: 8, padding: '6px 8px' }}
                    >
                      {/* Only downstream outcomes allowed as color overlays in Free Exploration */}
                      <option value="sustained_growth">{displayLabel('sustained_growth')}</option>
                      <option value="Y_total_impact">{displayLabel('Y_total_impact')}</option>
                      <option value="Y_avg_quality">{displayLabel('Y_avg_quality')}</option>
                    </select>

                    <div style={{ marginTop: 10 }}>
                      {colorBy === 'sustained_growth' ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                            <div style={{ fontSize: 11, color: '#a1a1a6' }}>Palette</div>
                            <select value={categoricalPalette} onChange={(e) => setCategoricalPalette(e.target.value)} style={{ background: '#0f0f10', color: valueColor, border: '1px solid #2a2a2c', borderRadius: 6, padding: '4px 6px' }}>
                              {Object.keys(CATEGORICAL_PALETTES).map((p) => (
                                <option key={p} value={p}>{p}</option>
                              ))}
                            </select>
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                              <span style={{ width: 12, height: 12, background: (CATEGORICAL_PALETTES[categoricalPalette] ?? CATEGORICAL_PALETTES.twoTone)[0], borderRadius: 3, display: 'inline-block' }} />
                              <span style={{ color: '#a1a1a6', fontSize: 12 }}>{displayLabel('sustained_growth')}</span>
                            </div>
                            <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                              <span style={{ width: 12, height: 12, background: (CATEGORICAL_PALETTES[categoricalPalette] ?? CATEGORICAL_PALETTES.twoTone)[1], borderRadius: 3, display: 'inline-block' }} />
                              <span style={{ color: '#a1a1a6', fontSize: 12 }}>Short-lived / tapered</span>
                            </div>
                          </div>
                        </div>
                      ) : NUMERIC_COLOR_MODES.includes(colorBy) ? (
                        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                          <div style={{ fontSize: 12, color: '#a1a1a6' }}>{displayLabel(colorBy)}</div>
                          <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                            <div style={{ fontSize: 11, color: '#a1a1a6' }}>Palette</div>
                            <select value={continuousPalette} onChange={(e) => setContinuousPalette(e.target.value)} style={{ background: '#0f0f10', color: valueColor, border: '1px solid #2a2a2c', borderRadius: 6, padding: '4px 6px' }}>
                              {Object.keys(CONTINUOUS_PALETTES).map((p) => (
                                <option key={p} value={p}>{p}</option>
                              ))}
                            </select>
                          </div>
                          <div style={{ height: 12, borderRadius: 6, background: `linear-gradient(90deg, ${(CONTINUOUS_PALETTES[continuousPalette] ?? CONTINUOUS_PALETTES.blueGreen).join(', ')})` }} />
                          <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#a1a1a6' }}>
                            <span>{colorRange ? fmt(colorRange.min, 3) : '—'}</span>
                            <span>{colorRange ? fmt(colorRange.max, 3) : '—'}</span>
                          </div>
                        </div>
                      ) : (
                        <div style={{ fontSize: 12, color: '#a1a1a6' }}>Color = higher value → stronger hue</div>
                      )}
                    </div>

                    {/* Pair summary */}
                    <div style={{ marginTop: 12, padding: '10px', background: '#0f0f10', borderRadius: 8 }}>
                      <div style={{ color: '#a1a1a6', fontSize: 12, marginBottom: 8, fontWeight: 600 }}>Pair summary</div>
                      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, color: '#a1a1a6', fontSize: 12 }}>
                        <div>Correlation</div>
                        <div style={{ color: valueColor, fontWeight: 700 }}>{isFinite(pairCorr) ? fmt(pairCorr, 2) : '—'}</div>
                        <div>X IQR</div>
                        <div style={{ color: valueColor, fontWeight: 700 }}>{isFinite(pairXIQR) ? fmt(pairXIQR, 2) : '—'}</div>
                        <div>Y IQR</div>
                        <div style={{ color: valueColor, fontWeight: 700 }}>{isFinite(pairYIQR) ? fmt(pairYIQR, 2) : '—'}</div>
                        <div>X min / max</div>
                        <div style={{ color: valueColor, fontWeight: 700 }}>{isFinite(pairXMin) ? `${fmt(pairXMin, 2)} / ${fmt(pairXMax, 2)}` : '—'}</div>
                        <div>Y min / max</div>
                        <div style={{ color: valueColor, fontWeight: 700 }}>{isFinite(pairYMin) ? `${fmt(pairYMin, 2)} / ${fmt(pairYMax, 2)}` : '—'}</div>
                      </div>
                    </div>

                    {/* Size slider */}
                    <div style={{ marginTop: 12 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 }}>
                        <label style={{ fontSize: 12, color: '#a1a1a6' }}>Point size</label>
                        <span style={{ fontSize: 11, color: '#6e6e73' }}>{pointSize}</span>
                      </div>
                      <input
                        type="range"
                        min={3}
                        max={12}
                        step={1}
                        value={pointSize}
                        onChange={(e) => setPointSize(Number(e.target.value))}
                        style={{ width: '100%' }}
                      />
                    </div>

                    {/* Reset */}
                    <div style={{ marginTop: 10 }}>
                      <button
                        onClick={() => {
                          setPointSize(5);
                          setXKey('early_scale');
                          setYKey('early_quality_z');
                          setColorBy('sustained_growth');
                        }}
                        style={{ background: '#2997FF', color: '#fff', border: 'none', borderRadius: 8, padding: '8px 10px', cursor: 'pointer', fontSize: 12 }}
                      >
                        Reset view
                      </button>
                    </div>
                  </div>
                </div>
              )
              )
            )}

            {/* Feature correlation matrix moved to dedicated tab */}
          </div>
        </div>

        {/* ── Developer debug panel ─────────────────────────────────────────────── */}
        {DEBUG_ENABLED && showDebug && debugData && (
          <div style={{ marginTop: 24, background: '#0a0a08', border: '1px solid #FFD60A33', borderRadius: 12, padding: 16 }}>
            <p style={{ fontSize: 10, color: '#FFD60A', textTransform: 'uppercase', letterSpacing: '0.1em', marginBottom: 12, fontWeight: 700 }}>
              Dev — Query test harness (mirrors phase2_features DuckDB queries)
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 12 }}>
              {(['momentum', 'scale', 'quality'] as const).map((tab) => {
                const d = debugData[tab];
                const tabLabel = tab === 'momentum' ? 'H1 Momentum' : tab === 'scale' ? 'H2 Scale' : 'H3 Quality';
                const sqlHint = tab === 'momentum'
                  ? 'early_growth_slope, early_scale, sustained_growth WHERE NOT NULL'
                  : tab === 'scale'
                  ? 'early_scale, Y_total_impact WHERE NOT NULL'
                  : 'early_quality_z, Y_avg_quality WHERE NOT NULL';
                return (
                  <div key={tab} style={{ background: '#111113', border: '1px solid #2a2a2c', borderRadius: 8, padding: 12 }}>
                    <div style={{ fontSize: 11, fontWeight: 700, color: '#FFD60A', marginBottom: 8 }}>{tabLabel}</div>
                    <div style={{ fontSize: 11, color: '#6e6e73', marginBottom: 8, fontFamily: "'SF Mono','JetBrains Mono',monospace" }}>{sqlHint}</div>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginBottom: 10 }}>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#a1a1a6' }}>
                        <span>Row count</span>
                        <strong style={{ color: '#f5f5f7' }}>{d.rowCount}</strong>
                      </div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#a1a1a6' }}>
                        <span>Correlation</span>
                        <strong style={{ color: isFinite(d.corr) ? '#30D158' : '#a1a1a6' }}>{isFinite(d.corr) ? fmt(d.corr, 4) : '—'}</strong>
                      </div>
                    </div>
                    <div style={{ fontSize: 10, color: '#6e6e73', textTransform: 'uppercase', marginBottom: 6 }}>First 3 rows</div>
                    {d.sample.map((row, i) => (
                      <div key={i} style={{ fontSize: 10, color: '#a1a1a6', fontFamily: "'SF Mono','JetBrains Mono',monospace", marginBottom: 2, wordBreak: 'break-all' }}>
                        {JSON.stringify(row)}
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          </div>
        )}



      </div>
    </div>
  );
}
