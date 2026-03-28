"""
Replaces the phase2-later-outcomes block in Phase2Section.tsx with the new
combined Phase 2 Design page (outcomes + hypotheses, fixed 2561x989 canvas).
"""

NEW_BLOCK = r"""      {/* ── PHASE 2 DESIGN — combined outcomes + hypotheses, fixed canvas ── */}
      {/*
       * Notebook mappings (LOCKED):
       *   H1 Momentum : early_growth_slope  → sustained_growth
       *   H2 Scale    : early_scale         → Y_total_impact
       *   H3 Quality  : early_quality_z     → Y_avg_quality
       */}
      <div
        id="phase2-later-outcomes"
        style={{
          background: '#000000',
          width: '2561px',
          height: '989px',
          overflow: 'hidden',
          padding: '48px 24px',
          display: 'flex',
          alignItems: 'center',
        }}
      >
        <div style={{ maxWidth: '1200px', margin: '0 auto', width: '100%', display: 'flex', flexDirection: 'column', gap: '22px' }}>

          {/* A. Header block */}
          <div style={{ textAlign: 'center' }}>
            <p style={{ fontSize: '11px', letterSpacing: '0.3em', textTransform: 'uppercase', color: '#a1a1a6', margin: '0 0 10px' }}>
              PHASE 2 DESIGN
            </p>
            <h3 style={{ fontSize: 'clamp(1.5rem, 2.8vw, 2rem)', fontWeight: 600, letterSpacing: '-0.02em', color: '#f5f5f7', margin: '0 0 8px' }}>
              Phase 2 tests whether early signals predict three later outcomes
            </h3>
            <p style={{ fontSize: '14px', color: '#a1a1a6', margin: '0 auto', maxWidth: '680px', lineHeight: 1.45 }}>
              Early-stage cluster features from Years 0–2 are tested against three distinct later outcomes: survival, total impact, and future quality.
            </p>
          </div>

          {/* B. Later Outcomes row */}
          <div>
            <p style={{ fontSize: '10px', letterSpacing: '0.22em', textTransform: 'uppercase', color: '#6e6e73', margin: '0 0 10px', textAlign: 'center' }}>
              LATER OUTCOMES
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>

              {/* Outcome 01 — Survival */}
              <article style={{ background: '#1d1d1f', borderRadius: 12, padding: '16px 18px', border: '1px solid #272728', boxShadow: '0 4px 16px rgba(0,0,0,0.4)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 8, background: 'rgba(47,179,119,0.08)', display: 'flex', alignItems: 'center', justifyContent: 'center', borderTop: '2px solid rgba(123,211,137,0.18)', flexShrink: 0 }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                      <path d="M12 2l7 3v5c0 5-3.5 9.75-7 12-3.5-2.25-7-7-7-12V5l7-3z" fill="#84c996" />
                      <path d="M8 13l2-3 3 4 4-6" stroke="#2f8f4c" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                    </svg>
                  </div>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: '#f5f5f7', lineHeight: 1 }}>Survival</div>
                    <div style={{ fontFamily: "'SF Mono', 'JetBrains Mono', monospace", fontSize: 11, color: '#7bd389', marginTop: 4 }}>sustained_growth</div>
                  </div>
                </div>
                <div style={{ height: 1, background: '#272728', marginBottom: 10 }} />
                <div style={{ fontSize: 13, color: '#a1a1a6', lineHeight: 1.5 }}>
                  Binary later outcome indicating whether a cluster remains active rather than tapering off.
                </div>
              </article>

              {/* Outcome 02 — Impact */}
              <article style={{ background: '#1d1d1f', borderRadius: 12, padding: '16px 18px', border: '1px solid #272728', boxShadow: '0 4px 16px rgba(0,0,0,0.4)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 8, background: 'rgba(255,190,110,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center', borderTop: '2px solid rgba(212,166,87,0.15)', flexShrink: 0 }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                      <path d="M3 7l3 10h12l3-10-6 3-3-4-3 4-6-3z" fill="#d4a657" />
                      <path d="M7 11l5 3 5-3" stroke="#b98f42" strokeWidth="0.9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                    </svg>
                  </div>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: '#f5f5f7', lineHeight: 1 }}>Impact</div>
                    <div style={{ fontFamily: "'SF Mono', 'JetBrains Mono', monospace", fontSize: 11, color: '#d4a657', marginTop: 4 }}>Y_total_impact</div>
                  </div>
                </div>
                <div style={{ height: 1, background: '#272728', marginBottom: 10 }} />
                <div style={{ fontSize: 13, color: '#a1a1a6', lineHeight: 1.5 }}>
                  Continuous later outcome capturing long-term total citation impact.
                </div>
              </article>

              {/* Outcome 03 — Future Quality */}
              <article style={{ background: '#1d1d1f', borderRadius: 12, padding: '16px 18px', border: '1px solid #272728', boxShadow: '0 4px 16px rgba(0,0,0,0.4)' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 10 }}>
                  <div style={{ width: 36, height: 36, borderRadius: 8, background: 'rgba(122,208,230,0.06)', display: 'flex', alignItems: 'center', justifyContent: 'center', borderTop: '2px solid rgba(122,208,230,0.15)', flexShrink: 0 }}>
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                      <path d="M12 2l4 6-4 8-4-8 4-6z" fill="#7ad0e6" />
                      <path d="M12 6v2M14 8l-2 2-2-2" stroke="#59b8da" strokeWidth="0.9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                    </svg>
                  </div>
                  <div>
                    <div style={{ fontSize: 15, fontWeight: 700, color: '#f5f5f7', lineHeight: 1 }}>Future Quality</div>
                    <div style={{ fontFamily: "'SF Mono', 'JetBrains Mono', monospace", fontSize: 11, color: '#7ad0e6', marginTop: 4 }}>Y_avg_quality</div>
                  </div>
                </div>
                <div style={{ height: 1, background: '#272728', marginBottom: 10 }} />
                <div style={{ fontSize: 13, color: '#a1a1a6', lineHeight: 1.5 }}>
                  Continuous later outcome capturing long-term average quality.
                </div>
              </article>

            </div>
          </div>

          {/* C. Hypotheses row */}
          <div>
            <p style={{ fontSize: '10px', letterSpacing: '0.22em', textTransform: 'uppercase', color: '#6e6e73', margin: '0 0 10px', textAlign: 'center' }}>
              HYPOTHESES
            </p>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '16px' }}>

              {/* H1 Momentum */}
              <article style={{ background: '#0e1a14', borderRadius: 12, padding: '16px 18px', border: '1px solid #1a2e22', boxShadow: '0 4px 16px rgba(0,0,0,0.4)' }}>
                <div style={{ marginBottom: 10 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: '#f5f5f7', lineHeight: 1, marginBottom: 6 }}>H1 Momentum</div>
                  <div style={{ fontFamily: "'SF Mono', 'JetBrains Mono', monospace", fontSize: 11, color: '#7bd389', background: 'rgba(47,179,119,0.08)', display: 'inline-block', padding: '3px 8px', borderRadius: 4 }}>
                    early_growth_slope → sustained_growth
                  </div>
                </div>
                <div style={{ height: 1, background: '#1a2e22', marginBottom: 10 }} />
                <div style={{ fontSize: 13, color: '#a1a1a6', lineHeight: 1.5 }}>
                  Tests whether faster early growth is associated with survival.
                </div>
              </article>

              {/* H2 Scale */}
              <article style={{ background: '#1a160a', borderRadius: 12, padding: '16px 18px', border: '1px solid #2e2610', boxShadow: '0 4px 16px rgba(0,0,0,0.4)' }}>
                <div style={{ marginBottom: 10 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: '#f5f5f7', lineHeight: 1, marginBottom: 6 }}>H2 Scale</div>
                  <div style={{ fontFamily: "'SF Mono', 'JetBrains Mono', monospace", fontSize: 11, color: '#d4a657', background: 'rgba(212,166,87,0.08)', display: 'inline-block', padding: '3px 8px', borderRadius: 4 }}>
                    early_scale → Y_total_impact
                  </div>
                </div>
                <div style={{ height: 1, background: '#2e2610', marginBottom: 10 }} />
                <div style={{ fontSize: 13, color: '#a1a1a6', lineHeight: 1.5 }}>
                  Tests whether larger early scale is associated with greater later impact.
                </div>
              </article>

              {/* H3 Quality */}
              <article style={{ background: '#091418', borderRadius: 12, padding: '16px 18px', border: '1px solid #122028', boxShadow: '0 4px 16px rgba(0,0,0,0.4)' }}>
                <div style={{ marginBottom: 10 }}>
                  <div style={{ fontSize: 15, fontWeight: 700, color: '#f5f5f7', lineHeight: 1, marginBottom: 6 }}>H3 Quality</div>
                  <div style={{ fontFamily: "'SF Mono', 'JetBrains Mono', monospace", fontSize: 11, color: '#7ad0e6', background: 'rgba(122,208,230,0.06)', display: 'inline-block', padding: '3px 8px', borderRadius: 4 }}>
                    early_quality_z → Y_avg_quality
                  </div>
                </div>
                <div style={{ height: 1, background: '#122028', marginBottom: 10 }} />
                <div style={{ fontSize: 13, color: '#a1a1a6', lineHeight: 1.5 }}>
                  Tests whether stronger early quality is associated with higher future quality.
                </div>
              </article>

            </div>
          </div>

          {/* D. Footer strip */}
          <p style={{ textAlign: 'center', fontSize: '12px', color: '#6e6e73', margin: 0, lineHeight: 1.4 }}>
            Each hypothesis links one early signal to one later outcome, so the tests are directly interpretable.
          </p>

        </div>
      </div>"""

TARGET = r"c:\Users\Wayne\OneDrive\IOD Capstone\app\components\pages\Phase2Section.tsx"

content = open(TARGET, encoding='utf-8').read()

start_marker = "      {/* \u2500\u2500 LATER OUTCOMES \u2014 later outcome definitions"
end_marker = "      {/* Hypotheses section removed per request */}"

start_idx = content.find(start_marker)
end_idx = content.find(end_marker) + len(end_marker)

assert start_idx != -1, "start_marker not found"
assert end_idx > len(end_marker), "end_marker not found"

new_content = content[:start_idx] + NEW_BLOCK + content[end_idx:]
open(TARGET, 'w', encoding='utf-8').write(new_content)
print(f"Done. Replaced chars {start_idx}..{end_idx}. New file size: {len(new_content)}")
