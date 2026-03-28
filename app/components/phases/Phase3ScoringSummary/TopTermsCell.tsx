/**
 * @file TopTermsCell.tsx
 * @description Compact Top Terms cell for the Phase 3 leaderboard table.
 *
 * Shows a 3-term preview inline with a "+N" secondary chip that opens a
 * fixed-position terms-only popup. Full cluster inspection is done via the
 * ClusterProfileDrawer (opened by clicking the cluster name).
 *
 * The popup uses `position: fixed` so it is not clipped by table overflow.
 *
 * Client Component — requires useState / useEffect / useRef.
 *
 * @module components/phases/Phase3ScoringSummary
 */

'use client';

import React, { useState, useEffect, useRef } from 'react';

interface Props {
  terms: string[];
  clusterName: string;
}

function cleanTerm(t: string): string {
  return t.replace(/\s*\([\d.]+\)\s*$/, '').trim();
}

export default function TopTermsCell({ terms, clusterName }: Props) {
  const [open, setOpen] = useState(false);
  const [pos, setPos]   = useState<{ top: number; left: number }>({ top: 0, left: 0 });

  const btnRef   = useRef<HTMLButtonElement>(null);
  const popupRef = useRef<HTMLDivElement>(null);

  const clean   = terms.map(cleanTerm).filter(Boolean);
  const preview = clean.slice(0, 3);
  const extra   = clean.slice(3);
  const hasMore = extra.length > 0;

  const handleOpen = (e: React.MouseEvent) => {
    e.stopPropagation();
    const rect = btnRef.current?.getBoundingClientRect();
    if (rect) {
      const left = Math.min(rect.left, window.innerWidth - 320);
      setPos({ top: rect.bottom + 8, left });
    }
    setOpen((o) => !o);
  };

  // Close on outside mousedown
  useEffect(() => {
    if (!open) return;
    const handle = (e: MouseEvent) => {
      const target = e.target as Node;
      const outsidePopup = !popupRef.current || !popupRef.current.contains(target);
      const outsideBtn   = !btnRef.current   || !btnRef.current.contains(target);
      if (outsidePopup && outsideBtn) setOpen(false);
    };
    document.addEventListener('mousedown', handle);
    return () => document.removeEventListener('mousedown', handle);
  }, [open]);

  // Close on Escape
  useEffect(() => {
    if (!open) return;
    const handle = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('keydown', handle);
    return () => document.removeEventListener('keydown', handle);
  }, [open]);

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>

      {/* Compact preview — first 3 terms at improved contrast */}
      <span
        style={{
          fontSize:     12,
          color:        '#aeaeb2',
          overflow:     'hidden',
          textOverflow: 'ellipsis',
          whiteSpace:   'nowrap',
          minWidth:     0,
          lineHeight:   1.4,
        }}
      >
        {preview.join(' · ')}
      </span>

      {/* "+N" secondary chip */}
      {hasMore && (
        <button
          ref={btnRef}
          onClick={handleOpen}
          aria-expanded={open}
          aria-label={`View all terms for ${clusterName}`}
          style={{
            background:   'none',
            border:       '1px solid rgba(41,151,255,0.3)',
            borderRadius: 4,
            cursor:       'pointer',
            color:        '#2997ff',
            fontSize:     10,
            fontWeight:   600,
            padding:      '2px 7px',
            whiteSpace:   'nowrap',
            lineHeight:   1.5,
            flexShrink:   0,
          }}
        >
          +{extra.length}
        </button>
      )}

      {/* Fixed-position terms-only popup */}
      {open && (
        <div
          ref={popupRef}
          role="tooltip"
          style={{
            position:     'fixed',
            top:          pos.top,
            left:         pos.left,
            zIndex:       1500,
            background:   '#1d1d1f',
            border:       '1px solid #3a3a3c',
            borderRadius: 12,
            padding:      '14px 18px',
            minWidth:     220,
            maxWidth:     340,
            boxShadow:    '0 8px 40px rgba(0,0,0,0.8)',
          }}
        >
          {/* Section label */}
          <p
            style={{
              fontSize:      9,
              fontWeight:    700,
              letterSpacing: '0.1em',
              textTransform: 'uppercase',
              color:         '#6e6e73',
              marginBottom:  10,
            }}
          >
            All terms · {clusterName}
          </p>

          {/* Full terms — chips */}
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px 6px' }}>
            {clean.map((term) => (
              <span
                key={term}
                style={{
                  background:   '#2c2c2e',
                  border:       '1px solid #3a3a3c',
                  borderRadius: 5,
                  padding:      '4px 9px',
                  fontSize:     12,
                  color:        '#d1d1d6',
                  fontWeight:   400,
                  lineHeight:   1.4,
                }}
              >
                {term}
              </span>
            ))}
          </div>

          {/* Dismiss hint */}
          <p style={{ fontSize: 10, color: '#3a3a3c', marginTop: 10, textAlign: 'right' }}>
            esc · click outside to close
          </p>
        </div>
      )}
    </div>
  );
}
