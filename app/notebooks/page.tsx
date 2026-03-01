import React from 'react';
import Link from 'next/link';
import { listNotebooks } from '@/lib/notebook-service';
import type { NotebookSummary } from '@/lib/notebook-service';

const PHASE_LABELS: Record<string, { label: string; phase: string }> = {
  phase1: { phase: 'Phase 1', label: 'Technology Identification' },
  phase2: { phase: 'Phase 2', label: 'Drivers of Sustained Growth' },
  phase3: { phase: 'Phase 3', label: 'Emerging Technology Assessment' },
};

/** /notebooks — Apple-styled index listing notebooks grouped by phase. */
export default async function NotebooksPage() {
  const notebooks = await listNotebooks();

  // Group by subDir maintaining consistent phase order
  const grouped = new Map<string, NotebookSummary[]>();
  for (const nb of notebooks) {
    const key = nb.subDir ?? 'other';
    const arr = grouped.get(key) ?? [];
    arr.push(nb);
    grouped.set(key, arr);
  }

  const orderedKeys = ['phase1', 'phase2', 'phase3', ...Array.from(grouped.keys()).filter((k) => !['phase1', 'phase2', 'phase3'].includes(k))];

  return (
    <main
      style={{
        background: '#000000',
        minHeight: '100vh',
        paddingTop: '52px',
        color: '#f5f5f7',
        fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif',
      }}
    >
      {/* Page hero */}
      <section
        style={{
          padding: '72px 24px 56px',
          maxWidth: '1200px',
          margin: '0 auto',
        }}
      >
        <p
          style={{
            fontSize: '13px',
            letterSpacing: '0.3em',
            textTransform: 'uppercase',
            color: '#a1a1a6',
            marginBottom: '16px',
          }}
        >
          Research Pipeline
        </p>
        <h1
          style={{
            fontSize: 'clamp(2.5rem, 6vw, 4rem)',
            fontWeight: 600,
            letterSpacing: '-0.025em',
            color: '#f5f5f7',
            margin: '0 0 20px',
            lineHeight: 1.05,
          }}
        >
          Notebooks
        </h1>
        <p
          style={{
            fontSize: '1.125rem',
            color: '#a1a1a6',
            maxWidth: '600px',
            lineHeight: 1.6,
            margin: 0,
          }}
        >
          Jupyter notebooks for each analytical phase — from patent text clustering through to
          relative growth likelihood scoring.
        </p>
      </section>

      {/* Notebook groups */}
      <section
        style={{
          padding: '0 24px 96px',
          maxWidth: '1200px',
          margin: '0 auto',
        }}
      >
        {notebooks.length === 0 ? (
          <div
            style={{
              color: '#6e6e73',
              padding: '48px',
              textAlign: 'center',
              background: '#1d1d1f',
              borderRadius: '18px',
              border: '1px solid #3a3a3c',
            }}
          >
            No notebooks found in the{' '}
            <code style={{ color: '#a1a1a6' }}>notebooks/</code> directory.
          </div>
        ) : (
          orderedKeys.map((key) => {
            const nbs = grouped.get(key);
            if (!nbs || nbs.length === 0) return null;
            const meta = PHASE_LABELS[key];
            return (
              <div key={key} style={{ marginBottom: '56px' }}>
                {/* Group header */}
                <div
                  style={{
                    display: 'flex',
                    alignItems: 'baseline',
                    gap: '12px',
                    marginBottom: '20px',
                    paddingBottom: '12px',
                    borderBottom: '1px solid #3a3a3c',
                  }}
                >
                  {meta ? (
                    <>
                      <span
                        style={{
                          fontSize: '11px',
                          letterSpacing: '0.22em',
                          textTransform: 'uppercase',
                          color: '#2997ff',
                          fontWeight: 500,
                        }}
                      >
                        {meta.phase}
                      </span>
                      <span style={{ fontSize: '15px', color: '#a1a1a6' }}>{meta.label}</span>
                    </>
                  ) : (
                    <span
                      style={{
                        fontSize: '11px',
                        letterSpacing: '0.22em',
                        textTransform: 'uppercase',
                        color: '#6e6e73',
                      }}
                    >
                      {key}
                    </span>
                  )}
                </div>

                {/* Cards */}
                <div
                  style={{
                    display: 'grid',
                    gap: '16px',
                    gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))',
                  }}
                >
                  {nbs.map((nb) => (
                    <NotebookCard key={nb.id} notebook={nb} />
                  ))}
                </div>
              </div>
            );
          })
        )}
      </section>
    </main>
  );
}

function NotebookCard({ notebook: nb }: { notebook: NotebookSummary }) {
  const displayTitle = nb.title ?? nb.fileName.replace(/\.ipynb$/i, '');
  return (
    <article
      style={{
        background: '#1d1d1f',
        border: '1px solid #3a3a3c',
        borderRadius: '18px',
        padding: '24px',
        display: 'flex',
        flexDirection: 'column',
        gap: '16px',
      }}
    >
      {/* Title row */}
      <div
        style={{
          display: 'flex',
          alignItems: 'flex-start',
          justifyContent: 'space-between',
          gap: '12px',
        }}
      >
        <h2
          style={{
            fontSize: '1rem',
            fontWeight: 600,
            color: '#f5f5f7',
            margin: 0,
            lineHeight: 1.35,
          }}
        >
          {displayTitle}
        </h2>
        <span
          style={{
            flexShrink: 0,
            fontSize: '11px',
            color: '#2997ff',
            background: 'rgba(41,151,255,0.1)',
            border: '1px solid rgba(41,151,255,0.25)',
            borderRadius: '999px',
            padding: '3px 10px',
            fontFamily: '"SF Mono", monospace',
          }}
        >
          .ipynb
        </span>
      </div>

      {/* Stats */}
      <div style={{ display: 'flex', gap: '20px' }}>
        <StatPill label="Total cells" value={nb.cellCount} />
        <StatPill label="Code" value={nb.codeCount} />
        <StatPill label="Markdown" value={nb.markdownCount} />
      </div>

      {/* Actions */}
      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '4px' }}>
        <Link
          href={`/notebooks/${nb.id}`}
          style={{
            background: '#2997ff',
            color: '#ffffff',
            borderRadius: '999px',
            padding: '8px 20px',
            fontSize: '13px',
            textDecoration: 'none',
            fontWeight: 400,
            display: 'inline-block',
          }}
        >
          View notebook
        </Link>
        <a
          href={`/api/notebooks/${nb.id}?raw=1`}
          download={nb.fileName}
          style={{
            background: 'transparent',
            color: '#2997ff',
            border: '1px solid #2997ff',
            borderRadius: '999px',
            padding: '8px 20px',
            fontSize: '13px',
            textDecoration: 'none',
            fontWeight: 400,
            display: 'inline-block',
          }}
        >
          Download
        </a>
      </div>
    </article>
  );
}

function StatPill({ label, value }: { label: string; value: number }) {
  return (
    <div>
      <div
        style={{
          fontSize: '1.25rem',
          fontWeight: 600,
          color: '#f5f5f7',
          lineHeight: 1,
          letterSpacing: '-0.01em',
        }}
      >
        {value}
      </div>
      <div style={{ fontSize: '11px', color: '#6e6e73', marginTop: '3px' }}>{label}</div>
    </div>
  );
}
