"""
Patch Phase2Section.tsx: replace the Early-Stage Features section
with the redesigned version.
Run: python tools/_patch_features.py
"""
import pathlib, re

TARGET = pathlib.Path("app/components/pages/Phase2Section.tsx")
content = TARGET.read_text(encoding="utf-8")

# ── locate boundary markers ────────────────────────────────────────────────────
MARKER_START = "── FEATURE CARDS ──"
MARKER_END   = "── FEATURE ENGINEERING DASHBOARD ──"

idx_start = content.index(MARKER_START) - 10   # back up to "      {/*"
idx_end   = content.index(MARKER_END)   - 10   # back up to "      {/*"

pre  = content[:idx_start]
post = content[idx_end:]

# ── helper component to inject before the export ──────────────────────────────
HELPER = '''\
/** Themed SVG icon per feature variable — top-right accent anchor on feature cards. */
function FeatureIcon({ variable, accent }: { variable: string; accent: string }) {
  if (variable === 'early_scale') return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <rect x="3" y="14.5" width="18" height="2.5" rx="1.25" fill={accent} opacity="0.9" />
      <rect x="3" y="10"   width="13" height="2.5" rx="1.25" fill={accent} opacity="0.55" />
      <rect x="3" y="5.5"  width="8"  height="2.5" rx="1.25" fill={accent} opacity="0.3" />
    </svg>
  );
  if (variable === 'early_growth_slope') return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <polyline points="3,18 8,11 13,14 21,5"  stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <polyline points="16,5 21,5 21,10"        stroke={accent} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
  if (variable === 'early_acceleration') return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M13 2L4 14h7l-1 8 9-12h-7l2-8z" stroke={accent} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
  if (variable === 'early_volatility') return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <polyline points="2,12 5.5,6 9.5,16 13.5,8 17.5,14 22,10" stroke={accent} strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
  if (variable === 'early_quality_z') return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
      <path d="M12 2l2.4 6.5H21l-5.4 4 2 6.5L12 15l-5.6 4 2-6.5L3 8.5h6.6L12 2z" fill={accent} opacity="0.85" />
    </svg>
  );
  return null;
}

'''

# inject helper before `export default async function Phase2Section`
EXPORT_MARKER = "export default async function Phase2Section() {"
assert EXPORT_MARKER in pre, "Export marker not found in pre-section"
pre = pre.replace(EXPORT_MARKER, HELPER + EXPORT_MARKER, 1)

# ── replacement section ───────────────────────────────────────────────────────
NEW_SECTION = '''\
      {/* ── FEATURE CARDS ── */}
      <section id="phase2-early-features" style={{ background: '#000000' }}>
        <div style={{ maxWidth: 1200, width: '100%', margin: '0 auto', padding: '48px 24px', boxSizing: 'border-box', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>

          {/* Eyebrow */}
          <p style={{ fontSize: '11px', letterSpacing: '0.3em', textTransform: 'uppercase', color: '#a1a1a6', textAlign: 'center', marginBottom: '12px' }}>
            Early-Stage Features
          </p>

          {/* Title */}
          <h3 style={{ fontSize: 'clamp(1.7rem, 3.5vw, 2.4rem)', fontWeight: 600, letterSpacing: '-0.02em', color: '#f5f5f7', textAlign: 'center', margin: '0 0 10px' }}>
            Five early signals. One consistent window.
          </h3>

          {/* Subtitle */}
          <p style={{ fontSize: '15px', color: '#8c8c8f', textAlign: 'center', margin: '0 0 22px', lineHeight: 1.55, maxWidth: 620 }}>
            Phase 2 uses five features from{' '}
            <span style={{ color: '#d1d1d6', fontWeight: 500 }}>Relative Years 0\u20132</span>{' '}
            to describe each cluster before later outcomes are observed.
          </p>

          {/* Compact metadata row — single lightweight bar */}
          <div style={{ display: 'inline-flex', alignItems: 'center', gap: 16, marginBottom: 36, fontSize: 12, color: '#6e6e73', background: '#111113', borderRadius: 8, padding: '6px 16px', border: '1px solid #2a2a2c' }}>
            <span><span style={{ color: '#a1a1a6', fontWeight: 600 }}>Window</span>{'\u00a0\u00b7 Relative Years 0\u20132'}</span>
            <span style={{ width: 1, height: 10, background: '#3a3a3c', display: 'inline-block', verticalAlign: 'middle' }} />
            <span><span style={{ color: '#a1a1a6', fontWeight: 600 }}>Rule</span>{'\u00a0\u00b7 Measured before future outcomes'}</span>
          </div>

          {/* 5-card single row — wraps responsively on small screens */}
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, minmax(180px, 1fr))', gap: 18, width: '100%', alignItems: 'stretch' }}>
            {FEATURES.map((f) => {
              const capturesMap: Record<string, string> = {
                early_scale:        'early footprint',
                early_growth_slope: 'early momentum',
                early_acceleration: 'change in momentum',
                early_volatility:   'early stability',
                early_quality_z:    'early citation quality',
              };
              const whyMap: Record<string, string> = {
                early_scale:        'larger starts may signal stronger initial take-up',
                early_growth_slope: 'rising activity is different from simply being large',
                early_acceleration: 'early growth can strengthen or fade quickly',
                early_volatility:   'steady emergence looks different from erratic emergence',
                early_quality_z:    'stronger patents can matter even at modest volume',
              };
              const captures = capturesMap[f.variable] ?? '';
              const why      = whyMap[f.variable] ?? '';

              return (
                <article
                  key={f.variable}
                  style={{
                    background:    '#1c1c1e',
                    borderRadius:  14,
                    padding:       '20px 18px 22px',
                    display:       'flex',
                    flexDirection: 'column',
                    minHeight:     252,
                    boxSizing:     'border-box',
                    position:      'relative',
                    border:        '1px solid #2a2a2c',
                  }}
                >
                  {/* Top-right accent icon */}
                  <div style={{ position: 'absolute', top: 14, right: 14, opacity: 0.75 }}>
                    <FeatureIcon variable={f.variable} accent={f.accent} />
                  </div>

                  {/* Badge + Title */}
                  <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10, paddingRight: 28, marginBottom: 14 }}>
                    <div style={{ minWidth: 26, height: 26, borderRadius: 7, background: 'rgba(0,0,0,0.28)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, marginTop: 1, border: `1px solid ${f.accent}40` }}>
                      <span style={{ fontSize: 10, fontWeight: 700, color: f.accent, lineHeight: 1 }}>{f.step}</span>
                    </div>
                    <div style={{ flex: 1 }}>
                      <div style={{ fontSize: 14, fontWeight: 700, color: '#f5f5f7', lineHeight: 1.3 }}>{f.title}</div>
                      <div style={{ fontFamily: "'SF Mono', 'JetBrains Mono', monospace", fontSize: 11, color: '#48484a', marginTop: 5, letterSpacing: '0.01em' }}>{f.variable}</div>
                    </div>
                  </div>

                  {/* Divider */}
                  <div style={{ height: 1, background: '#2a2a2c', marginBottom: 14 }} />

                  {/* Captures */}
                  <div style={{ marginBottom: 12 }}>
                    <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase' as const, letterSpacing: '0.12em', color: '#48484a', marginBottom: 3 }}>Captures</div>
                    <div style={{ fontSize: 13, color: '#a1a1a6', lineHeight: 1.4 }}>{captures}</div>
                  </div>

                  {/* Why it matters */}
                  <div>
                    <div style={{ fontSize: 10, fontWeight: 700, textTransform: 'uppercase' as const, letterSpacing: '0.12em', color: '#48484a', marginBottom: 3 }}>Why it matters</div>
                    <div style={{ fontSize: 13, color: '#8c8c8f', lineHeight: 1.4 }}>{why}</div>
                  </div>

                </article>
              );
            })}
          </div>

        </div>
      </section>

      '''

TARGET.write_text(pre + NEW_SECTION + post, encoding="utf-8")
print("Done. File written:", TARGET)
