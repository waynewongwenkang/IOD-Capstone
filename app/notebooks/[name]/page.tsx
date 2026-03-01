import React from 'react';
import Link from 'next/link';
import { readNotebook } from '@/lib/notebook-service';
import markdownToHtml from '@/lib/markdown';

type Props = { params: { name: string } };

/**
 * /notebooks/[id] — Apple-styled server-rendered notebook viewer.
 * [id] is a base64url-encoded relative path from notebookPathToId().
 * Renders markdown cells as HTML, code cells as styled pre blocks,
 * and all output types (png, svg, html, text/plain, stream, error).
 */
export default async function NotebookPage({ params }: Props) {
  const id = params.name;
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const raw = (await readNotebook(id)) as Record<string, any> | null;

  if (!raw) {
    return (
      <main
        style={{
          background: '#000000',
          minHeight: '100vh',
          paddingTop: '52px',
          color: '#f5f5f7',
          fontFamily: '-apple-system, BlinkMacSystemFont, "SF Pro Text", "Helvetica Neue", sans-serif',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div style={{ textAlign: 'center' }}>
          <p
            style={{
              color: '#ff453a',
              fontSize: '11px',
              letterSpacing: '0.25em',
              textTransform: 'uppercase',
              marginBottom: '16px',
            }}
          >
            404
          </p>
          <h1 style={{ fontSize: '2rem', fontWeight: 600, marginBottom: '20px' }}>Notebook not found</h1>
          <Link
            href="/notebooks"
            style={{ color: '#2997ff', textDecoration: 'none', fontSize: '15px' }}
          >
            ← Back to notebooks
          </Link>
        </div>
      </main>
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const cells: any[] = Array.isArray(raw.cells) ? raw.cells : [];
  const metadata = (raw.metadata ?? {}) as Record<string, any>;
  const kernelName: string =
    metadata?.kernelspec?.display_name ?? metadata?.kernelspec?.name ?? 'Python';

  // Derive display title: prefer metadata.title, then first # heading in any markdown cell
  const displayTitle: string =
    (typeof metadata.title === 'string' ? metadata.title : null) ??
    (() => {
      for (const cell of cells) {
        if (cell.cell_type === 'markdown') {
          const src = Array.isArray(cell.source)
            ? cell.source.join('')
            : String(cell.source || '');
          const m = src.match(/^#\s+(.+)/m);
          if (m) return m[1].trim();
        }
      }
      return 'Notebook';
    })();

  const codeCount = cells.filter((c) => c.cell_type === 'code').length;
  const mdCount = cells.filter((c) => c.cell_type === 'markdown').length;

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
      {/* Inline notebook-specific styles */}
      <style>{`
        .nb-markdown { line-height: 1.7; color: #e2e8f0; }
        .nb-markdown h1 { font-size: 1.75rem; font-weight: 600; color: #f5f5f7; margin: 1.5rem 0 0.75rem; letter-spacing: -0.02em; }
        .nb-markdown h2 { font-size: 1.375rem; font-weight: 600; color: #f5f5f7; margin: 1.4rem 0 0.6rem; letter-spacing: -0.015em; }
        .nb-markdown h3 { font-size: 1.125rem; font-weight: 600; color: #f5f5f7; margin: 1.2rem 0 0.5rem; }
        .nb-markdown h4, .nb-markdown h5, .nb-markdown h6 { font-size: 1rem; font-weight: 600; color: #a1a1a6; margin: 1rem 0 0.4rem; }
        .nb-markdown p { margin: 0 0 0.9rem; color: #a1a1a6; }
        .nb-markdown strong { color: #f5f5f7; font-weight: 600; }
        .nb-markdown em { color: #e2e8f0; font-style: italic; }
        .nb-markdown a { color: #2997ff; text-decoration: none; }
        .nb-markdown a:hover { text-decoration: underline; }
        .nb-markdown code { font-family: "SF Mono", "JetBrains Mono", monospace; font-size: 0.85em; background: #2c2c2e; color: #e2e8f0; padding: 2px 6px; border-radius: 4px; }
        .nb-markdown pre { background: #0b1220; color: #e2e8f0; padding: 16px; border-radius: 8px; overflow-x: auto; font-family: "SF Mono", "JetBrains Mono", monospace; font-size: 13px; line-height: 1.65; margin: 0.75rem 0; }
        .nb-markdown pre code { background: none; padding: 0; border-radius: 0; }
        .nb-markdown ul { padding-left: 1.5rem; margin: 0 0 0.9rem; color: #a1a1a6; }
        .nb-markdown li { margin-bottom: 4px; }
        .nb-markdown hr { border: none; border-top: 1px solid #3a3a3c; margin: 1.5rem 0; }
        .nb-html-output table { border-collapse: collapse; width: 100%; font-size: 12px; }
        .nb-html-output th, .nb-html-output td { padding: 6px 10px; border: 1px solid #3a3a3c; text-align: left; }
        .nb-html-output th { background: #2c2c2e; color: #f5f5f7; }
        .nb-html-output td { color: #a1a1a6; }
        .nb-html-output tr:nth-child(even) td { background: rgba(255,255,255,0.02); }
      `}</style>

      {/* Sticky header */}
      <section
        style={{
          background: '#1d1d1f',
          borderBottom: '1px solid #3a3a3c',
          padding: '40px 24px 28px',
          position: 'sticky',
          top: '52px',
          zIndex: 10,
        }}
      >
        <div style={{ maxWidth: '1200px', margin: '0 auto' }}>
          <Link
            href="/notebooks"
            style={{
              color: '#2997ff',
              textDecoration: 'none',
              fontSize: '13px',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '4px',
              marginBottom: '14px',
              opacity: 0.85,
            }}
          >
            ← All notebooks
          </Link>
          <h1
            style={{
              fontSize: 'clamp(1.5rem, 4vw, 2.25rem)',
              fontWeight: 600,
              letterSpacing: '-0.02em',
              color: '#f5f5f7',
              margin: '0 0 14px',
              lineHeight: 1.1,
            }}
          >
            {displayTitle}
          </h1>
          <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
            <MetaBadge label={kernelName} />
            <MetaBadge label={`${cells.length} cells`} />
            <MetaBadge label={`${codeCount} code`} />
            <MetaBadge label={`${mdCount} markdown`} />
          </div>
        </div>
      </section>

      {/* Cell list */}
      <section
        style={{
          padding: '32px 24px 96px',
          maxWidth: '1200px',
          margin: '0 auto',
        }}
      >
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {cells.map((cell, idx) => (
            <CellBlock key={idx} cell={cell} />
          ))}
        </div>
      </section>
    </main>
  );
}

function MetaBadge({ label }: { label: string }) {
  return (
    <span
      style={{
        fontSize: '11px',
        color: '#a1a1a6',
        background: '#2c2c2e',
        border: '1px solid #3a3a3c',
        borderRadius: '999px',
        padding: '4px 12px',
      }}
    >
      {label}
    </span>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function CellBlock({ cell }: { cell: any }) {
  const source: string = Array.isArray(cell.source)
    ? cell.source.join('')
    : String(cell.source || '');
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const outputs: any[] = Array.isArray(cell.outputs) ? cell.outputs : [];
  const cellType: string = cell.cell_type ?? 'code';

  if (cellType === 'markdown') {
    if (!source.trim()) return null;
    return (
      <article
        style={{
          padding: '24px 8px',
          borderBottom: '1px solid rgba(58,58,60,0.4)',
        }}
      >
        <div
          className="nb-markdown"
          dangerouslySetInnerHTML={{ __html: markdownToHtml(source) }}
        />
      </article>
    );
  }

  return (
    <article
      style={{
        background: '#1d1d1f',
        border: '1px solid #3a3a3c',
        borderRadius: '12px',
        overflow: 'hidden',
      }}
    >
      {/* Cell gutter */}
      <div
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '10px',
          padding: '7px 14px',
          background: '#161618',
          borderBottom: source ? '1px solid #3a3a3c' : undefined,
        }}
      >
        <span
          style={{
            width: '7px',
            height: '7px',
            borderRadius: '50%',
            background: '#2997ff',
            display: 'inline-block',
            flexShrink: 0,
          }}
        />
        <span
          style={{
            fontSize: '11px',
            color: '#6e6e73',
            fontFamily: '"SF Mono", "JetBrains Mono", monospace',
            lineHeight: 1,
          }}
        >
          [{cell.execution_count !== null && cell.execution_count !== undefined ? cell.execution_count : ' '}]
        </span>
      </div>

      {/* Source */}
      {source && (
        <pre
          style={{
            margin: 0,
            padding: '16px',
            background: '#0b1220',
            color: '#e2e8f0',
            fontSize: '13px',
            fontFamily: '"SF Mono", "JetBrains Mono", "Fira Code", monospace',
            lineHeight: 1.65,
            overflowX: 'auto',
            whiteSpace: 'pre-wrap',
          }}
        >
          <code>{source}</code>
        </pre>
      )}

      {/* Outputs */}
      {outputs.length > 0 && (
        <div style={{ borderTop: '1px solid #3a3a3c' }}>
          {outputs.map((output, oi) => (
            <CellOutput key={oi} output={output} />
          ))}
        </div>
      )}
    </article>
  );
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
function CellOutput({ output }: { output: any }) {
  const outputType: string = String(output.output_type ?? '');

  const basePreStyle: React.CSSProperties = {
    margin: 0,
    padding: '12px 16px',
    fontSize: '12px',
    fontFamily: '"SF Mono", "JetBrains Mono", monospace',
    lineHeight: 1.6,
    overflowX: 'auto',
    whiteSpace: 'pre-wrap',
    background: '#0d0d0f',
    color: '#a1a1a6',
  };

  // ── stream (stdout / stderr) ──
  if (outputType === 'stream') {
    const text = Array.isArray(output.text) ? output.text.join('') : String(output.text ?? '');
    const isErr = output.name === 'stderr';
    return (
      <pre
        style={{
          ...basePreStyle,
          color: isErr ? '#ff9f0a' : '#a1a1a6',
          borderTop: isErr ? '1px solid rgba(255,159,10,0.2)' : undefined,
        }}
      >
        {text}
      </pre>
    );
  }

  // ── error / traceback ──
  if (outputType === 'error') {
    const ename = String(output.ename ?? 'Error');
    const evalue = String(output.evalue ?? '');
    const traceback: string[] = Array.isArray(output.traceback) ? output.traceback : [];
    // Strip ANSI escape codes for clean display
    const clean = (s: string) => s.replace(/\x1B\[[0-9;]*m/g, '');
    return (
      <pre
        style={{
          ...basePreStyle,
          color: '#ff453a',
          background: 'rgba(26,0,0,0.8)',
          borderTop: '1px solid rgba(255,69,58,0.2)',
        }}
      >
        <strong>{ename}:</strong> {evalue}
        {traceback.length > 0 && '\n' + traceback.map(clean).join('\n')}
      </pre>
    );
  }

  // ── display_data / execute_result ──
  if (outputType === 'display_data' || outputType === 'execute_result') {
    const data = (output.data ?? {}) as Record<string, unknown>;

    // Priority: image/png > image/svg+xml > text/html > text/plain
    const imagePng = data['image/png'];
    if (imagePng) {
      const src = `data:image/png;base64,${String(imagePng).replace(/\s/g, '')}`;
      return (
        <div
          style={{
            padding: '16px',
            background: '#0d0d0f',
            display: 'flex',
            justifyContent: 'center',
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={src}
            alt="Cell output"
            style={{ maxWidth: '100%', height: 'auto', borderRadius: '6px' }}
          />
        </div>
      );
    }

    const imageSvg = data['image/svg+xml'];
    if (imageSvg) {
      const svgStr = Array.isArray(imageSvg) ? imageSvg.join('') : String(imageSvg);
      return (
        <div
          style={{
            padding: '16px',
            background: '#0d0d0f',
            display: 'flex',
            justifyContent: 'center',
            overflowX: 'auto',
          }}
          dangerouslySetInnerHTML={{ __html: svgStr }}
        />
      );
    }

    const htmlOut = data['text/html'];
    if (htmlOut) {
      const htmlStr = Array.isArray(htmlOut) ? htmlOut.join('') : String(htmlOut);
      return (
        <div
          className="nb-html-output"
          style={{
            padding: '12px 16px',
            background: '#0d0d0f',
            overflowX: 'auto',
            color: '#a1a1a6',
            fontSize: '13px',
          }}
          dangerouslySetInnerHTML={{ __html: htmlStr }}
        />
      );
    }

    const textOut = data['text/plain'];
    if (textOut) {
      const textStr = Array.isArray(textOut) ? textOut.join('') : String(textOut);
      return <pre style={basePreStyle}>{textStr}</pre>;
    }
  }

  return null;
}
