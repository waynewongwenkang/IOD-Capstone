/**
 * @file HypothesesPage.tsx
 * @description Standalone Central Hypotheses page rendered as its own route.
 * @module hypotheses
 * @created 2026-02-21
 * @modified 2026-02-21
 *
 * @notes
 * - Mirrors the card layout and styles from the landing page attachment.
 */

export default function Page() {
  return (
    <main style={{ background: 'rgb(0,0,0)', padding: '80px 24px', minHeight: 'calc(-52px + 100vh)', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ maxWidth: 1200, margin: '0 auto', padding: '0 12px' }}>
        <div>
          <p style={{ fontSize: 11, letterSpacing: '0.3em', textTransform: 'uppercase', color: 'rgb(110,110,115)', textAlign: 'center', marginBottom: 16 }}>Central Hypotheses</p>
          <h2 style={{ fontSize: 'clamp(2rem, 5vw, 3rem)', fontWeight: 600, letterSpacing: '-0.02em', lineHeight: 1.1, color: 'rgb(245,245,247)', textAlign: 'center', marginBottom: 48 }}>Two questions. One dataset.</h2>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: 20 }}>
            <div style={{ background: 'rgb(29,29,31)', border: '1px solid rgb(58,58,60)', borderRadius: 18, padding: 32, transition: 'transform 0.3s, box-shadow 0.3s', minHeight: 400, display: 'flex', flexDirection: 'column' }}>
              <span style={{ display: 'inline-block', background: 'rgba(41,151,255,0.15)', color: 'rgb(41,151,255)', borderRadius: 8, padding: '4px 10px', fontSize: 12, fontWeight: 600, letterSpacing: '0.05em', marginBottom: 16 }}>H1</span>
              <h3 style={{ fontSize: 17, fontWeight: 600, color: 'rgb(245,245,247)', marginBottom: 12, lineHeight: 1.3 }}>Citation Influence Hypothesis</h3>
              <p style={{ fontSize: 14, lineHeight: 1.65, color: 'rgb(161,161,166)' }}>Technology clusters that accumulate higher forward citations per patent are more likely to exhibit sustained long-term growth. Citations are treated as a proxy for technological influence, not economic success.</p>
            </div>
            <div style={{ background: 'rgb(29,29,31)', border: '1px solid rgb(58,58,60)', borderRadius: 18, padding: 32, transition: 'transform 0.3s, box-shadow 0.3s', minHeight: 400, display: 'flex', flexDirection: 'column' }}>
              <span style={{ display: 'inline-block', background: 'rgba(41,151,255,0.15)', color: 'rgb(41,151,255)', borderRadius: 8, padding: '4px 10px', fontSize: 12, fontWeight: 600, letterSpacing: '0.05em', marginBottom: 16 }}>H2</span>
              <h3 style={{ fontSize: 17, fontWeight: 600, color: 'rgb(245,245,247)', marginBottom: 12, lineHeight: 1.3 }}>Early Signal Hypothesis</h3>
              <p style={{ fontSize: 14, lineHeight: 1.65, color: 'rgb(161,161,166)' }}>Early-stage citation intensity, measured within a fixed post-publication window, is positively associated with the likelihood of sustained growth in a technology cluster.</p>
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
