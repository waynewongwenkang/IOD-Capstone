import React from 'react';
import { readNotebook } from '@/lib/notebook-service';
import markdownToHtml from '@/lib/markdown';

type Props = { params: { name: string } };

export default async function NotebookPage({ params }: Props) {
  const raw = await readNotebook(params.name);
  if (!raw) {
    return (
      <main style={{ padding: 24 }}>
        <h1>Notebook not found</h1>
        <p>Could not read the notebook <code>{params.name}</code>.</p>
      </main>
    );
  }

  const cells = Array.isArray(raw.cells) ? raw.cells : [];

  return (
    <main style={{ padding: 24 }}>
      <h1 style={{ marginBottom: 8 }}>{raw.metadata?.title ?? params.name}</h1>
      <div style={{ color: '#6b7280', marginBottom: 16 }}>Kernel: {raw.metadata?.kernelspec?.name ?? 'unknown'}</div>

      <div style={{ display: 'grid', gap: 12 }}>
        {cells.map((cell: any, idx: number) => (
          <article key={idx} style={{ border: '1px solid #e5e7eb', borderRadius: 8, padding: 12 }}>
            {cell.cell_type === 'markdown' ? (
              <div dangerouslySetInnerHTML={{ __html: markdownToHtml(Array.isArray(cell.source) ? cell.source.join('') : String(cell.source || '')) }} />
            ) : (
              <div>
                <div style={{ fontSize: 12, color: '#374151', marginBottom: 6 }}>[code cell]</div>
                <pre style={{ background: '#0b1220', color: '#f8fafc', padding: 12, borderRadius: 6, overflowX: 'auto' }}>
                  <code>{Array.isArray(cell.source) ? cell.source.join('') : String(cell.source || '')}</code>
                </pre>
              </div>
            )}
          </article>
        ))}
      </div>
    </main>
  );
}
