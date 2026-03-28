"use client";
import React, { useState } from 'react';

const TECHNICAL_SETTINGS = [
  {
    title: 'TF-IDF vectorization',
    items: ['Input text: cleaned patent titles and abstracts', 'Vectorizer settings: up to 100k features', 'N-grams: unigrams and bigrams'],
  },
  {
    title: 'Dimensionality reduction',
    items: ['Algorithm: truncated SVD', 'Applied before clustering to compress the text representation'],
  },
  {
    title: 'Clustering parameters',
    items: ['Algorithm: MiniBatchKMeans', 'K = 200', 'Random seed: 42'],
  },
  {
    title: 'Selected preprocessing rules',
    items: ['Lowercase text and remove punctuation', 'Merge titles, abstracts, and CPC text context for the clustering input', 'Apply reviewed patent-specific stopwords'],
  },
  {
    title: 'Custom dictionary words',
    items: ['Examples removed as legal boilerplate: apparatus, method', 'Extended with auto-generated structural stopwords from patent_auto_stopwords.txt'],
  },
];

export default function Phase1TechSettingsModal() {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div style={{ marginTop: 24, textAlign: 'center' }}>
        <button
          type="button"
          onClick={() => setOpen(true)}
          style={{
            cursor: 'pointer',
            padding: '12px 20px',
            borderRadius: 12,
            background: 'transparent',
            border: '1px solid #374151',
            color: '#2997ff',
            fontSize: 14,
            fontWeight: 500,
          }}
        >
          View technical configuration
        </button>
      </div>

      {open && (
        <div
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            inset: 0,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 2000,
            background: 'rgba(0,0,0,0.6)',
            padding: 24,
          }}
        >
          <div style={{ width: '100%', maxWidth: 1000, background: '#0d1117', border: '1px solid #374151', borderRadius: 16, padding: 20, boxShadow: '0 8px 40px rgba(0,0,0,0.6)', color: '#f5f5f7' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
              <h3 style={{ margin: 0, fontSize: 16, fontWeight: 600, color: '#f5f5f7' }}>Technical Settings</h3>
              <div>
                <button
                  aria-label="Close technical settings"
                  onClick={() => setOpen(false)}
                  style={{ background: 'transparent', border: 'none', color: '#a1a1a6', cursor: 'pointer', fontSize: 18 }}
                >
                  ✕
                </button>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 16 }}>
              {TECHNICAL_SETTINGS.map((group) => (
                <div key={group.title} style={{ background: '#0b0f14', border: '1px solid #3a3a3c', borderRadius: 12, padding: '16px' }}>
                  <p style={{ fontSize: 14, fontWeight: 600, color: '#f5f5f7', margin: '0 0 10px' }}>{group.title}</p>
                  <ul style={{ margin: 0, paddingLeft: 18, color: '#a1a1a6', fontSize: 13, lineHeight: 1.7 }}>
                    {group.items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>

            <div style={{ marginTop: 18, textAlign: 'right' }}>
              <button
                type="button"
                onClick={() => setOpen(false)}
                style={{ padding: '8px 14px', borderRadius: 8, background: '#111827', border: '1px solid #374151', color: '#a1a1a6', cursor: 'pointer' }}
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
