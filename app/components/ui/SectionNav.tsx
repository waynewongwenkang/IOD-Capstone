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
 * - Active section is tracked via scroll-position listener — no manual prop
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
// Phase sections (phase1/phase2/phase3) will be added here once their
// section structure is finalised.
const SECTION_IDS: string[] = [
  // Use the section wrapper id here so the nav always lands at the start
  // of the Introduction section. Targeting inner content caused inconsistent
  // visibility calculations and made the up/down controls unreliable.
  'introduction',
  'problem-statement',
  'objective',
  'dataset',
  'architecture',
  'timeline',
  // Phase 1 anchors (existing in Phase1Section)
  'phase1',
  'phase1-methodology',
  'phase1-analysis',
  // Phase 2 anchor (Phase2Section)
  'phase2',
  // Phase 2 — dataset subsection (last)
  'phase2-dataset',
  // Phase 2 — early-stage features anchor (added as last page per request)
  'phase2-early-features',
  // Phase 2 — feature engineering dashboard (after early features)
  'phase2-feature-dashboard',
  // Phase 2 — later outcomes bridge (new)
  'phase2-later-outcomes',
  // Phase 2 — findings (after hypotheses)
  'phase2-findings',
  // Phase 2 — robustness subsection: Anchor Stability
  'phase2-anchor-stability',
  // Phase 3 landing hero — add as the penultimate page so the nav lands at the
  // start of the Phase 3 hero panel when users navigate to the final section.
  'phase3',
  // Phase 3 — Scoring Process subsection (explicit anchor) — placed last so
  // the nav's final target lands on the scoring process page per request.
  'phase3-scoring-process',
  // Phase 3 — Score Interpretation subsection (added as last page per request)
  'phase3-score-interpretation',
  // Phase 3 — Outputs section (added as final page per request)
  'phase3-outputs',
  // Phase 3 — Semantic Search
  'phase3-semantic-search',
  // Phase 3 — Closing subsection: Limitations and Applications (final page)
  'phase3-closing',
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
  const [isNavigating, setIsNavigating] = useState(false);

  // Refs that track in-flight programmatic navigation.
  // While navigating, the scroll listener must NOT update activeIdx — it would
  // read intermediate positions during the smooth-scroll animation and corrupt
  // the index, causing the next up/down press to skip or go backwards.
  const navigatingRef  = useRef(false);
  const navTimerRef    = useRef<ReturnType<typeof setTimeout> | null>(null);

  const NAV_H = 52;

  // Debugging overlay (enabled by adding ?debug_nav=1 to the URL)
  const [debugState, setDebugState] = useState<{ scrollY: number; activeIdx: number; navigating: boolean; dists: number[] }>({ scrollY: 0, activeIdx: 0, navigating: false, dists: [] });
  const [isClient, setIsClient] = useState(false);
  // wheelInfo is captured for debug diagnostics; prefixed to suppress unused-var lint
  const [_wheelInfo, setWheelInfo] = useState<{ target?: string; deltaY?: number; prevented?: boolean; time?: number }>({});

  // ── Scroll-position tracker (manual scrolling only) ──────────────────────
  useEffect(() => {
    const onScroll = () => {
      if (navigatingRef.current) return; // ignore during programmatic scrolls

      // Choose the section whose top edge is closest to the nav offset (NAV_H).
      // This is more stable than measuring visible pixels which can flip mid-scroll
      // during smooth animations and when sections have large overlapping visibility.
      let bestIdx = 0;
      let bestDist = Number.POSITIVE_INFINITY;
      for (let i = 0; i < SECTION_IDS.length; i++) {
        const el = document.getElementById(SECTION_IDS[i]);
        if (!el) continue;
        const rect = el.getBoundingClientRect();
        const dist = Math.abs(rect.top - NAV_H);
        if (dist < bestDist) { bestDist = dist; bestIdx = i; }
      }
      // Only update state when the index actually changes to avoid unnecessary re-renders
      setActiveIdx((prev) => (prev === bestIdx ? prev : bestIdx));
    };

    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll(); // set initial active section on mount
    // Debug updater (client-only). Use an interval to sample values when
    // ?debug_nav is present. Ensure timer is cleared on unmount.
    let dbgTimer: ReturnType<typeof setInterval> | null = null;
    if (typeof window !== 'undefined') {
      try {
        const url = new URL(window.location.href);
        if (url.searchParams.has('debug_nav')) {
            dbgTimer = setInterval(() => {
            const dists = SECTION_IDS.map((id) => {
              const el = document.getElementById(id);
              if (!el) return Number.POSITIVE_INFINITY;
              return Math.abs(el.getBoundingClientRect().top - NAV_H);
            });
            // Use the component state `activeIdx` here (captured from closure)
            setDebugState((prev) => ({ ...prev, scrollY: window.scrollY, activeIdx, navigating: navigatingRef.current, dists }));
          }, 250);
        }
      } catch (e) {
        /* ignore in non-browser env */
      }
    }

    return () => {
      window.removeEventListener('scroll', onScroll);
      if (dbgTimer) clearInterval(dbgTimer);
    };
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // mark client after mount to avoid hydration mismatches when showing the debug overlay
  useEffect(() => {
    setIsClient(true);
  }, []);

  // Wheel event logger to detect if any element is intercepting wheel events
  useEffect(() => {
    if (!isClient) return;
    let lastTime = 0;
    const handler = (e: WheelEvent) => {
      const prevented = e.defaultPrevented;
      const tgt = e.target && (e.target as HTMLElement).id ? `#${(e.target as HTMLElement).id}` : (e.target as HTMLElement).tagName;
      const now = Date.now();
      // throttle updates to ~120ms
      if (now - lastTime > 110) {
        lastTime = now;
        setWheelInfo({ target: String(tgt), deltaY: e.deltaY, prevented, time: now });
      }
    };

    // listen in capture phase so we see events before handlers that call stopPropagation
    window.addEventListener('wheel', handler as EventListener, { capture: true, passive: true });
    return () => window.removeEventListener('wheel', handler as EventListener, { capture: true });
  }, [isClient]);

  // ── Restore zoom on mount ────────────────────────────────────────────────
  useEffect(() => {
    (document.documentElement.style as unknown as Record<string, string>).zoom =
      String(ZOOM_DEFAULT);
  }, []);

  // ── Programmatic navigation ───────────────────────────────────────────────
  // 1. Set activeIdx immediately (so the dot indicator updates at once)
  // 2. Set the navigating lock for 1 s (longer than any smooth-scroll)
  // 3. Scroll to target with nav-bar offset
  const scrollToId = useCallback((id: string, targetIdx: number) => {
    const el = document.getElementById(id);
    if (!el) return;

    // If already navigating, ignore subsequent requests. Use the ref here
    // so the check is always current regardless of callback closure state.
    if (navigatingRef.current) return;

    // Update index immediately so UI reflects intent
    setActiveIdx(targetIdx);

    // Lock scroll listener and disable controls
    navigatingRef.current = true;
    setIsNavigating(true);
    if (navTimerRef.current) clearTimeout(navTimerRef.current);
    // Keep lock slightly longer than expected smooth-scroll durations to
    // avoid intermediate 'onScroll' updates when users click quickly.
    navTimerRef.current = setTimeout(() => {
      navigatingRef.current = false;
      setIsNavigating(false);
    }, 1100);

    // Robust scrolling: find the nearest scrollable ancestor and scroll it.
    // In some embedded webviews or when an inner container handles scrolling,
    // `window.scrollTo` may not move the closest scroll container. This helper
    // finds the scroll parent and scrolls it so the nav works across browsers
    // and webviews (Chromium, Firefox, Simple Browser).
    function getScrollParent(node: HTMLElement | null): HTMLElement | Window {
      if (!node) return window;
      let parent: HTMLElement | null = node.parentElement;
      while (parent) {
        const style = window.getComputedStyle(parent);
        const overflowY = style.overflowY;
        if ((overflowY === 'auto' || overflowY === 'scroll') && parent.scrollHeight > parent.clientHeight) {
          return parent;
        }
        parent = parent.parentElement;
      }
      return window;
    }

    const scroller = getScrollParent(el);

    // compute target top relative to the scroller (window or element)
    let targetTop = 0;
    if (scroller === window) {
      targetTop = el.getBoundingClientRect().top + window.scrollY - NAV_H;
      try {
        window.scrollTo({ top: targetTop, behavior: 'smooth' });
      } catch (err) {
        // some webviews may ignore smooth behavior — fallback to direct assignment
        window.scrollTo(0, targetTop);
      }
    } else {
      const parent = scroller as HTMLElement;
      const parentRect = parent.getBoundingClientRect();
      const elRect = el.getBoundingClientRect();
      targetTop = parent.scrollTop + (elRect.top - parentRect.top) - NAV_H;
      try {
        parent.scrollTo({ top: targetTop, behavior: 'smooth' });
      } catch (err) {
        parent.scrollTop = targetTop;
      }
    }

    // Robustness fallback: some Chromium-based webviews (and embedded
    // browsers) will not perform window.scrollTo or element.scrollTo reliably
    // when called from the app. Start a short RAF-based loop that forces the
    // scroller towards the target until it is reached or a timeout elapses.
    const start = Date.now();
    const timeoutMs = 1600;
    let lastPos = scroller === window ? window.scrollY : (scroller as HTMLElement).scrollTop;

    const step = () => {
      const now = Date.now();
      const curr = scroller === window ? window.scrollY : (scroller as HTMLElement).scrollTop;
      // if we've reached the target or time's up, finish and release lock
      if (Math.abs(curr - targetTop) <= 2 || now - start > timeoutMs) {
        // ensure final position
        if (scroller === window) window.scrollTo(0, targetTop);
        else (scroller as HTMLElement).scrollTop = targetTop;
        // release navigating lock earlier if possible
        if (navTimerRef.current) { clearTimeout(navTimerRef.current); navTimerRef.current = null; }
        navigatingRef.current = false;
        setIsNavigating(false);
        return;
      }

      // if position didn't change after an attempt, nudge it directly
      if (curr === lastPos) {
        if (scroller === window) window.scrollTo(0, targetTop);
        else (scroller as HTMLElement).scrollTop = targetTop;
      }
      lastPos = curr;
      requestAnimationFrame(step);
    };

    // keep the existing timeout guard as a safety net
    if (navTimerRef.current) clearTimeout(navTimerRef.current);
    navTimerRef.current = setTimeout(() => {
      navigatingRef.current = false;
      setIsNavigating(false);
      navTimerRef.current = null;
    }, timeoutMs + 200);

    requestAnimationFrame(step);
  }, []);

  // Helper: compute the current closest section index at call time by
  // measuring DOM positions. This avoids relying on possibly-stale
  // `activeIdx` state when users press Up/Down rapidly or during
  // programmatic navigation locks.
  const getClosestSectionIndex = useCallback((): number => {
    let bestIdx = 0;
    let bestDist = Number.POSITIVE_INFINITY;
    for (let i = 0; i < SECTION_IDS.length; i++) {
      const el = document.getElementById(SECTION_IDS[i]);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      const dist = Math.abs(rect.top - NAV_H);
      if (dist < bestDist) { bestDist = dist; bestIdx = i; }
    }
    return bestIdx;
  }, []);

  const goUp = useCallback(() => {
    if (navigatingRef.current) return;
    const current = getClosestSectionIndex();
    if (current <= 0) return;
    const next = current - 1;
    scrollToId(SECTION_IDS[next], next);
  }, [getClosestSectionIndex, scrollToId]);

  const goDown = useCallback(() => {
    if (navigatingRef.current) return;
    const current = getClosestSectionIndex();
    if (current >= SECTION_IDS.length - 1) return;
    const next = current + 1;
    scrollToId(SECTION_IDS[next], next);
  }, [getClosestSectionIndex, scrollToId]);

  // ── Zoom ─────────────────────────────────────────────────────────────────
  const applyZoom = (next: number) => {
    const clamped = Math.round(next * 10) / 10; // avoid floating-point drift
    (document.documentElement.style as unknown as Record<string, string>).zoom = String(clamped);
    setZoom(clamped);
  };

  const zoomIn  = useCallback(() => applyZoom(Math.min(ZOOM_MAX, zoom + ZOOM_STEP)), [zoom]); // eslint-disable-line react-hooks/exhaustive-deps
  const zoomOut = useCallback(() => applyZoom(Math.max(ZOOM_MIN, zoom - ZOOM_STEP)), [zoom]); // eslint-disable-line react-hooks/exhaustive-deps

  // ── Keyboard shortcuts ────────────────────────────────────────────────────
  // ArrowUp / ArrowDown → navigate sections (same as the up/down buttons)
  // + or = → zoom in   |   - → zoom out
  // Skipped when focus is inside a text input, textarea, or contenteditable
  // so typing is never hijacked.
  useEffect(() => {
    const EDITABLE = new Set(['INPUT', 'TEXTAREA', 'SELECT']);
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target) {
        if (EDITABLE.has(target.tagName)) return;
        if (target.isContentEditable) return;
      }

      switch (e.key) {
        case 'ArrowUp':
          e.preventDefault();
          goUp();
          break;
        case 'ArrowDown':
          e.preventDefault();
          goDown();
          break;
        case '+':
        case '=': // same physical key as + without Shift
          e.preventDefault();
          zoomIn();
          break;
        case '-':
          e.preventDefault();
          zoomOut();
          break;
        default:
          break;
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [goUp, goDown, zoomIn, zoomOut]);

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
      {/* Debug overlay — visible when ?debug_nav is present in the URL */}
      {isClient && (function renderDebug() {
        try {
          const url = new URL(window.location.href);
          if (!url.searchParams.has('debug_nav')) return null;
        } catch (e) {
          return null;
        }
        return (
          <div style={{ position: 'fixed', left: 18, top: '50%', transform: 'translateY(-50%)', zIndex: 9999, background: 'rgba(0,0,0,0.6)', padding: 8, borderRadius: 8, fontSize: 12, color: '#e5e7eb', width: 220 }}>
            <div>scrollY: {debugState.scrollY}</div>
            <div>activeIdx: {activeIdx}</div>
            <div>navigatingRef: {String(navigatingRef.current)}</div>
            <div style={{ marginTop: 6 }}>dists:</div>
            <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>{debugState.dists.map((d, i) => (<span key={i} style={{ fontSize: 11 }}>{i}:{Math.round(d)}</span>))}</div>
          </div>
        );
      })()}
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
          color: '#a1a1a6',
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
        disabled={atTop || isNavigating}
        title={atTop || isNavigating ? 'No previous section' : `Go to: ${SECTION_IDS[activeIdx - 1]}`}
        aria-label={atTop || isNavigating ? 'Already at first section' : `Scroll up to ${SECTION_IDS[activeIdx - 1]}`}
        style={btnStyle(atTop || isNavigating)}
      >
        <IconUp />
      </button>

      {/* ── Section dot indicator ── */}
      <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', alignItems: 'center', padding: '2px 0' }}>
        {SECTION_IDS.map((id, i) => (
          <button
            key={id}
            onClick={() => { if (!navigatingRef.current) scrollToId(id, i); }}
            disabled={isNavigating}
            title={id.replace(/-/g, ' ')}
            aria-label={`Jump to ${id.replace(/-/g, ' ')}`}
            style={{
              width: i === activeIdx ? '6px' : '4px',
              height: i === activeIdx ? '6px' : '4px',
              borderRadius: '999px',
              background: i === activeIdx ? '#2997ff' : '#3a3a3c',
              border: 'none',
              padding: 0,
              cursor: isNavigating ? 'default' : 'pointer',
              transition: 'all 0.2s',
              flexShrink: 0,
            }}
          />
        ))}
      </div>

      {/* ── Down ── */}
      <button
        onClick={goDown}
        disabled={atBottom || isNavigating}
        title={atBottom || isNavigating ? 'No next section' : `Go to: ${SECTION_IDS[activeIdx + 1]}`}
        aria-label={atBottom || isNavigating ? 'Already at last section' : `Scroll down to ${SECTION_IDS[activeIdx + 1]}`}
        style={btnStyle(atBottom || isNavigating)}
      >
        <IconDown />
      </button>
    </div>
  );
}
