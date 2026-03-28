/**
 * @file Phase3ClosingSection.tsx
 * @description Phase 3 closing subsection — Limitations and Applications.
 *
 * Closes Phase 3 with three parallel summary cards:
 *   1. Potential applications of the framework
 *   2. Current limitations
 *   3. How this can improve
 *
 * No charts, metrics, or methodology repetition. Copy is fixed and must
 * not drift from the approved content.
 *
 * @module components/phases/Phase3ScoringSummary
 */

const APPLICATIONS = [
  'Can support a technology transfer or innovation office in screening emerging technology areas',
  'Helps compare clusters when assessing potential commercial relevance or downstream market interest',
  'Provides an interpretable first-pass signal before deeper expert review',
  'Supports portfolio discussion by combining ranking, search, terms, and representative patents',
] as const;

const LIMITATIONS = [
  'Based on patent data only, which does not capture the full innovation or market landscape',
  'Cluster interpretation still relies partly on TF-IDF, a statistical term-weighting method that highlights distinctive words through frequency patterns rather than deeper semantic meaning',
  'As a result, some cluster names and top terms may remain mathematically relevant but less intuitive for human interpretation',
] as const;

const IMPROVEMENTS = [
  'Replace or augment TF-IDF-based interpretation with richer embedding-based representations, such as BERT-derived sentence embeddings',
  'Add broader text context beyond top terms, such as representative titles or abstracts',
  'Expand beyond patents by incorporating market, funding, or research signals where appropriate',
] as const;

// ── Design tokens (consistent with Phase 3 palette) ───────────────────────────
const BG_SECTION    = '#0b0b0d';
const BG_CARD       = '#111113';
const BORDER_DIM    = '#2c2c2e';
const BORDER_ACCENT = '#3a3a3c';
const TEXT_PRIMARY  = '#f5f5f7';
const TEXT_BODY     = '#d1d1d6';
const TEXT_SUPPORT  = '#a1a1a6';
const TEXT_MUTED    = '#6e6e73';
const ACCENT_BLUE   = '#2997ff';
const ACCENT_AMBER  = '#ff9f0a';
const ACCENT_GREEN  = '#30d158';

/**
 * Phase3ClosingSection
 *
 * Server Component — no hooks, no browser APIs.
 * Placed as the final subsection of the Phase 3 page, after PseudoSemanticSection.
 */
export default function Phase3ClosingSection() {
  return (
    <div
      style={{
        background: BG_SECTION,
        padding: '48px 24px',
        minHeight: 'calc(100vh - 52px)',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
      }}
    >
      <div style={{ maxWidth: '1200px', margin: '0 auto', width: '100%' }}>

        {/* ── Header ─────────────────────────────────────────────────────── */}
        <div style={{ marginBottom: '32px' }}>
          <p
            style={{
              fontSize: '11px',
              fontWeight: 700,
              letterSpacing: '0.28em',
              textTransform: 'uppercase',
              color: ACCENT_BLUE,
              marginBottom: '8px',
            }}
          >
            Limitations and Applications
          </p>
          <h3
            style={{
              fontSize: 'clamp(1.4rem, 3vw, 1.9rem)',
              fontWeight: 600,
              letterSpacing: '-0.025em',
              lineHeight: 1.1,
              color: TEXT_PRIMARY,
              marginBottom: '12px',
            }}
          >
            How This Framework Can Be Used — and How It Can Improve
          </h3>
          <p
            style={{
              fontSize: '14px',
              color: TEXT_BODY,
              lineHeight: 1.6,
              maxWidth: '640px',
            }}
          >
            Phase 3 provides a structured relative assessment of emerging technology clusters that
            can support early technology evaluation under uncertainty.
          </p>
        </div>

        {/* ── Three-card row ──────────────────────────────────────────────── */}
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
            gap: '18px',
            alignItems: 'start',
          }}
        >

          {/* ── Card 1 — Potential Applications ────────────────────────── */}
          <div
            style={{
              background: BG_CARD,
              border: `1px solid ${BORDER_ACCENT}`,
              borderTop: `2px solid ${ACCENT_BLUE}`,
              borderRadius: '16px',
              padding: '22px 22px 20px',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <p
              style={{
                fontSize: '11px',
                fontWeight: 700,
                letterSpacing: '0.09em',
                textTransform: 'uppercase',
                color: ACCENT_BLUE,
                marginBottom: '16px',
              }}
            >
              Potential applications
            </p>

            <ul
              style={{
                margin: 0,
                padding: 0,
                listStyle: 'none',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                flexGrow: 1,
              }}
            >
              {APPLICATIONS.map((text) => (
                <li
                  key={text}
                  style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}
                >
                  <span
                    style={{
                      width: '5px',
                      height: '5px',
                      borderRadius: '50%',
                      background: ACCENT_BLUE,
                      flexShrink: 0,
                      marginTop: '7px',
                    }}
                  />
                  <span style={{ fontSize: '13px', color: TEXT_BODY, lineHeight: 1.55 }}>
                    {text}
                  </span>
                </li>
              ))}
            </ul>

            <p
              style={{
                fontSize: '12px',
                color: TEXT_SUPPORT,
                lineHeight: 1.55,
                marginTop: '16px',
                paddingTop: '14px',
                borderTop: `1px solid ${BORDER_DIM}`,
              }}
            >
              Most useful as an intelligence and prioritization layer, not a replacement for expert
              judgement.
            </p>
          </div>

          {/* ── Card 2 — Current Limitations ───────────────────────────── */}
          <div
            style={{
              background: BG_CARD,
              border: `1px solid ${BORDER_ACCENT}`,
              borderTop: `2px solid ${ACCENT_AMBER}`,
              borderRadius: '16px',
              padding: '22px 22px 20px',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <p
              style={{
                fontSize: '11px',
                fontWeight: 700,
                letterSpacing: '0.09em',
                textTransform: 'uppercase',
                color: ACCENT_AMBER,
                marginBottom: '16px',
              }}
            >
              Current limitations
            </p>

            <ul
              style={{
                margin: 0,
                padding: 0,
                listStyle: 'none',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
              }}
            >
              {LIMITATIONS.map((text) => (
                <li
                  key={text}
                  style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}
                >
                  <span
                    style={{
                      fontSize: '12px',
                      color: TEXT_MUTED,
                      flexShrink: 0,
                      marginTop: '1px',
                      lineHeight: 1.55,
                    }}
                  >
                    —
                  </span>
                  <span style={{ fontSize: '13px', color: TEXT_BODY, lineHeight: 1.55 }}>
                    {text}
                  </span>
                </li>
              ))}
            </ul>
          </div>

          {/* ── Card 3 — How This Can Improve ──────────────────────────── */}
          <div
            style={{
              background: BG_CARD,
              border: `1px solid ${BORDER_ACCENT}`,
              borderTop: `2px solid ${ACCENT_GREEN}`,
              borderRadius: '16px',
              padding: '22px 22px 20px',
              display: 'flex',
              flexDirection: 'column',
            }}
          >
            <p
              style={{
                fontSize: '11px',
                fontWeight: 700,
                letterSpacing: '0.09em',
                textTransform: 'uppercase',
                color: ACCENT_GREEN,
                marginBottom: '16px',
              }}
            >
              How this can improve
            </p>

            <ul
              style={{
                margin: 0,
                padding: 0,
                listStyle: 'none',
                display: 'flex',
                flexDirection: 'column',
                gap: '12px',
                flexGrow: 1,
              }}
            >
              {IMPROVEMENTS.map((text) => (
                <li
                  key={text}
                  style={{ display: 'flex', gap: '10px', alignItems: 'flex-start' }}
                >
                  <span
                    style={{
                      width: '5px',
                      height: '5px',
                      borderRadius: '50%',
                      background: ACCENT_GREEN,
                      flexShrink: 0,
                      marginTop: '7px',
                    }}
                  />
                  <span style={{ fontSize: '13px', color: TEXT_BODY, lineHeight: 1.55 }}>
                    {text}
                  </span>
                </li>
              ))}
            </ul>

            <p
              style={{
                fontSize: '12px',
                color: TEXT_SUPPORT,
                lineHeight: 1.55,
                marginTop: '16px',
                paddingTop: '14px',
                borderTop: `1px solid ${BORDER_DIM}`,
              }}
            >
              Future versions can move from keyword-heavy interpretation toward richer semantic and
              multi-source technology intelligence.
            </p>
          </div>

        </div>
      </div>
    </div>
  );
}
