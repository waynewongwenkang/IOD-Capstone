/**
 * @file IntroSection.tsx
 * @description Introduction section — full-viewport hero with prominent visual,
 * research question, hypotheses, and objective. Apple AirPods Max dark aesthetic.
 *
 * @module pages
 * @inputs None — static content
 * @outputs JSX introduction section with id="introduction"
 */

"use client";

import React, { useEffect, useRef } from 'react';
// navigation controls removed per design — no SectionNav
import { PHASES } from '@/constants/analysis';
// Placeholder hero image (Steve Jobs, TNW 2010) stored in public/images/hero-steve-jobs.jpg
// Source: Julia de Boer / The Next Web — licensed CC BY-SA 2.0 via Wikimedia Commons
// File URL: https://upload.wikimedia.org/wikipedia/commons/f/f9/Steve_Jobs_is_a_genius_-_TNW_Conference_2010_-_Day_2_%284562970384%29.jpg

/**
 * IntroSection
 *
 * Apple product-page-style introduction. Full-viewport dark hero with:
 * - Atmospheric visual background (CSS network pattern)
 * - Large display headline
 * - Research question subhead
 * - CTA pills
 * - Two hypothesis cards
 * - Objective statement
 *
 * @returns {JSX.Element}
 */
export default function IntroSection() {
  const contentRef = useRef<HTMLDivElement | null>(null);
  
  // per-section split scroll controls intentionally removed

  useEffect(() => {
    const el = contentRef.current;
    if (!el) return;
    // small entrance animation via CSS class defined in globals.css
    el.classList.add('animate-fade-in-up');
    const children = Array.from(el.querySelectorAll('.animate-fade-in-up-delay-1'));
    children.forEach((c, i) => {
      (c as HTMLElement).style.opacity = '0';
      setTimeout(() => ((c as HTMLElement).style.opacity = '1'), 150 * (i + 1));
    });
  }, []);

  return (
    <section
      id="introduction"
      style={{
        background: '#000000',
        minHeight: '100vh',
        paddingTop: '52px', // nav height
      }}
    >
      {/* ── HERO ── */}
      <div
        style={{
          position: 'relative',
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
          padding: '0 24px',
          textAlign: 'center',
        }}
      >
        {/* Atmospheric glow */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            background:
              'radial-gradient(ellipse 80% 55% at 50% 115%, rgba(41,151,255,0.18) 0%, transparent 70%)',
            pointerEvents: 'none',
          }}
        />
        {/* Prominent figure (decorative SVG) */}
        <div aria-hidden style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
          {/* Local placeholder image stored in public/images/hero-steve-jobs.jpg (Wikimedia Commons, CC BY-SA 2.0) */}
          <img src="/images/hero-steve-jobs.jpg" alt="Steve Jobs placeholder" className="hero-figure" style={{ width: '100%', height: '100%', maxWidth: 1200, objectFit: 'cover', opacity: 0.08 }} />
        </div>

        {/* Abstract tech network visual — "prominent figure" */}
        <div
          aria-hidden="true"
          style={{
            position: 'absolute',
            inset: 0,
            opacity: 0.07,
            backgroundImage: `
              radial-gradient(circle at 25% 35%, #2997ff 1px, transparent 1px),
              radial-gradient(circle at 75% 25%, #2997ff 1px, transparent 1px),
              radial-gradient(circle at 50% 60%, #2997ff 1px, transparent 1px),
              radial-gradient(circle at 20% 70%, #2997ff 1px, transparent 1px),
              radial-gradient(circle at 80% 65%, #2997ff 1px, transparent 1px),
              radial-gradient(circle at 60% 85%, #2997ff 1px, transparent 1px)
            `,
            backgroundSize: '350px 350px, 280px 280px, 400px 400px, 320px 320px, 250px 250px, 380px 380px',
            pointerEvents: 'none',
          }}
        />

        {/* Content */}
        <div id="intro-content" ref={contentRef} style={{ position: 'relative', zIndex: 10, maxWidth: '1200px', padding: '0 12px' }}>
          {/* Eyebrow */}
          <p
            style={{
              fontSize: '11px',
              fontWeight: 400,
              letterSpacing: '0.3em',
              textTransform: 'uppercase',
              color: '#a1a1a6',
              marginBottom: '16px',
            }}
          >
            Research Capstone
          </p>

          {/* Display headline */}
          <h1
            style={{
              fontSize: 'clamp(3rem, 5.8vw, 6.2rem)',
              fontWeight: 600,
              lineHeight: 1.02,
              letterSpacing: '-0.02em',
              color: '#f5f5f7',
              marginBottom: '8px',
              textAlign: 'center',
            }}
          >
            The Challenge of Anticipating
            <br />
            <span style={{ color: '#2997ff' }}>New Tech Growth</span>
          </h1>

          {/* Research question */}
          <p
            style={{
              fontSize: 'clamp(1rem, 1.8vw, 1.2rem)',
              fontWeight: 300,
              lineHeight: 1.6,
              color: '#a1a1a6',
              maxWidth: '760px',
              margin: '0 auto 16px',
            }}
          >
            Can early-stage signals from technology data be used to estimate which
            technologies are more likely to experience sustained long-term growth?
          </p>

          {/* CTA Pills */}
          <div
            className="animate-fade-in-up-delay-1"
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '16px',
              justifyContent: 'center',
              marginBottom: '20px',
            }}
          >
            <a
              href="#problem-statement"
              className="animate-fade-in-up-delay-1"
              style={{
                display: 'inline-block',
                background: 'transparent',
                color: '#2997ff',
                border: '1px solid #2997ff',
                borderRadius: '980px',
                padding: '12px 28px',
                fontSize: '15px',
                fontWeight: 400,
                textDecoration: 'none',
                transition: 'opacity 0.2s ease',
              }}
            >
              Read the research
            </a>
            <button
              onClick={() => document.getElementById('phase1')?.scrollIntoView({ behavior: 'smooth' })}
              className="animate-fade-in-up-delay-2"
              style={{
                display: 'inline-block',
                background: '#2997ff',
                color: '#ffffff',
                borderRadius: '980px',
                padding: '12px 28px',
                fontSize: '15px',
                fontWeight: 400,
                border: 'none',
                textDecoration: 'none',
                transition: 'opacity 0.2s ease',
                cursor: 'pointer',
              }}
            >
              Explore the pipeline
            </button>
          </div>

          {/* Dataset badge */}
          <p style={{ fontSize: '13px', color: '#a1a1a6', marginTop: '8px' }}>
            9,361,444 patents · PatentView / USPTO · 1976–2024
          </p>
          {/* Photo attribution for placeholder hero image (visible) */}
          <p style={{ fontSize: '11px', color: '#a1a1a6', marginTop: '6px' }}>
            Photo (placeholder): <a href="https://commons.wikimedia.org/wiki/File:Steve_Jobs_is_a_genius_-_TNW_Conference_2010_-_Day_2_(4562970384).jpg" target="_blank" rel="noopener noreferrer" style={{ color: '#a1a1a6' }}>Julia de Boer / The Next Web</a> — CC BY-SA 2.0
          </p>
        </div>

        {/* Scroll indicator */}
        <div
          style={{
            position: 'absolute',
            bottom: '36px',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: '4px',
            color: '#a1a1a6',
          }}
        >
          <span
            style={{ fontSize: '10px', letterSpacing: '0.22em', textTransform: 'uppercase' }}
          >
            Scroll
          </span>
          <svg
            width="16"
            height="22"
            viewBox="0 0 16 22"
            fill="none"
            style={{ animation: 'bounce 1.5s ease-in-out infinite' }}
          >
            <path
              d="M8 0v18M1 11l7 7 7-7"
              stroke="currentColor"
              strokeWidth="1.5"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <style>{`
              @keyframes bounce {
                0%, 100% { transform: translateY(0); }
                50% { transform: translateY(6px); }
              }
            `}</style>
          </svg>
        </div>
      </div>

      {/* ── PROBLEM STATEMENT ── */}
      <div id="problem-statement" style={{ background: '#000000', padding: '80px 24px', minHeight: 'calc(100vh - 52px)', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
      <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 12px' }}>
          <div>
            <p
              style={{
                fontSize: '11px',
                letterSpacing: '0.3em',
                textTransform: 'uppercase',
                color: '#6e6e73',
                textAlign: 'center',
                marginBottom: '16px',
              }}
            >
              Problem statement
            </p>
            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <div
                style={{
                  background: '#2c2c2e',
                  border: '1px solid #3a3a3c',
                  borderRadius: '18px',
                  padding: '36px 40px',
                  maxWidth: '720px',
                  margin: '0 auto',
                }}
              >
                <ul style={{ color: '#a1a1a6', fontSize: '16px', lineHeight: 1.9, paddingLeft: '20px', margin: 0 }}>
                  <li style={{ marginBottom: '16px' }}>
                    Technological ideas often take many years to develop, yet only some technologies experience sustained growth and become technological revolutions, while others remain short-lived trends.
                  </li>
                  <li style={{ marginBottom: '16px' }}>
                    For example, core technologies behind modern AI computing were developed many years before their commercial impact was realised.
                  </li>
                  <li>
                    There is limited understanding of which early characteristics of a technology lead to long-term growth, and whether these characteristics can be used to assess the future trajectory of emerging technologies.
                  </li>
                </ul>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ── OBJECTIVE ── */}
      <div
        id="objective"
        style={{
          background: '#1d1d1f',
          padding: '80px 24px',
          minHeight: 'calc(100vh - 52px)',
          position: 'relative',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 12px' }}>
          <div>
            <p
              style={{
                fontSize: '11px',
                letterSpacing: '0.3em',
                textTransform: 'uppercase',
                color: '#a1a1a6',
                textAlign: 'center',
                marginBottom: '16px',
              }}
            >
              Objective
            </p>

            <h2
              style={{
                fontSize: 'clamp(2rem, 5vw, 3rem)',
                fontWeight: 600,
                letterSpacing: '-0.02em',
                lineHeight: 1.1,
                color: '#f5f5f7',
                textAlign: 'center',
                marginBottom: '40px',
              }}
            >
              Interpretable. Not predictive.
            </h2>

            <div
              style={{
                background: '#2c2c2e',
                border: '1px solid #3a3a3c',
                borderRadius: '18px',
                padding: '36px 40px',
                maxWidth: '720px',
                margin: '0 auto',
              }}
            >

              <p style={{ fontSize: '15px', lineHeight: 1.7, color: '#a1a1a6', marginBottom: '20px' }}>
                To examine which <strong style={{ color: '#f5f5f7', fontWeight: 600 }}>early characteristics</strong> of a technology are associated with <strong style={{ color: '#f5f5f7', fontWeight: 600 }}>sustained growth</strong> over time, and to use these observed patterns to assess the <strong style={{ color: '#f5f5f7', fontWeight: 600 }}>relative growth potential</strong> of emerging technologies.
              </p>

              <p style={{ fontSize: '15px', lineHeight: 1.7, color: '#a1a1a6', marginBottom: '20px' }}>
                This Capstone does not attempt to <strong style={{ color: '#f5f5f7', fontWeight: 600 }}>predict future outcomes</strong> or declare <strong style={{ color: '#f5f5f7', fontWeight: 600 }}>technological revolutions</strong>. Instead, it analyses <strong style={{ color: '#f5f5f7', fontWeight: 600 }}>historical data</strong> to identify recurring <strong style={{ color: '#f5f5f7', fontWeight: 600 }}>early-stage signals</strong> that have been statistically associated with stronger <strong style={{ color: '#f5f5f7', fontWeight: 600 }}>long-term growth dynamics</strong>.
              </p>

              <p style={{ fontSize: '15px', lineHeight: 1.7, color: '#a1a1a6', marginBottom: '24px' }}>
                The outputs should be interpreted as <strong style={{ color: '#f5f5f7', fontWeight: 600 }}>comparative indicators</strong> rather than <strong style={{ color: '#f5f5f7', fontWeight: 600 }}>definitive outcomes</strong>. They are intended to support <strong style={{ color: '#f5f5f7', fontWeight: 600 }}>analysis, exploration, and structured reasoning</strong> about technology evolution under <strong style={{ color: '#f5f5f7', fontWeight: 600 }}>uncertainty</strong>.
              </p>

              

              {/* Model Principles subsection */}
              <div style={{ marginTop: '28px' }}>
                <p style={{ fontSize: '11px', letterSpacing: '0.3em', textTransform: 'uppercase', color: '#a1a1a6', marginBottom: '12px', textAlign: 'left' }}>
                  Model Principles
                </p>
                <div style={{ background: '#2c2c2e', border: '1px solid #3a3a3c', borderRadius: '18px', padding: '20px 24px', maxWidth: '720px', margin: '0 auto' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'center', width: '100%' }}>
                    <span style={{ border: '1px solid #3a3a3c', borderRadius: '980px', padding: '6px 16px', fontSize: '13px', color: '#a1a1a6' }}>Pattern-based, not predictive</span>
                    <span style={{ border: '1px solid #3a3a3c', borderRadius: '980px', padding: '6px 16px', fontSize: '13px', color: '#a1a1a6' }}>Probabilistic, not deterministic</span>
                    <span style={{ border: '1px solid #3a3a3c', borderRadius: '980px', padding: '6px 16px', fontSize: '13px', color: '#a1a1a6' }}>Early-stage signals focused</span>
                    <span style={{ border: '1px solid #3a3a3c', borderRadius: '980px', padding: '6px 16px', fontSize: '13px', color: '#a1a1a6' }}>Designed for interpretation</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
      {/* ── DATASET ── */}
      <div id="dataset" style={{ background: '#000000', padding: '80px 24px', minHeight: 'calc(100vh - 52px)', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 12px' }}>
          <div>
            <p
              style={{
                fontSize: '11px',
                letterSpacing: '0.3em',
                textTransform: 'uppercase',
                color: '#a1a1a6',
                textAlign: 'center',
                marginBottom: '16px',
              }}
            >
              Dataset
            </p>

            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <div
                style={{
                  background: '#2c2c2e',
                  border: '1px solid #3a3a3c',
                  borderRadius: '18px',
                  padding: '24px',
                  maxWidth: '1200px',
                  margin: '0 auto',
                }}
              >
                <p style={{ color: '#f5f5f7', fontSize: '16px', fontWeight: 600, marginBottom: '16px' }}>
                  PatentView (USPTO)
                </p>

                {/* Five-column summary row */}
                <div style={{ display: 'flex', gap: '24px', justifyContent: 'space-between', alignItems: 'stretch', marginTop: '8px', flexWrap: 'wrap' }}>
                  {[
                    { labelLines: ['Patent', 'Metadata'], rows: '~9.3M' },
                    { labelLines: ['Patent', 'Abstracts'], rows: '~9.3M' },
                    { labelLines: ['US Citations'], rows: '~77M' },
                    { labelLines: ['CPC', 'Classifications'], rows: '~58M' },
                    { labelLines: ['CPC', 'Titles'], rows: '~9.3M' },
                  ].map((col, i) => (
                    <div key={i} style={{ flex: '1 1 180px', padding: '12px 8px', textAlign: 'center', borderLeft: i === 0 ? 'none' : '1px solid rgba(58,58,60,0.8)', minHeight: 96 }}>
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 10 }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', width: 96 }}>
                          {i === 0 && (
                            <svg width="90" height="90" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" stroke="#2997ff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                              <path d="M14 2v6h6" stroke="#2997ff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                            </svg>
                          )}
                          {i === 1 && (
                            <svg width="90" height="90" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                              <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" stroke="#2997ff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                              <path d="M8 6h4" stroke="#2997ff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                              <path d="M8 12h8" stroke="#2997ff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                              <path d="M8 16h8" stroke="#2997ff" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                            </svg>
                          )}
                          {i === 2 && (
                            <svg width="90" height="90" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                              <path d="M3 3v18h18" stroke="#30D158" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round"/>
                              <rect x="7" y="11" width="2" height="6" rx="0.5" fill="#30D158" />
                              <rect x="11" y="7" width="2" height="10" rx="0.5" fill="#30D158" />
                              <rect x="15" y="3" width="2" height="14" rx="0.5" fill="#30D158" />
                            </svg>
                          )}
                          {i === 3 && (
                            <svg width="90" height="90" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                              <rect x="3" y="3" width="7" height="7" stroke="#FFD60A" strokeWidth="1.2" rx="1" />
                              <rect x="14" y="3" width="7" height="7" stroke="#FFD60A" strokeWidth="1.2" rx="1" />
                              <rect x="3" y="14" width="7" height="7" stroke="#FFD60A" strokeWidth="1.2" rx="1" />
                              <rect x="14" y="14" width="7" height="7" stroke="#FFD60A" strokeWidth="1.2" rx="1" />
                            </svg>
                          )}
                          {i === 4 && (
                            <svg width="90" height="90" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
                              <path d="M3 19.5A2.5 2.5 0 0 1 5.5 17H11a2 2 0 0 1 2 2v.5" stroke="#2997ff" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
                              <path d="M21 19.5A2.5 2.5 0 0 0 18.5 17H13a2 2 0 0 0-2 2v.5" stroke="#2997ff" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
                              <path d="M3 6.5A2.5 2.5 0 0 1 5.5 4H11a2 2 0 0 1 2 2v.5" stroke="#2997ff" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
                              <path d="M21 6.5A2.5 2.5 0 0 0 18.5 4H13a2 2 0 0 0-2 2v.5" stroke="#2997ff" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round"/>
                            </svg>
                          )}
                        </div>
                        <div style={{ textAlign: 'left' }}>
                          <p style={{ color: '#f5f5f7', fontSize: '15px', fontWeight: 600, margin: 0 }}>
                            <span>{col.labelLines[0]}</span>
                            {col.labelLines[1] && (
                              <>
                                <br />
                                <span>{col.labelLines[1]}</span>
                              </>
                            )}
                          </p>
                        </div>
                      </div>
                        <p style={{ color: '#E8E8ED', fontSize: '13px', margin: '6px 0', fontFamily: '"SF Mono", "JetBrains Mono", "Fira Code", monospace', fontWeight: 600 }}>
                          Rows: {col.rows}
                        </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div id="hypotheses" style={{ background: '#000000', padding: '80px 24px', minHeight: 'calc(100vh - 52px)', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 12px' }}>
          <div>
            <p
              style={{
                fontSize: '11px',
                letterSpacing: '0.3em',
                textTransform: 'uppercase',
                color: '#a1a1a6',
                textAlign: 'center',
                marginBottom: '16px',
              }}
            >
              Central Hypotheses
            </p>
            <h2
              style={{
                fontSize: 'clamp(2rem, 5vw, 3rem)',
                fontWeight: 600,
                letterSpacing: '-0.02em',
                lineHeight: 1.1,
                color: '#f5f5f7',
                textAlign: 'center',
                marginBottom: '48px',
              }}
            >
              Two questions. One dataset.
            </h2>

            <div
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))',
                gap: '20px',
              }}
            >
              {/* H1 */}
              <div
                style={{
                  background: '#1d1d1f',
                  border: '1px solid #3a3a3c',
                  borderRadius: '18px',
                  padding: '32px',
                  transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                      minHeight: '400px',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <span
                  style={{
                    display: 'inline-block',
                    background: 'rgba(41,151,255,0.15)',
                    color: '#2997ff',
                    borderRadius: '8px',
                    padding: '4px 10px',
                    fontSize: '12px',
                    fontWeight: 600,
                    letterSpacing: '0.05em',
                    marginBottom: '16px',
                  }}
                >
                  H1
                </span>
                <h3
                  style={{
                    fontSize: '17px',
                    fontWeight: 600,
                    color: '#f5f5f7',
                    marginBottom: '12px',
                    lineHeight: 1.3,
                  }}
                >
                  Citation Influence Hypothesis
                </h3>
                <p
                  style={{
                    fontSize: '14px',
                    lineHeight: 1.65,
                    color: '#a1a1a6',
                  }}
                >
                  Technology clusters that accumulate higher forward citations per patent are more
                  likely to exhibit sustained long-term growth. Citations are treated as a proxy for
                  technological influence, not economic success.
                </p>
              </div>

              {/* H2 */}
              <div
                style={{
                  background: '#1d1d1f',
                  border: '1px solid #3a3a3c',
                  borderRadius: '18px',
                  padding: '32px',
                  transition: 'transform 0.3s ease, box-shadow 0.3s ease',
                  minHeight: '400px',
                  display: 'flex',
                  flexDirection: 'column',
                }}
              >
                <span
                  style={{
                    display: 'inline-block',
                    background: 'rgba(41,151,255,0.15)',
                    color: '#2997ff',
                    borderRadius: '8px',
                    padding: '4px 10px',
                    fontSize: '12px',
                    fontWeight: 600,
                    letterSpacing: '0.05em',
                    marginBottom: '16px',
                  }}
                >
                  H2
                </span>
                <h3
                  style={{
                    fontSize: '17px',
                    fontWeight: 600,
                    color: '#f5f5f7',
                    marginBottom: '12px',
                    lineHeight: 1.3,
                  }}
                >
                  Early Signal Hypothesis
                </h3>
                <p
                  style={{
                    fontSize: '14px',
                    lineHeight: 1.65,
                    color: '#a1a1a6',
                  }}
                >
                  Early-stage citation intensity, measured within a fixed post-publication window,
                  is positively associated with the likelihood of sustained growth in a technology
                  cluster.
                </p>
              </div>

            </div>
            {/* navigation controls removed */}
            </div>
        </div>
      </div>

      {/* ── TIMELINE & MILESTONES ── */}
      <div id="timeline" style={{ background: '#0b0b0d', padding: '80px 24px', minHeight: 'calc(100vh - 52px)', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto', width: '100%', padding: '0 12px' }}>
          <p
            style={{
              fontSize: '11px',
              letterSpacing: '0.3em',
              textTransform: 'uppercase',
              color: '#a1a1a6',
              textAlign: 'center',
              marginBottom: '16px',
            }}
          >
            Planned timeline
          </p>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))',
              gap: '20px',
              alignItems: 'stretch',
            }}
          >
            {PHASES.map((p) => (
              <div
                key={p.anchor}
                style={{
                  background: '#1d1d1f',
                  border: '1px solid #3a3a3c',
                  borderRadius: '14px',
                  padding: '20px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                  minHeight: '380px',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <div>
                    <div style={{ fontSize: '12px', color: '#a1a1a6' }}>Phase {p.number}</div>
                    <div style={{ fontSize: '16px', fontWeight: 600, color: '#f5f5f7' }}>{p.name}</div>
                  </div>
                  <div
                    style={{
                      padding: '6px 10px',
                      borderRadius: '999px',
                      background:
                        p.status === 'complete'
                          ? '#30d158'
                          : p.status === 'in-progress'
                          ? '#ffd60a'
                          : '#6e6e73',
                      color:
                        p.status === 'complete' || p.status === 'in-progress'
                          ? '#000000'
                          : '#f5f5f7',
                      fontSize: '12px',
                      fontWeight: 600,
                    }}
                  >
                    {p.status === 'complete' ? 'Complete' : p.status === 'in-progress' ? 'In progress' : 'Not started'}
                  </div>
                </div>

                <ul style={{ margin: 0, paddingLeft: '18px', color: '#a1a1a6', fontSize: '13px' }}>
                  {p.deliverables.map((d, i) => (
                    <li key={i} style={{ marginBottom: '6px' }}>{d}</li>
                  ))}
                </ul>

                <div style={{ marginTop: 'auto', display: 'flex', justifyContent: 'flex-end' }}>
                  <button
                    onClick={() => document.getElementById(p.anchor)?.scrollIntoView({ behavior: 'smooth' })}
                    style={{
                      background: 'transparent',
                      border: '1px solid #3a3a3c',
                      color: '#a1a1a6',
                      padding: '8px 12px',
                      borderRadius: '999px',
                      cursor: 'pointer',
                      fontFamily: 'inherit',
                    }}
                  >
                    View
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
        {/* navigation controls removed */}
      </div>

      {/* SectionNav removed */}
    </section>
  );
}

