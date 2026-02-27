/**
 * @file DatasetPage.tsx
 * @description Standalone Dataset page rendering the Dataset card used on the landing page.
 * @module dataset
 * @created 2026-02-21
 * @modified 2026-02-21
 *
 * @notes
                  <div key={i} style={{ flex: '1 1 180px', padding: '12px 12px', textAlign: 'center', borderLeft: i === 0 ? 'none' : '1px solid rgba(58,58,60,0.8)', minHeight: 96 }}>
 */

export default function Page() {
  return (
    <main style={{ background: 'rgb(0,0,0)', padding: '80px 24px', minHeight: 'calc(100vh - 52px)', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 12px' }}>
        <div>
          <p style={{ fontSize: 11, letterSpacing: '0.3em', textTransform: 'uppercase', color: 'rgb(110,110,115)', textAlign: 'center', marginBottom: 16 }}>Dataset</p>
          <div style={{ display: 'flex', justifyContent: 'center' }}>
            <div style={{ background: 'rgb(44,44,46)', border: '1px solid rgb(58,58,60)', borderRadius: 18, padding: 24, maxWidth: 960, margin: '0 auto' }}>
              <p style={{ color: 'rgb(245,245,247)', fontSize: 16, fontWeight: 600, marginBottom: 8 }}> PatentView (USPTO)</p>
              <div style={{ display: 'flex', gap: 24, justifyContent: 'space-between', alignItems: 'stretch', marginTop: 8, flexWrap: 'wrap' }}>
                {[
                  { labelLines: ['Patent', 'Metadata'], rows: '~9.3M' },
                  { labelLines: ['Patent', 'Abstracts'], rows: '~9.3M' },
                  { labelLines: ['US Citations'], rows: '~77M' },
                  { labelLines: ['CPC', 'Classifications'], rows: '~58M' },
                  { labelLines: ['CPC', 'Titles'], rows: '~9.3M' },
                ].map((col, i) => (
                  <div key={i} style={{ flex: '1 1 180px', padding: '12px 8px', textAlign: 'center', borderLeft: i === 0 ? 'none' : '1px solid rgba(58,58,60,0.8)', minHeight: 96 }}>
                    {/* small illustrative icon per column */}
                    <div style={{ display: 'flex', justifyContent: 'center', marginBottom: 8 }}>
                      {i === 0 && (
                        /* document icon */
                        <svg width="90" height="90" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" stroke="#2997ff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                          <path d="M14 2v6h6" stroke="#2997ff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      )}
                      {i === 1 && (
                        /* document-text icon */
                        <svg width="90" height="90" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" stroke="#2997ff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                          <path d="M8 6h4" stroke="#2997ff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                          <path d="M8 12h8" stroke="#2997ff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                          <path d="M8 16h8" stroke="#2997ff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      )}
                      {i === 2 && (
                        /* bar-chart icon for citations */
                        <svg width="90" height="90" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path d="M3 3v18h18" stroke="#30D158" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                          <rect x="7" y="11" width="2" height="6" rx="0.5" fill="#30D158" />
                          <rect x="11" y="7" width="2" height="10" rx="0.5" fill="#30D158" />
                          <rect x="15" y="3" width="2" height="14" rx="0.5" fill="#30D158" />
                        </svg>
                      )}
                      {i === 3 && (
                        /* grid icon for classifications */
                        <svg width="90" height="90" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <rect x="3" y="3" width="7" height="7" stroke="#FFD60A" strokeWidth="1.2" rx="1" />
                          <rect x="14" y="3" width="7" height="7" stroke="#FFD60A" strokeWidth="1.2" rx="1" />
                          <rect x="3" y="14" width="7" height="7" stroke="#FFD60A" strokeWidth="1.2" rx="1" />
                          <rect x="14" y="14" width="7" height="7" stroke="#FFD60A" strokeWidth="1.2" rx="1" />
                        </svg>
                      )}
                      {i === 4 && (
                        /* open book icon for titles */
                        <svg width="90" height="90" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                          <path d="M3 19.5A2.5 2.5 0 0 1 5.5 17H11a2 2 0 0 1 2 2v.5" stroke="#2997ff" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
                          <path d="M21 19.5A2.5 2.5 0 0 0 18.5 17H13a2 2 0 0 0-2 2v.5" stroke="#2997ff" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
                          <path d="M3 6.5A2.5 2.5 0 0 1 5.5 4H11a2 2 0 0 1 2 2v.5" stroke="#2997ff" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
                          <path d="M21 6.5A2.5 2.5 0 0 0 18.5 4H13a2 2 0 0 0-2 2v.5" stroke="#2997ff" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      )}
                    </div>
                    <p style={{ color: 'rgb(245,245,247)', fontSize: 15, fontWeight: 600, margin: 0 }}>
                      <span>{col.labelLines[0]}</span>
                      {col.labelLines[1] && (
                        <>
                          <br />
                          <span>{col.labelLines[1]}</span>
                        </>
                      )}
                    </p>
                    <p style={{ color: 'rgb(232,232,237)', fontSize: 13, margin: '6px 0', fontFamily: '"SF Mono", "JetBrains Mono", "Fira Code", monospace', fontWeight: 600 }}>
                      Rows: {col.rows}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
