/**
 * @file HeroFigure.tsx
 * @description Hero figure — VIDEO PLACEHOLDER.
 *
 * ╔══════════════════════════════════════════════════════════════╗
 * ║  PLACEHOLDER — replace with real video before submission     ║
 * ║                                                              ║
 * ║  Recommended spec                                            ║
 * ║  ─────────────────                                           ║
 * ║  Resolution : 1920 × 1080 px  (16:9, Full HD)               ║
 * ║  Duration   : 10 – 30 s, loop-able with no hard cut          ║
 * ║  Format     : MP4 (H.264/AAC)  primary                       ║
 * ║               WebM (VP9)        fallback                     ║
 * ║  Audio      : muted (required for autoplay)                  ║
 * ║  File paths : /public/video/hero.mp4                         ║
 * ║               /public/video/hero.webm  (optional fallback)   ║
 * ║                                                              ║
 * ║  To activate: drop files into public/video/ and update       ║
 * ║  the <source> src attributes below.                          ║
 * ╚══════════════════════════════════════════════════════════════╝
 *
 * Positioning is handled by the parent wrapper in HeroHeading.tsx
 * (absolute inset-0). This component fills width/height 100%.
 */

import React from 'react';

export default function HeroFigure({ className }: { className?: string }) {
  return (
    <div
      aria-hidden
      className={className}
      style={{ width: '100%', height: '100%', overflow: 'hidden', pointerEvents: 'none' }}
    >
      {/*
       * ─── VIDEO PLACEHOLDER ────────────────────────────────────────
       * Replace src="" with the real file paths once video is ready.
       * Recommended: 1920×1080 px · 16:9 · MP4 (H.264) + WebM (VP9)
       * ──────────────────────────────────────────────────────────────
       */}
      <video
        autoPlay
        muted
        loop
        playsInline
        style={{ width: '100%', height: '100%', objectFit: 'cover', opacity: 0.08 }}
      >
        {/* TODO: add WebM source above MP4 for VP9 fallback */}
        {/* <source src="/video/hero.webm" type="video/webm" /> */}
        <source src="" type="video/mp4" data-placeholder="/video/hero.mp4" />
      </video>

      {/* Dev-only visible placeholder label — remove once real video is in place */}
      {process.env.NODE_ENV === 'development' && (
        <div
          style={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '6px',
            border: '1px dashed rgba(41,151,255,0.25)',
            color: 'rgba(41,151,255,0.45)',
            fontSize: '11px',
            fontFamily: "'SF Mono', 'JetBrains Mono', monospace",
            pointerEvents: 'none',
          }}
        >
          <span>HERO FIGURE — VIDEO PLACEHOLDER</span>
          <span>1920 × 1080 px · 16:9 · MP4 (H.264) + WebM (VP9)</span>
          <span>/public/video/hero.mp4</span>
        </div>
      )}
    </div>
  );
}
