/**
 * @file page.tsx
 * @description Root landing page — single-page Apple catalog-style layout.
 * Four sections: Introduction, Phase 1, Phase 2, Phase 3.
 * Sticky NavBar with smooth scroll between sections.
 *
 * @module app
 */

import React from 'react';
import NavBar from '@/app/components/layout/NavBar';
import SectionNav from '@/app/components/ui/SectionNav';
import IntroSection from '@/app/components/pages/IntroSection';
import Phase1Section from '@/app/components/pages/Phase1Section';
import Phase2Section from '@/app/components/pages/Phase2Section';
import Phase3Section from '@/app/components/pages/Phase3Section';

export const dynamic = 'force-dynamic';

export default function Home() {
  return (
    <>
      <NavBar />
      <SectionNav />
      <main>
        <IntroSection />
        <Phase1Section />
        <Phase2Section />
        <Phase3Section />

        {/* ── Footer ── */}
        <footer
          style={{
            borderTop: '1px solid #3a3a3c',
            background: '#000000',
            padding: '32px 24px',
            textAlign: 'center',
            fontSize: '11px',
            color: '#a1a1a6',
            letterSpacing: '0.01em',
          }}
        >
          <p>Patent Technology Evolution — Research Capstone</p>
          <p style={{ marginTop: '4px' }}>
            Data source: PatentView / USPTO · 9,361,444 patents · 1976–2025
          </p>
        </footer>
      </main>
    </>
  );
}
