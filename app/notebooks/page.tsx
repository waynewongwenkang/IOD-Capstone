import React from 'react';
import { listNotebooks } from '@/lib/notebook-service';

/** Server-rendered notebooks index and simple viewer. */
export default async function NotebooksPage() {
  const notebooks = await listNotebooks();

  return (
    <main style={{ padding: 24 }}>
      <h1>Notebook Showcase</h1>
      <p>This page lists available Jupyter notebooks found in the repository's <code>notebooks/</code> folder.</p>

      {notebooks.length === 0 ? (
        <div>No notebooks found in the <code>notebooks/</code> directory.</div>
      ) : (
        <div style={{ display: 'grid', gap: 16 }}>
          {notebooks.map((nb) => (
            <NotebookSummaryCard key={nb.fileName} summary={nb} />
          ))}
        </div>
      )}
    </main>
  );
}

function NotebookSummaryCard({ summary }: { summary: { fileName: string; title?: string; cellCount: number } }) {
  const name = summary.fileName;
  return (
    <section style={{ border: '1px solid #e5e7eb', borderRadius: 8, padding: 12 }}>
      <h2 style={{ margin: '0 0 8px 0' }}>{summary.title ?? name}</h2>
      <div style={{ color: '#6b7280', fontSize: 13, marginBottom: 8 }}>{name} — {summary.cellCount} cells</div>
      <div style={{ display: 'flex', gap: 8 }}>
        <a href={`/api/notebooks/${encodeURIComponent(name)}`} target="_blank" rel="noreferrer">Open JSON</a>
        <a href={`/api/notebooks/${encodeURIComponent(name)}?raw=1`} download={name}>Download .ipynb</a>
      </div>
    </section>
  );
}
