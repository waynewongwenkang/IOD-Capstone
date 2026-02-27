'use client';

/**
 * @file GrowthSeriesChart.tsx
 * @description Inline SVG line chart for a technology cluster growth series.
 *
 * Client Component — enables hover state for year/count tooltip.
 * No external chart libraries required. Renders inline SVG for full design control.
 *
 * @module components/phases/Phase1ClusteringSummary
 *
 * @inputs  growthSeries — annual patent counts for one cluster
 *          clusterName  — used for aria-label accessibility
 * @outputs SVG line chart with hover tooltip
 */

import React, { useState, useMemo } from 'react';

import type { TechTimeSeriesPoint } from '@/types';

interface GrowthSeriesChartProps {
  growthSeries: TechTimeSeriesPoint[];
  clusterName: string;
  /** Chart height in px. Default: 160 */
  height?: number;
  /** Accent color for the line. Default: '#30d158' (Phase 1 green) */
  color?: string;
}

/**
 * GrowthSeriesChart
 *
 * Renders an annual patent count line chart as inline SVG.
 * Hover over any year to see its count in a tooltip.
 * Intentionally minimal — no axes, just a clean trend line with fill.
 *
 * @param {GrowthSeriesChartProps} props
 * @returns {JSX.Element}
 */
export default function GrowthSeriesChart({
  growthSeries,
  clusterName,
  height = 160,
  color = '#30d158',
}: GrowthSeriesChartProps) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const { points, svgWidth, svgHeight } = useMemo(() => {
    const svgW = 600;
    const svgH = height;
    const padX = 0;
    const padY = 12;
    const counts = growthSeries.map((p) => p.count);
    const maxC = Math.max(...counts, 1);
    const minC = Math.min(...counts, 0);
    const range = maxC - minC || 1;

    const pts = growthSeries.map((p, i) => ({
      x: padX + (i / Math.max(growthSeries.length - 1, 1)) * (svgW - padX * 2),
      y: padY + ((maxC - p.count) / range) * (svgH - padY * 2),
      count: p.count,
      year: p.year,
    }));

    return { points: pts, svgWidth: svgW, svgHeight: svgH };
  }, [growthSeries, height]);

  if (growthSeries.length === 0) return null;

  // Build SVG polyline path
  const linePath = points.map((p, i) => `${i === 0 ? 'M' : 'L'} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(' ');
  const fillPath =
    linePath +
    ` L ${points[points.length - 1].x.toFixed(1)} ${svgHeight} L ${points[0].x.toFixed(1)} ${svgHeight} Z`;

  const hovered = hoveredIndex !== null ? points[hoveredIndex] : null;

  return (
    <div
      role="img"
      aria-label={`Growth series chart for ${clusterName}`}
      style={{ position: 'relative', width: '100%' }}
    >
      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        preserveAspectRatio="none"
        style={{ width: '100%', height: `${height}px`, display: 'block', overflow: 'visible' }}
      >
        {/* Fill area under the line */}
        <path
          d={fillPath}
          fill={color}
          fillOpacity={0.08}
          stroke="none"
        />

        {/* Main trend line */}
        <path
          d={linePath}
          fill="none"
          stroke={color}
          strokeWidth="1.5"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Invisible wide hit-area strips for hover */}
        {points.map((p, i) => {
          const stripWidth = svgWidth / growthSeries.length;
          return (
            <rect
              key={p.year}
              x={p.x - stripWidth / 2}
              y={0}
              width={stripWidth}
              height={svgHeight}
              fill="transparent"
              onMouseEnter={() => setHoveredIndex(i)}
              onMouseLeave={() => setHoveredIndex(null)}
              style={{ cursor: 'crosshair' }}
            />
          );
        })}

        {/* Hover indicator dot */}
        {hovered && (
          <>
            <line
              x1={hovered.x}
              y1={svgHeight}
              x2={hovered.x}
              y2={hovered.y}
              stroke={color}
              strokeWidth="1"
              strokeDasharray="3 3"
              strokeOpacity={0.5}
            />
            <circle cx={hovered.x} cy={hovered.y} r={4} fill={color} stroke="#000" strokeWidth="1.5" />
          </>
        )}
      </svg>

      {/* Hover tooltip */}
      {hovered && (
        <div
          aria-live="polite"
          style={{
            position: 'absolute',
            bottom: '4px',
            right: '8px',
            background: '#1d1d1f',
            border: '1px solid #3a3a3c',
            borderRadius: '8px',
            padding: '6px 12px',
            fontSize: '12px',
            color: '#f5f5f7',
            pointerEvents: 'none',
            whiteSpace: 'nowrap',
          }}
        >
          <span style={{ color: '#a1a1a6' }}>{hovered.year} · </span>
          <span style={{ color: color, fontWeight: 600 }}>
            {hovered.count.toLocaleString()} patents
          </span>
        </div>
      )}

      {/* X-axis year labels (first and last) */}
      <div
        aria-hidden="true"
        style={{
          display: 'flex',
          justifyContent: 'space-between',
          marginTop: '4px',
          fontSize: '11px',
          color: '#a1a1a6',
        }}
      >
        <span>{growthSeries[0]?.year}</span>
        <span>{growthSeries[growthSeries.length - 1]?.year}</span>
      </div>
    </div>
  );
}
