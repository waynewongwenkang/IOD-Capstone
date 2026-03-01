'use client';

/**
 * @file SectionNav.tsx
 * @description Fixed right-side navigation widget.
 *
 * Features:
 * - Up / Down buttons to navigate between all page sections in order.
 * - Zoom In / Zoom Out buttons to adjust page scale (70%–150%, 10% steps).
 * - Buttons are disabled (muted) when at the first or last section, or at
 *   the zoom boundary.
 * - Active section is tracked via IntersectionObserver — no manual prop
 *   threading required. Simply render <SectionNav /> once in the root layout.
 *
 * Section order is defined in SECTION_IDS. Add / reorder IDs here as the
 * page structure changes.
 *
 * @module ui
 * @inputs None — self-contained; reads the DOM directly.
 * @outputs Fixed-position JSX widget on the right side of the viewport.
 */

import React, { useCallback, useEffect, useRef, useState } from 'react';

// ─── Section order ───────────────────────────────────────────────────────────
// Must match the rendered id="" attributes on page sections, top → bottom.
const SECTION_IDS: string[] = [
  'introduction',
  'problem-statement',
  'objective',
  'dataset',
  'hypotheses',
  'timeline',
  'phase1',
  'phase2',
  'phase3',
];

// ─── Zoom configuration ──────────────────────────────────────────────────────
const ZOOM_MIN  = 0.7;
const ZOOM_MAX  = 1.5;
const ZOOM_STEP = 0.1;
const ZOOM_DEFAULT = 1.0;

// ─── Button style helpers ─────────────────────────────────────────────────────
function btnStyle(disabled: boolean): React.CSSProperties {
  return {
    width: '38px',
    height: '38px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    background: disabled ? 'rgba(30,30,32,0.6)' : 'rgba(30,30,32,0.88)',
    border: `1px solid ${disabled ? 'rgba(58,58,60,0.4)' : '#3a3a3c'}`,
    borderRadius: '10px',
    color: disabled ? '#3a3a3c' : '#a1a1a6',
    cursor: disabled ? 'default' : 'pointer',
    transition: 'background 0.2s, color 0.2s, border-color 0.2s',
    outline: 'none',
    flexShrink: 0,
  };
}

// ─── SVG icons ────────────────────────────────────────────────────────────────
const IconUp = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
    <path d="M7 11V3M3 7l4-4 4 4" stroke="currentColor" strokeWidth="1.6"
      strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const IconDown = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
    <path d="M7 3v8M3 7l4 4 4-4" stroke="currentColor" strokeWidth="1.6"
      strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);
const IconZoomIn = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
    <circle cx="6" cy="6" r="4.5" stroke="currentColor" strokeWidth="1.5" />
    <path d="M4.5 6h3M6 4.5v3M9.5 9.5l2.5 2.5" stroke="currentColor" strokeWidth="1.5"
      strokeLinecap="round" />
  </svg>
);
const IconZoomOut = () => (
  <svg width="14" height="14" viewBox="0 0 14 14" fill="none" aria-hidden>
    <circle cx="6" cy="6" r="4.5" stroke="currentColor" strokeWidth="1.5" />
    <path d="M4.5 6h3M9.5 9.5l2.5 2.5" stroke="currentColor" strokeWidth="1.5"
      strokeLinecap="round" />
  </svg>
);

// ─── Divider ─────────────────────────────────────────────────────────────────
const Divider = () => (
  <div style={{ width: '20px', height: '1px', background: '#3a3a3c', margin: '2px auto' }} />
);

// ─── Component ────────────────────────────────────────────────────────────────
/**
 * SectionNav
 *
 * Fixed right-side widget. Attach once to the root layout — no props needed.
 */
export default function SectionNav() {
  const [activeIdx, setActiveIdx]   = useState(0);
  const [zoom, setZoom]             = useState(ZOOM_DEFAULT);
  const observerRef = useRef<IntersectionObserver | null>(null);

  // ── Track visible section via IntersectionObserver ──────────────────────
  useEffect(() => {
    // Disconnect any previous observer
    observerRef.current?.disconnect();

    const handler: IntersectionObserverCallback = (entries) => {
      // Find the entry with the greatest intersection ratio that is visible
      let best: IntersectionObserverEntry | null = null;
      for (const entry of entries) {
        if (entry.isIntersecting) {
          if (!best || entry.intersectionRatio > best.intersectionRatio) {
            best = entry;
          }
        }
      }
      if (best) {
        const idx = SECTION_IDS.indexOf(best.target.id);
        if (idx !== -1) setActiveIdx(idx);
      }
    };

    observerRef.current = new IntersectionObserver(handler, {
      threshold: [0.25, 0.5],
    });

    for (const id of SECTION_IDS) {
      const el = document.getElementById(id);
      if (el) observerRef.current.observe(el);
    }

    return () => observerRef.current?.disconnect();
  }, []);

  // ── Restore zoom on mount (in case of hot reload) ───────────────────────
  useEffect(() => {
    (document.documentElement.style as unknown as Record<string, string>).zoom =
      String(ZOOM_DEFAULT);
  }, []);

  // ── Navigation ──────────────────────────────────────────────────────────
  const goUp = useCallback(() => {
    if (activeIdx <= 0) return;
    const target = SECTION_IDS[activeIdx - 1];
    document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [activeIdx]);

  const goDown = useCallback(() => {
    if (activeIdx >= SECTION_IDS.length - 1) return;
    const target = SECTION_IDS[activeIdx + 1];
    document.getElementById(target)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }, [activeIdx]);

  // ── Zoom ─────────────────────────────────────────────────────────────────
  const applyZoom = (next: number) => {
    const clamped = Math.round(next * 10) / 10; // avoid floating-point drift
    (document.documentElement.style as unknown as Record<string, string>).zoom = String(clamped);
    setZoom(clamped);
  };

  const zoomIn  = () => applyZoom(Math.min(ZOOM_MAX, zoom + ZOOM_STEP));
  const zoomOut = () => applyZoom(Math.max(ZOOM_MIN, zoom - ZOOM_STEP));

  const atTop    = activeIdx <= 0;
  const atBottom = activeIdx >= SECTION_IDS.length - 1;
  const atMaxZoom = zoom >= ZOOM_MAX - 0.001;
  const atMinZoom = zoom <= ZOOM_MIN + 0.001;

  // ── Zoom percentage label ─────────────────────────────────────────────────
  const zoomLabel = `${Math.round(zoom * 100)}%`;

  return (
    <div
      role="navigation"
      aria-label="Section and zoom controls"
      style={{
        position: 'fixed',
        right: '18px',
        top: '50%',
        transform: 'translateY(-50%)',
        zIndex: 200,
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '6px',
        padding: '10px 7px',
        background: 'rgba(17,17,19,0.72)',
        backdropFilter: 'blur(16px)',
        WebkitBackdropFilter: 'blur(16px)',
        borderRadius: '14px',
        border: '1px solid rgba(58,58,60,0.6)',
        boxShadow: '0 4px 24px rgba(0,0,0,0.5)',
      }}
    >
      {/* ── Zoom In ── */}
      <button
        onClick={zoomIn}
        disabled={atMaxZoom}
        title={`Zoom in (${zoomLabel})`}
        aria-label={`Zoom in — current ${zoomLabel}`}
        style={btnStyle(atMaxZoom)}
      >
        <IconZoomIn />
      </button>

      {/* ── Zoom label ── */}
      <span
        aria-hidden
        style={{
          fontSize: '9px',
          color: '#6e6e73',
          fontFamily: "'SF Mono','JetBrains Mono','Fira Code',monospace",
          letterSpacing: '0.02em',
          userSelect: 'none',
          lineHeight: 1,
        }}
      >
        {zoomLabel}
      </span>

      {/* ── Zoom Out ── */}
      <button
        onClick={zoomOut}
        disabled={atMinZoom}
        title={`Zoom out (${zoomLabel})`}
        aria-label={`Zoom out — current ${zoomLabel}`}
        style={btnStyle(atMinZoom)}
      >
        <IconZoomOut />
      </button>

      <Divider />

      {/* ── Up ── */}
      <button
        onClick={goUp}
        disabled={atTop}
        title={atTop ? 'No previous section' : `Go to: ${SECTION_IDS[activeIdx - 1]}`}
        aria-label={atTop ? 'Already at first section' : `Scroll up to ${SECTION_IDS[activeIdx - 1]}`}
        style={btnStyle(atTop)}
      >
        <IconUp />
      </button>

      {/* ── Section dot indicator ── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'center', padding: '2px 0' }}>
        {SECTION_IDS.map((id, i) => (
          <button
            key={id}
            onClick={() => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'start' })}
            title={id.replace(/-/g, ' ')}
            aria-label={`Jump to ${id.replace(/-/g, ' ')}`}
            style={{
              width: i === activeIdx ? '6px' : '4px',
              height: i === activeIdx ? '6px' : '4px',
              borderRadius: '999px',
              background: i === activeIdx ? '#2997ff' : '#3a3a3c',
              border: 'none',
              padding: 0,
              cursor: 'pointer',
              transition: 'all 0.2s',
              flexShrink: 0,
            }}
          />
        ))}
      </div>

      {/* ── Down ── */}
      <button
        onClick={goDown}
        disabled={atBottom}
        title={atBottom ? 'No next section' : `Go to: ${SECTION_IDS[activeIdx + 1]}`}
        aria-label={atBottom ? 'Already at last section' : `Scroll down to ${SECTION_IDS[activeIdx + 1]}`}
        style={btnStyle(atBottom)}
      >
        <IconDown />
      </button>
    </div>
  );
}
