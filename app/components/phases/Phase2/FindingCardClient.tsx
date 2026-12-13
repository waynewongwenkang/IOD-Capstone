'use client';

import React, { useState, useEffect } from 'react';

interface HypothesisEvidence {
  id: string;
  hypothesis: string;
  predictor: string;
  target: string;
  estimate: number | null;
  stdErr: number | null;
  statLabel: string;
  stat: number | null;
  pValue: number | null;
  ci95: string;
  ci99: string;
  significant: boolean;
  interpretation?: string;
  cardBg?: string;
  cardBorder?: string;
  accentColor?: string;
  title?: string;
  testType?: string;
  result?: string;
  takeaway?: string;
}

export default function FindingCardClient({ h }: { h: HypothesisEvidence }) {
  const mono: React.CSSProperties = { fontFamily: "'SF Mono', 'JetBrains Mono', monospace", fontSize: 12 };
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [artifacts, setArtifacts] = useState<any | null>(null);
  const [error, setError] = useState<string | null>(null);

  const modelMap: Record<string, string> = { H1: 'H1', H2: 'H2', H3: 'H3' };

  async function loadArtifacts() {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/phase2/analysis?model=${modelMap[h.id]}`);
      const json = await res.json();
      if (!json.success) throw new Error(json.error || 'failed');
      setArtifacts(json.data);
    } catch (e: any) {
      setError('Artifact unavailable');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    if (open && !artifacts && !loading) {
      loadArtifacts();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const cardStyle: React.CSSProperties = { background: h.cardBg, borderRadius: 12, padding: 16, border: `1px solid ${h.cardBorder}`, display: 'flex', flexDirection: 'column', justifyContent: 'space-between', minHeight: 210, position: 'relative' };

  return (
    <>
      <article style={cardStyle}>
        <div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 8 }}>
            <div style={{ width: 36, height: 36, borderRadius: 8, background: `${h.accentColor}14`, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ fontSize: 12, fontWeight: 800, color: h.accentColor }}>{h.id}</span>
            </div>
            <div style={{ flex: 1 }}>
              <div style={{ fontSize: 15, fontWeight: 700, color: '#f5f5f7' }}>{h.id} {h.title}</div>
              <div style={{ ...mono, color: '#6e6e73', marginTop: 4 }}>{h.predictor} → {h.target}</div>
            </div>
            <div style={{ fontSize: 11, fontWeight: 700, color: h.accentColor, background: `${h.accentColor}10`, padding: '4px 8px', borderRadius: 6 }}>{h.testType}</div>
          </div>

          <div style={{ height: 1, background: h.cardBorder, marginBottom: 10 }} />

          <div>
            <div style={{ fontSize: 10, fontWeight: 700, color: '#A7B0C0', textTransform: 'uppercase', marginBottom: 6 }}>Result</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: h.result === 'Weak relationship' ? '#a8c4a8' : h.accentColor }}>{h.result}</div>
          </div>
        </div>

        <div style={{ marginTop: 12, display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
          <div>
            <div style={{ fontSize: 10, fontWeight: 700, color: '#A7B0C0', textTransform: 'uppercase', marginBottom: 6 }}>Takeaway</div>
            <div style={{ fontSize: 13, fontWeight: 700, color: '#f5f5f7' }}>{h.takeaway}</div>
          </div>

          <div style={{ marginLeft: 12 }}>
            <button
              onClick={() => setOpen(true)}
              style={{
                background: 'transparent',
                border: '1px solid rgba(255,255,255,0.06)',
                color: '#c0c0c8',
                padding: '8px 12px',
                borderRadius: 8,
                cursor: 'pointer',
                fontSize: 13,
              }}
            >
              View analysis
            </button>
          </div>
        </div>
      </article>

      {open && (
        <div style={{ position: 'fixed', top: 0, right: 0, height: '100vh', width: 640, maxWidth: '80vw', background: '#0b0b0d', boxShadow: '-24px 0 48px rgba(0,0,0,0.6)', zIndex: 9999, padding: 20, overflowY: 'auto' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
            <div>
              <div style={{ fontSize: 16, fontWeight: 700, color: '#f5f5f7' }}>{h.id} {h.title} analysis</div>
              <div style={{ fontSize: 13, color: '#a1a1a6', marginTop: 6 }}>{h.testType === 'Logit' ? 'Multivariable Logit' : 'Multivariable OLS'} · <span style={{ fontFamily: "'SF Mono', 'JetBrains Mono', monospace" }}>{h.predictor} → {h.target}</span></div>
            </div>
            <div>
              <button onClick={() => setOpen(false)} style={{ background: 'transparent', border: 'none', color: '#a1a1a6', cursor: 'pointer', fontSize: 16 }}>✕</button>
            </div>
          </div>

          <hr style={{ border: 'none', height: 1, background: '#121214', margin: '8px 0 16px' }} />

          {/* A. Analysis design */}
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#6e6e73', textTransform: 'uppercase', marginBottom: 8 }}>Analysis design</div>
            <div style={{ background: '#050506', border: '1px solid #121214', borderRadius: 8, padding: 12 }}>
              <div style={{ fontSize: 13, color: '#a1a1a6', marginBottom: 6 }}>Phase 2 uses a two-layer design:</div>
              <ol style={{ margin: 0, paddingLeft: 18, fontSize: 13, color: '#a1a1a6', lineHeight: 1.6 }}>
                <li>a baseline multivariable test for the focal hypothesis</li>
                <li>a supporting comparison view using standardized coefficients and model performance</li>
              </ol>
            </div>
          </div>

          <hr style={{ border: 'none', height: 1, background: '#121214', margin: '8px 0 16px' }} />

          {/* B. Baseline test */}
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#6e6e73', textTransform: 'uppercase', marginBottom: 8 }}>Baseline test</div>
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
              <div style={{ fontSize: 13, color: '#f5f5f7' }}>Family: <span style={{ fontWeight: 700 }}>{h.testType === 'Logit' ? 'Multivariable Logit' : 'Multivariable OLS'}</span></div>
              <div style={{ fontSize: 13, color: '#f5f5f7' }}>Outcome: <span style={{ fontFamily: "'SF Mono', 'JetBrains Mono', monospace" }}>{h.target}</span></div>
              <div style={{ fontSize: 13, color: '#f5f5f7' }}>Focal predictor: <span style={{ fontFamily: "'SF Mono', 'JetBrains Mono', monospace" }}>{h.predictor}</span></div>
            </div>

            <div style={{ marginTop: 10, display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {['early_scale','early_growth_slope','early_acceleration','early_volatility','early_quality_z'].map((c) => (
                <div key={c} style={{ fontFamily: "'SF Mono', 'JetBrains Mono', monospace", fontSize: 12, color: '#c0c0c8', background: '#050506', border: '1px solid #121214', padding: '6px 10px', borderRadius: 8 }}>{c}</div>
              ))}
            </div>
          </div>

          <hr style={{ border: 'none', height: 1, background: '#121214', margin: '8px 0 16px' }} />

          {/* Supporting comparison */}
          <div style={{ marginBottom: 10, fontSize: 12, color: '#6e6e73' }}>
            Supporting comparison view for relative signal strength within the selected model.
          </div>

          {/* C. Selected model coefficients */}
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#6e6e73', textTransform: 'uppercase', marginBottom: 8 }}>Selected model coefficients</div>

            {loading && !artifacts && <div style={{ color: '#a1a1a6' }}>Loading...</div>}
            {error && <div style={{ color: '#a1a1a6' }}>{error}</div>}

            {artifacts && (
              <div style={{ overflowX: 'auto' }}>
                {(() => {
                  const FEATURES = ['early_scale','early_growth_slope','early_acceleration','early_volatility','early_quality_z'];
                  const focal = h.id === 'H1' ? 'early_growth_slope' : (h.id === 'H2' ? 'early_scale' : 'early_quality_z');

                  // Use transformed payload from coefDebug (shape: {feature, value}) — the backend
                  // already ran the correct DuckDB query and transformed rows to this exact shape.
                  // Fall back to reconstructing from raw coefTable only if coefDebug is absent.
                  const transformed: { feature: string; value: number | null }[] = artifacts.coefDebug?.transformed ?? [];
                  const useTransformed = transformed.length > 0;

                  const coefficientRows: { feature: string; value: number | null }[] = useTransformed
                    ? FEATURES.map((feat) => {
                        const t = transformed.find((r) => r.feature === feat);
                        return { feature: feat, value: t ? t.value : null };
                      })
                    : FEATURES.map((feat) => ({ feature: feat, value: null }));

                  // Debug: confirm render receives correct payload
                  console.log('[Phase2 Drawer Render] rows =', coefficientRows);

                  const hasNulls = coefficientRows.some((r) => r.value == null || Number.isNaN(r.value as number));

                  return (
                    <>
                      {hasNulls && (
                        <div style={{ marginBottom: 8, color: '#FFD60A' }}>
                          Warning: some coefficient values are null or NaN — check server console for [Phase2 Drawer Debug] logs.
                          Raw coefDebug: {JSON.stringify(artifacts.coefDebug?.note ?? 'no note')}
                        </div>
                      )}

                      <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                        <thead>
                          <tr style={{ textAlign: 'left', color: '#a1a1a6' }}>
                            <th style={{ padding: '6px 8px' }}>Feature</th>
                            <th style={{ padding: '6px 8px' }}>Standardized beta</th>
                          </tr>
                        </thead>
                        <tbody>
                          {coefficientRows.map((row) => {
                            const isFocal = row.feature === focal;
                            const displayValue =
                              row.value == null || Number.isNaN(row.value)
                                ? 'n/a'
                                : row.value.toFixed(3);
                            return (
                              <tr key={row.feature} style={{ borderTop: '1px solid #121214' }}>
                                <td style={{ padding: '8px', fontFamily: "'SF Mono', 'JetBrains Mono', monospace", color: isFocal ? '#f5f5f7' : '#c0c0c8' }}>{row.feature}</td>
                                <td style={{ padding: '8px', color: isFocal ? '#30D158' : '#6e6e73', fontWeight: isFocal ? 700 : 400 }}>{displayValue}</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </>
                  );
                })()}
              </div>
            )}
          </div>

          <hr style={{ border: 'none', height: 1, background: '#121214', margin: '8px 0 16px' }} />

          {/* SECTION D - Selected model performance */}
          <div style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: '#6e6e73', textTransform: 'uppercase', marginBottom: 8 }}>Selected model performance</div>
            {artifacts && (
              <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
                {(() => {
                  // Choose single relevant metric per hypothesis
                  const perfRows = artifacts.perf || [];
                  let metricRow = null;
                  if (h.id === 'H1') {
                    metricRow = perfRows.find((p: any) => /ROC/i.test(p.metric));
                  } else {
                    // H2 or H3 -> R2/R²
                    metricRow = perfRows.find((p: any) => /R\s*2|R²/i.test(p.metric));
                  }
                  if (!metricRow) metricRow = perfRows[0] || null;
                  return metricRow ? (
                    <div style={{ background: '#050506', border: '1px solid #121214', padding: '8px 10px', borderRadius: 8 }}>
                      <div style={{ fontSize: 11, color: '#a1a1a6' }}>{metricRow.metric}</div>
                      <div style={{ fontSize: 14, fontWeight: 700, color: '#f5f5f7' }}>{metricRow.value != null ? Number(metricRow.value).toFixed(3) : 'n/a'}</div>
                    </div>
                  ) : (
                    <div style={{ color: '#6e6e73' }}>Artifact unavailable</div>
                  );
                })()}
              </div>
            )}
            {!artifacts && loading && <div style={{ color: '#a1a1a6' }}>Loading metrics…</div>}
            <div style={{ marginTop: 10, fontSize: 12, color: '#6e6e73' }}>Performance shown here is the model-level metric for the selected test.</div>
          </div>

          {h.id === 'H1' && (
            <>
              <hr style={{ border: 'none', height: 1, background: '#121214', margin: '8px 0 16px' }} />

              {/* E. Method note (H1 only) */}
              <div style={{ marginBottom: 14 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#6e6e73', textTransform: 'uppercase', marginBottom: 8 }}>Method note</div>
                <div style={{ fontSize: 12, color: '#6e6e73' }}>
                  Confusion matrix is not shown because Phase 2 uses coefficient interpretation and ROC-AUC rather than threshold classification.
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </>
  );
}
