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

import React, { useEffect, useRef, useState } from 'react';
import { motion } from 'framer-motion';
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
  const [_hoveredCard, setHoveredCard] = useState<number | null>(null);
  // selectedDataset: null = closed, 'all' = general data dictionary, or a source name
  const [selectedDataset, setSelectedDataset] = useState<string | null>(null);
  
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
    <>
      <section
        id="introduction"
        style={{
          background: '#000000',
          // Match other phase sections: viewport minus nav height
          minHeight: 'calc(100vh - 52px)',
          paddingTop: '52px', // nav height (kept for spacing)
        }}
      >
      {/* ── HERO ── */}
      <div
        style={{
          position: 'relative',
          // ensure the inner container matches the section height (percent min-height
          // doesn't resolve reliably when the parent uses minHeight), so use the
          // same calc expression here.
          minHeight: 'calc(100vh - 52px)',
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
        {/* Prominent figure (decorative video background) */}
        <div aria-hidden style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', pointerEvents: 'none' }}>
          {/* Decorative background video (stored in public/video/steve_jobs_video_1.mp4) */}
          <div style={{ width: '100%', height: '100%', maxWidth: 1200 }}>
            <video
              poster="/images/hero-poster.jpg"
              preload="metadata"
              autoPlay
              muted
              loop
              playsInline
              style={{ width: '100%', height: '100%', maxWidth: 1200, objectFit: 'cover', opacity: 0.08 }}
              className="hero-figure"
              aria-hidden="true"
            >
              <source src="/video/steve_jobs_video_1.mp4" type="video/mp4" />
              {/* Fallback text for very old browsers */}
              Your browser does not support the video element.
            </video>
          </div>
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

          {/* Research question (kept substantively unchanged, slightly more formal) */}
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
            Can early-stage signals derived from patent data be used to estimate the
            relative likelihood that a technology will experience sustained long‑term growth?
          </p>

          {/* CTA Pills — research-first order and styling */}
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
            {/* Primary: Read the research (research-first) */}
            <a
              href="#problem-statement"
              className="animate-fade-in-up-delay-1"
              style={{
                display: 'inline-block',
                background: '#2997ff',
                color: '#ffffff',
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

            {/* Secondary: Explore the pipeline */}
            <button
              onClick={() => document.getElementById('phase1')?.scrollIntoView({ behavior: 'smooth' })}
              className="animate-fade-in-up-delay-2"
              style={{
                display: 'inline-block',
                background: 'transparent',
                color: '#2997ff',
                border: '1px solid #2997ff',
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
            9,361,444 patents · PatentView / USPTO · 1976–2025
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
      </section>
      {/* Data Dictionary side panel (dismissible) */}
      {selectedDataset !== null && (
        <div
          id="data-dictionary-panel"
          role="dialog"
          aria-modal="true"
          style={{
            position: 'fixed',
            top: 0,
            right: 0,
            height: '100vh',
            width: 420,
            maxWidth: '95vw',
            background: '#0b0b0d',
            color: '#f5f5f7',
            boxShadow: '-24px 0 48px rgba(0,0,0,0.6)',
            zIndex: 1200,
            padding: '24px',
            overflowY: 'auto',
          }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 16 }}>
            <div style={{ flex: 1 }}>
              {selectedDataset !== null && selectedDataset !== 'all' && (() => {
                const names: Record<string, string> = {
                  'Patent Metadata': 'g_patent',
                  'Patent Abstracts': 'g_patent_abstract',
                  'US Citations': 'g_us_patent_citation',
                  'CPC Classifications': 'g_cpc_current',
                  'CPC title text': 'g_cpc_title',
                };
                return (
                  <>
                    <h3 style={{ margin: 0, fontSize: '18px', color: '#f5f5f7' }}>{selectedDataset}</h3>
                    <code style={{ display: 'block', marginTop: 4, fontSize: 13, color: '#a1a1a6', fontFamily: '"SF Mono", "JetBrains Mono", monospace' }}>{names[selectedDataset] ?? ''}</code>
                  </>
                );
              })()}
            </div>
            <button
              onClick={() => setSelectedDataset(null)}
              aria-label="Close schema panel"
              style={{ background: 'transparent', border: 'none', color: '#a1a1a6', cursor: 'pointer', fontSize: 18, flexShrink: 0, marginLeft: 12 }}
            >
              ✕
            </button>
          </div>

          {/* Dataset-specific schema */}
          {selectedDataset !== null && selectedDataset !== 'all' && (
            (() => {
              const info: Record<string, any> = {
                'Patent Metadata': {
                  dataset_name: 'Patent Metadata',
                  filename: 'g_patent',
                  description: 'Core bibliographic information for granted patents.',
                  schema_columns: ['Data Element Name', 'Definition', 'Example', 'Years Present', 'Type'],
                  fields: [
                    { name: 'patent_id', definition: 'unique identifier for the patent', example: '10000000', years_present: 'all', type: 'varchar(20)' },
                    { name: 'patent_type', definition: 'patent category such as utility or design', example: 'utility', years_present: 'all', type: 'varchar(20)' },
                    { name: 'patent_date', definition: 'date the patent was granted', example: '2018-06-19', years_present: 'all', type: 'date' },
                    { name: 'patent_title', definition: 'title of the patent', example: 'Autonomous vehicle control system', years_present: 'all', type: 'varchar(500)' },
                  ],
                  source: 'PatentsView Data Dictionary',
                  reference_url: 'https://patentsview.org/download/data-download-dictionary',
                },
                'Patent Abstracts': {
                  dataset_name: 'Patent Abstracts',
                  filename: 'g_patent_abstract',
                  description: 'Data concerning the abstracts of granted patents. Abstract text is used as part of the Phase 1 patent corpus.',
                  schema_columns: ['Data Element Name', 'Definition', 'Example', 'Years Present', 'Type'],
                  fields: [
                    { name: 'patent_id', definition: 'patent this record corresponds to', example: '3930271', years_present: 'all', type: 'varchar(20)' },
                    { name: 'patent_abstract', definition: 'abstract text of patent', example: 'A golf glove is disclosed having...', years_present: 'all', type: 'mediumtext' },
                  ],
                  source: 'PatentsView Data Dictionary',
                  reference_url: 'https://patentsview.org/download/data-download-dictionary',
                },
                'US Citations': {
                  dataset_name: 'US Citations',
                  filename: 'g_us_patent_citation',
                  description: 'Citation relationships between US patents.',
                  schema_columns: ['Data Element Name', 'Definition', 'Example', 'Years Present', 'Type'],
                  fields: [
                    { name: 'citation_patent_id', definition: 'patent making the citation', example: '9001234', years_present: 'all', type: 'varchar(20)' },
                    { name: 'citation_id', definition: 'identifier for the cited patent', example: '7654321', years_present: 'all', type: 'varchar(20)' },
                    { name: 'citation_date', definition: 'grant date of the citing patent', example: '2015-02-10', years_present: 'all', type: 'date' },
                  ],
                  source: 'PatentsView Data Dictionary',
                  reference_url: 'https://patentsview.org/download/data-download-dictionary',
                },
                'CPC Classifications': {
                  dataset_name: 'CPC Classifications',
                  filename: 'g_cpc_current',
                  description: 'Cooperative Patent Classification assignments for granted patents.',
                  schema_columns: ['Data Element Name', 'Definition', 'Example', 'Years Present', 'Type'],
                  fields: [
                    { name: 'patent_id', definition: 'patent associated with the CPC code', example: '10234567', years_present: 'all', type: 'varchar(20)' },
                    { name: 'cpc_section', definition: 'CPC section code', example: 'H', years_present: 'all', type: 'varchar(10)' },
                    { name: 'cpc_class', definition: 'CPC class code', example: 'H04', years_present: 'all', type: 'varchar(10)' },
                    { name: 'cpc_subclass', definition: 'CPC subclass code', example: 'H04L', years_present: 'all', type: 'varchar(10)' },
                    { name: 'cpc_group', definition: 'CPC group code', example: 'H04L29/08', years_present: 'all', type: 'varchar(20)' },
                  ],
                  source: 'PatentsView Data Dictionary',
                  reference_url: 'https://patentsview.org/download/data-download-dictionary',
                },
                'CPC title text': {
                  dataset_name: 'CPC Title Text',
                  filename: 'g_cpc_title',
                  description: 'Title and description text for CPC classification groups.',
                  schema_columns: ['Data Element Name', 'Definition', 'Example', 'Years Present', 'Type'],
                  fields: [
                    { name: 'cpc_group_id', definition: 'CPC group identifier', example: 'H04L29/08', years_present: 'all', type: 'varchar(20)' },
                    { name: 'cpc_title', definition: 'descriptive title for the CPC group', example: 'Transmission control protocol', years_present: 'all', type: 'text' },
                  ],
                  source: 'PatentsView Data Dictionary',
                  reference_url: 'https://patentsview.org/download/data-download-dictionary',
                },
              };

              const sd = selectedDataset ?? '';
              const entry = info[sd] ?? null;
              if (!entry) return <p style={{ color: '#a1a1a6' }}>No details available.</p>;

              return (
                <div>
                  <p style={{ marginTop: 0, marginBottom: 16, color: '#a1a1a6', fontSize: 13, lineHeight: 1.5 }}>{entry.description}</p>

                  <div style={{ overflowX: 'auto', borderRadius: 8, border: '1px solid rgba(255,255,255,0.03)', background: '#0e0e0f' }}>
                    <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: 13 }}>
                      <thead>
                        <tr>
                          <th style={{ textAlign: 'left', padding: '10px 12px', color: '#e5e5e7', fontWeight: 600, borderBottom: '1px solid rgba(255,255,255,0.04)' }}>Data Element Name</th>
                          <th style={{ textAlign: 'left', padding: '10px 12px', color: '#e5e5e7', fontWeight: 600, borderBottom: '1px solid rgba(255,255,255,0.04)' }}>Definition</th>
                          <th style={{ textAlign: 'left', padding: '10px 12px', color: '#e5e5e7', fontWeight: 600, borderBottom: '1px solid rgba(255,255,255,0.04)' }}>Years Present</th>
                          <th style={{ textAlign: 'left', padding: '10px 12px', color: '#e5e5e7', fontWeight: 600, borderBottom: '1px solid rgba(255,255,255,0.04)' }}>Type</th>
                        </tr>
                      </thead>
                      <tbody>
                        {entry.fields.map((f: any) => (
                          <tr key={f.name}>
                            <td style={{ padding: '10px 12px', color: '#a1a1a6', verticalAlign: 'top', fontFamily: '"SF Mono", "JetBrains Mono", monospace', whiteSpace: 'nowrap' }}>{f.name}</td>
                            <td style={{ padding: '10px 12px', color: '#a1a1a6', verticalAlign: 'top' }}>{f.definition}</td>
                            <td style={{ padding: '10px 12px', color: '#a1a1a6', verticalAlign: 'top', whiteSpace: 'nowrap' }}>{f.years_present}</td>
                            <td style={{ padding: '10px 12px', color: '#a1a1a6', verticalAlign: 'top', fontFamily: '"SF Mono", "JetBrains Mono", monospace', whiteSpace: 'nowrap' }}>{f.type}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  <div style={{ marginTop: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 13, color: '#a1a1a6' }}>
                    <span>Source: <strong style={{ color: '#e5e5e7' }}>{entry.source}</strong></span>
                    <a href={entry.reference_url} target="_blank" rel="noopener noreferrer" style={{ color: '#2997ff', textDecoration: 'underline' }}>Open original</a>
                  </div>
                </div>
              );
            })()
          )}

          <div style={{ marginTop: 18, display: 'flex', justifyContent: 'flex-end' }}>
            <button
              onClick={() => setSelectedDataset(null)}
              style={{ background: '#27272a', border: '1px solid rgba(255,255,255,0.04)', color: '#f5f5f7', padding: '8px 12px', borderRadius: 8, cursor: 'pointer' }}
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* Tech stack section removed */}

      {/* ── PROBLEM STATEMENT ── */}
      <section
        id="problem-statement"
        style={{
          background: '#000000',
          padding: '120px 24px',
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
                fontSize: '12px',
                letterSpacing: '0.35em',
                textTransform: 'uppercase',
                color: '#8e8e92',
                textAlign: 'center',
                marginBottom: '20px',
              }}
            >
              Problem statement
            </p>

            <div style={{ display: 'flex', justifyContent: 'center' }}>
              <div
                style={{
                  background: '#27272a',
                  border: '1px solid rgba(255,255,255,0.04)',
                  borderRadius: '20px',
                  padding: '48px 56px',
                  maxWidth: '820px',
                  margin: '0 auto',
                  boxShadow: '0 12px 30px rgba(0,0,0,0.6)',
                  transform: 'translateY(0)',
                }}
              >
                <ul style={{ color: '#cfcfd1', fontSize: '17px', lineHeight: 1.95, paddingLeft: '22px', margin: 0 }}>
                  <li style={{ marginBottom: '18px' }}>
                    Technological ideas often take many years to develop, yet only some technologies experience sustained growth and become technological revolutions, while others remain short-lived trends.
                  </li>
                  <li style={{ marginBottom: '18px' }}>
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
      </section>

      {/* ── OBJECTIVE ── */}
      <section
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

              <p style={{ fontSize: '15px', lineHeight: 1.7, color: '#a1a1a6', marginBottom: '18px' }}>
                Major technology waves such as <strong style={{ color: '#f5f5f7', fontWeight: 600 }}>AI</strong> often begin as weak early signals before their longer-term growth becomes visible.
              </p>

              <p style={{ fontSize: '15px', lineHeight: 1.7, color: '#a1a1a6', marginBottom: '18px' }}>
                We examine which <strong style={{ color: '#f5f5f7', fontWeight: 600 }}>early characteristics</strong> of a technology are associated with <strong style={{ color: '#f5f5f7', fontWeight: 600 }}>sustained growth</strong>, and use these patterns to assess the <strong style={{ color: '#f5f5f7', fontWeight: 600 }}>relative growth potential</strong> of emerging technologies.
              </p>

              <p style={{ fontSize: '15px', lineHeight: 1.7, color: '#a1a1a6', marginBottom: '18px' }}>
                This Capstone is <strong style={{ color: '#f5f5f7', fontWeight: 600 }}>interpretive and score-based</strong>, <strong style={{ color: '#f5f5f7', fontWeight: 600 }}>not deterministic forecasting</strong>. We analyse historical patent data to identify recurring <strong style={{ color: '#f5f5f7', fontWeight: 600 }}>early-stage signals</strong> that are statistically associated with stronger long-term growth.
              </p>

              <p style={{ fontSize: '15px', lineHeight: 1.7, color: '#a1a1a6', marginBottom: '22px' }}>
                Historical patterns identified in the earlier phases are later used to generate comparative <strong style={{ color: '#f5f5f7', fontWeight: 600 }}>relative likelihood scores</strong> for emerging technologies. These scores (0–1) are comparative within a cohort — indicators of relative likelihood rather than certainty — and are intended to support careful, evidence‑based analysis of technology evolution under uncertainty.
              </p>

              

              {/* Model Principles subsection */}
              <div style={{ marginTop: '28px' }}>
                <p style={{ fontSize: '11px', letterSpacing: '0.3em', textTransform: 'uppercase', color: '#a1a1a6', marginBottom: '12px', textAlign: 'left' }}>
                  Model Principles
                </p>
                <div style={{ background: '#2c2c2e', border: '1px solid #3a3a3c', borderRadius: '18px', padding: '20px 24px', maxWidth: '720px', margin: '0 auto' }}>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: '10px', justifyContent: 'center', width: '100%' }}>
                    <span style={{ border: '1px solid #3a3a3c', borderRadius: '980px', padding: '6px 16px', fontSize: '13px', color: '#a1a1a6' }}>Easy to understand</span>
                    <span style={{ border: '1px solid #3a3a3c', borderRadius: '980px', padding: '6px 16px', fontSize: '13px', color: '#a1a1a6' }}>Based on early-stage trends</span>
                    <span style={{ border: '1px solid #3a3a3c', borderRadius: '980px', padding: '6px 16px', fontSize: '13px', color: '#a1a1a6' }}>Validated by tests</span>
                    <span style={{ border: '1px solid #3a3a3c', borderRadius: '980px', padding: '6px 16px', fontSize: '13px', color: '#a1a1a6' }}>Score‑based evaluation</span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      {/* ── DATASET ── */}
      <section id="dataset" style={{ background: '#000000', padding: '64px 24px', minHeight: 'calc(100vh - 52px)', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div style={{ maxWidth: '1200px', margin: '0 auto', padding: '0 12px', width: '100%' }}>
          <div>
            <p style={{ fontSize: '12px', letterSpacing: '0.35em', textTransform: 'uppercase', color: '#BFC7D5', textAlign: 'center', marginBottom: '20px' }}>
              Dataset
            </p>

            <div style={{ display: 'flex', justifyContent: 'center' }}>
              {/* Stacked data-source card */}
              <div style={{ background: '#27272a', border: '1px solid rgba(255,255,255,0.04)', borderRadius: '20px', maxWidth: '780px', width: '100%', margin: '0 auto', boxShadow: '0 12px 30px rgba(0,0,0,0.6)', overflow: 'hidden' }}>

                {/* Card header */}
                <div style={{ padding: '22px 28px 18px', borderBottom: '1px solid rgba(58,58,60,0.7)' }}>
                  <div style={{ display: 'flex', alignItems: 'baseline', gap: '14px', flexWrap: 'wrap' }}>
                    <span style={{ color: '#F5F7FA', fontSize: '16px', fontWeight: 600 }}>PatentView (USPTO)</span>
                    <span style={{ color: '#C7CFDB', fontSize: '12px', letterSpacing: '0.04em' }}>1976–2025 · 9.3M+ patents · research corpus</span>
                  </div>
                </div>
                {/* Explanatory line linking data to phases */}
                <div style={{ padding: '12px 28px 18px' }}>
                  <p style={{ color: '#C7CFDB', fontSize: '13px', margin: 0, textAlign: 'center' }}>
                    Patent text and CPC-derived descriptors support technology clustering and structure identification
                  </p>
                </div>
                {/* Source rows — each is one layer of the corpus */}
                {([
                  { name: 'Patent Metadata',      rows: '~9.3M',  pct: 12,  color: '#2997ff', iconIdx: 0 },
                  { name: 'Patent Abstracts',      rows: '~9.3M',  pct: 12,  color: '#2997ff', iconIdx: 1 },
                  { name: 'US Citations',          rows: '~77M',   pct: 100, color: '#30D158', iconIdx: 2 },
                  { name: 'CPC Classifications',   rows: '~58M',   pct: 75,  color: '#FFD60A', iconIdx: 3 },
                  { name: 'CPC title text',            rows: '~9.3M',  pct: 12,  color: '#2997ff', iconIdx: 4 },
                ] as { name: string; rows: string; pct: number; color: string; iconIdx: number }[]).map((src, i, arr) => (
                  <div
                    key={i}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      padding: '13px 28px',
                      borderBottom: i < arr.length - 1 ? '1px solid rgba(58,58,60,0.45)' : 'none',
                      gap: '14px',
                    }}
                  >
                    {/* Icon */}
                    <div style={{ width: 28, height: 28, flexShrink: 0, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      {src.iconIdx === 0 && (
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" stroke={src.color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
                          <path d="M14 2v6h6" stroke={src.color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      )}
                      {src.iconIdx === 1 && (
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" stroke={src.color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
                          <path d="M8 8h4M8 12h8M8 16h8" stroke={src.color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      )}
                      {src.iconIdx === 2 && (
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                          <path d="M3 3v18h18" stroke={src.color} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round"/>
                          <rect x="7" y="11" width="2" height="6" rx="0.5" fill={src.color}/>
                          <rect x="11" y="7" width="2" height="10" rx="0.5" fill={src.color}/>
                          <rect x="15" y="3" width="2" height="14" rx="0.5" fill={src.color}/>
                        </svg>
                      )}
                      {src.iconIdx === 3 && (
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                          <rect x="3" y="3" width="7" height="7" stroke={src.color} strokeWidth="1.3" rx="1"/>
                          <rect x="14" y="3" width="7" height="7" stroke={src.color} strokeWidth="1.3" rx="1"/>
                          <rect x="3" y="14" width="7" height="7" stroke={src.color} strokeWidth="1.3" rx="1"/>
                          <rect x="14" y="14" width="7" height="7" stroke={src.color} strokeWidth="1.3" rx="1"/>
                        </svg>
                      )}
                      {src.iconIdx === 4 && (
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
                          <path d="M3 19.5A2.5 2.5 0 0 1 5.5 17H11a2 2 0 0 1 2 2v.5" stroke={src.color} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
                          <path d="M21 19.5A2.5 2.5 0 0 0 18.5 17H13a2 2 0 0 0-2 2v.5" stroke={src.color} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
                          <path d="M3 6.5A2.5 2.5 0 0 1 5.5 4H11a2 2 0 0 1 2 2v.5" stroke={src.color} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
                          <path d="M21 6.5A2.5 2.5 0 0 0 18.5 4H13a2 2 0 0 0-2 2v.5" stroke={src.color} strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round"/>
                        </svg>
                      )}
                    </div>

                    {/* Source name */}
                    <span style={{ color: '#E6EBF2', fontSize: '14px', fontWeight: 500, minWidth: 190, flexShrink: 0 }}>{src.name}</span>

                    {/* Proportional bar — encodes relative row volume */}
                    <div style={{ flex: 1, height: 4, background: 'rgba(58,58,60,0.7)', borderRadius: 4, overflow: 'hidden', minWidth: 40 }}>
                      <div style={{ width: `${src.pct}%`, height: '100%', background: src.color, borderRadius: 4, opacity: 0.72 }} />
                    </div>

                    {/* Small per-source 'View schema' button (does not expand page vertically) */}
                    <button
                      onClick={() => setSelectedDataset(src.name)}
                      style={{
                        background: 'transparent',
                        border: '1px solid rgba(255,255,255,0.04)',
                        color: '#D8DEE8',
                        padding: '6px 10px',
                        borderRadius: 999,
                        cursor: 'pointer',
                        marginRight: 10,
                        fontSize: 12,
                        flexShrink: 0,
                      }}
                      aria-controls="data-dictionary-panel"
                    >
                      View schema
                    </button>

                    {/* Row count */}
                    <span style={{ color: '#C7CFDB', fontSize: '12px', fontFamily: '"SF Mono", "JetBrains Mono", "Fira Code", monospace', fontWeight: 600, minWidth: 52, textAlign: 'right', flexShrink: 0 }}>{src.rows}</span>
                  </div>
                ))}

                {/* Footer removed as requested */}

              </div>
            </div>
          </div>
        </div>
      </section>


      {/* ── ARCHITECTURE ── */}
      <section id="architecture" className="bg-[#1d1d1f] py-16 px-6 min-h-[calc(100vh-52px)] flex items-center justify-center">
        <div className="max-w-[1200px] w-full px-3">
          <p className="text-[11px] tracking-widest uppercase text-[#a1a1a6] text-center mb-4">Architecture</p>
          <h2 className="text-[clamp(1.5rem,3vw,2rem)] font-semibold text-[#f5f5f7] text-center mb-10">System Pipeline</h2>

          <motion.div
            initial="hidden"
            animate="show"
            variants={{ hidden: {}, show: { transition: { staggerChildren: 0.06 } } }}
            className="pipeline grid grid-cols-1 md:grid-cols-[1fr_88px_1fr_88px_1fr] max-w-7xl mx-auto w-full"
          >
            {/* Connector + layout styles: connectors now occupy dedicated gap columns */}
            <style>{`
              /* pipeline: card / 88px connector / card / 88px connector / card */
              .connector-gap { display: none; overflow: hidden; position: relative; }
              @media (min-width: 768px) {
                .connector-gap { display: flex; align-items: center; align-self: stretch; }
              }
            `}</style>

            {/* ── Layer 1: Research & Computation ── */}
            <motion.div
              variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.5 } } }}
              whileHover={{ y: -4, boxShadow: '0 0 0 1px rgba(48,209,88,0.28), 0 10px 28px rgba(0,0,0,0.45)' }}
              onMouseEnter={() => setHoveredCard(1)}
              onMouseLeave={() => setHoveredCard(null)}
              className="flex flex-col h-full min-h-[280px] bg-[#2c2c2e] rounded-2xl p-6 border border-[#30D158]/20 transition-shadow"
            >
              <div className="flex items-start justify-between mb-5">
                <div>
                  <p className="text-xs font-mono font-bold text-[#30D158] mb-1 tracking-wider">01</p>
                  <h3 className="text-lg font-semibold text-[#f5f5f7] leading-snug">Research &amp; Computation Layer</h3>
                  <p className="text-xs text-[#6e6e73] mt-1">Python · Colab</p>
                </div>
                <span className="text-xs px-3 py-1 rounded-full border border-[#30D158]/30 font-mono text-[#30D158] shrink-0 mt-0.5">Colab</span>
              </div>

              <ul className="space-y-3 list-none p-0 m-0 mb-5 flex-1">
                {[
                  'Cleaned patent text and grouped similar technologies into 200 clusters',
                  'Built early-stage growth and quality signals to study which patterns are linked to stronger long-term outcomes',
                  'Applied the learned scoring logic to newer clusters to compare relative growth potential',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-[#d1d1d6]">
                    <span className="text-[#30D158] mt-px shrink-0">›</span>
                    {item}
                  </li>
                ))}
              </ul>

              <div className="pt-4 border-t border-[#3a3a3c] text-xs text-[#6e6e73] font-mono">Outputs: clustered technologies · engineered signals · scored clusters</div>
            </motion.div>

            {/* Connector gap: Research -> API (data beam) */}
            <div className="connector-gap hidden md:flex" aria-hidden style={{ zIndex: 0 }}>
              {/* Rail */}
              <div style={{
                position: 'absolute', left: 0, right: 0,
                top: '50%', height: 2, marginTop: -1,
                background: 'rgba(48,209,88,0.22)', borderRadius: 1,
              }} />
              {/* Streak A */}
              <motion.div
                style={{
                  position: 'absolute',
                  top: '50%', marginTop: -2,
                  width: 40, height: 4, borderRadius: 2,
                  background: 'linear-gradient(to right, transparent 0%, #30D158 28%, #30D158 72%, transparent 100%)',
                  boxShadow: '0 0 8px 2px rgba(48,209,88,0.3)',
                }}
                animate={{ x: [-48, 136] }}
                transition={{ repeat: Infinity, repeatType: 'loop', duration: 1.2, ease: 'linear' }}
              />
              {/* Streak B — offset for continuous feel */}
              <motion.div
                style={{
                  position: 'absolute',
                  top: '50%', marginTop: -2,
                  width: 40, height: 4, borderRadius: 2,
                  background: 'linear-gradient(to right, transparent 0%, #30D158 28%, #30D158 72%, transparent 100%)',
                  boxShadow: '0 0 8px 2px rgba(48,209,88,0.3)',
                }}
                animate={{ x: [-48, 136] }}
                transition={{ repeat: Infinity, repeatType: 'loop', duration: 1.2, ease: 'linear', delay: 0.6 }}
              />
            </div>

            {/* ── Layer 2: API Layer ── */}
            <motion.div
              variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.5 } } }}
              whileHover={{ y: -4, boxShadow: '0 0 0 1px rgba(41,151,255,0.28), 0 10px 28px rgba(0,0,0,0.45)' }}
              onMouseEnter={() => setHoveredCard(2)}
              onMouseLeave={() => setHoveredCard(null)}
              className="flex flex-col h-full min-h-[280px] bg-[#2c2c2e] rounded-2xl p-6 border border-[#2997FF]/20 transition-shadow"
            >
              <div className="flex items-start justify-between mb-5">
                <div>
                  <p className="text-xs font-mono font-bold text-[#2997FF] mb-1 tracking-wider">02</p>
                  <h3 className="text-lg font-semibold text-[#f5f5f7] leading-snug">API Layer</h3>
                  <p className="text-xs text-[#6e6e73] mt-1">Next.js · TypeScript</p>
                </div>
                <span className="text-xs px-3 py-1 rounded-full border border-[#2997FF]/30 font-mono text-[#2997FF] shrink-0 mt-0.5">Next.js</span>
              </div>

              <ul className="space-y-3 list-none p-0 m-0 mb-5 flex-1">
                {[
                  'Serves precomputed analytical results from DuckDB through read-only endpoints',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-[#d1d1d6]">
                    <span className="text-[#2997FF] mt-px shrink-0">›</span>
                    {item}
                  </li>
                ))}
              </ul>

              <div className="pt-4 border-t border-[#3a3a3c] text-xs text-[#6e6e73] font-mono">Endpoints: /api/phase1 · /api/phase2 · /api/phase3</div>
            </motion.div>

            {/* Connector gap: API -> Presentation (data beam) */}
            <div className="connector-gap hidden md:flex" aria-hidden style={{ zIndex: 0 }}>
              {/* Rail */}
              <div style={{
                position: 'absolute', left: 0, right: 0,
                top: '50%', height: 2, marginTop: -1,
                background: 'rgba(41,151,255,0.22)', borderRadius: 1,
              }} />
              {/* Streak A */}
              <motion.div
                style={{
                  position: 'absolute',
                  top: '50%', marginTop: -2,
                  width: 40, height: 4, borderRadius: 2,
                  background: 'linear-gradient(to right, transparent 0%, #2997FF 28%, #2997FF 72%, transparent 100%)',
                  boxShadow: '0 0 8px 2px rgba(41,151,255,0.3)',
                }}
                animate={{ x: [-48, 136] }}
                transition={{ repeat: Infinity, repeatType: 'loop', duration: 1.3, ease: 'linear' }}
              />
              {/* Streak B — offset */}
              <motion.div
                style={{
                  position: 'absolute',
                  top: '50%', marginTop: -2,
                  width: 40, height: 4, borderRadius: 2,
                  background: 'linear-gradient(to right, transparent 0%, #2997FF 28%, #2997FF 72%, transparent 100%)',
                  boxShadow: '0 0 8px 2px rgba(41,151,255,0.3)',
                }}
                animate={{ x: [-48, 136] }}
                transition={{ repeat: Infinity, repeatType: 'loop', duration: 1.3, ease: 'linear', delay: 0.65 }}
              />
            </div>

            {/* ── Layer 3: Presentation Layer ── */}
            <motion.div
              variants={{ hidden: { opacity: 0, y: 8 }, show: { opacity: 1, y: 0, transition: { duration: 0.5 } } }}
              whileHover={{ y: -4, boxShadow: '0 0 0 1px rgba(255,214,10,0.28), 0 10px 28px rgba(0,0,0,0.45)' }}
              onMouseEnter={() => setHoveredCard(3)}
              onMouseLeave={() => setHoveredCard(null)}
              className="flex flex-col h-full min-h-[280px] bg-[#2c2c2e] rounded-2xl p-6 border border-[#FFD60A]/20 transition-shadow"
            >
              <div className="flex items-start justify-between mb-5">
                <div>
                  <p className="text-xs font-mono font-bold text-[#FFD60A] mb-1 tracking-wider">03</p>
                  <h3 className="text-lg font-semibold text-[#f5f5f7] leading-snug">Presentation Layer</h3>
                  <p className="text-xs text-[#6e6e73] mt-1">Next.js · React</p>
                </div>
                <span className="text-xs px-3 py-1 rounded-full border border-[#FFD60A]/30 font-mono text-[#FFD60A] shrink-0 mt-0.5">React</span>
              </div>

              <ul className="space-y-3 list-none p-0 m-0 mb-5 flex-1">
                {[
                  'Translates the analytical outputs into interactive dashboards for exploration and comparison',
                ].map((item) => (
                  <li key={item} className="flex items-start gap-2.5 text-sm text-[#d1d1d6]">
                    <span className="text-[#FFD60A] mt-px shrink-0">›</span>
                    {item}
                  </li>
                ))}
              </ul>

              <div className="pt-4 border-t border-[#3a3a3c] text-xs text-[#6e6e73] font-mono">Visuals: trajectories · model findings · scoring views</div>
            </motion.div>

          </motion.div>
        </div>
      </section>


      {/* ── TIMELINE & MILESTONES ── */}
      <section id="timeline" style={{ background: '#0b0b0d', padding: '64px 24px', minHeight: 'calc(100vh - 52px)', position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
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
            {PHASES.map((p) => {
              // Parse deliverables array into objective, methodology, and output sections
              let mode: 'none' | 'objective' | 'methodology' | 'deliverables' = 'none';
              let objectiveText: string | null = null;
              const methodology: string[] = [];
              const outputs: string[] = [];

              p.deliverables.forEach((line) => {
                const token = line.trim();
                const upper = token.toUpperCase();
                if (upper === 'OBJECTIVE') { mode = 'objective'; return; }
                if (upper === 'METHODOLOGY') { mode = 'methodology'; return; }
                if (upper === 'DELIVERABLES') { mode = 'deliverables'; return; }
                if (mode === 'objective' && objectiveText == null) { objectiveText = token; return; }
                if (mode === 'methodology') { methodology.push(token); return; }
                if (mode === 'deliverables') { outputs.push(token); }
              });

              const statusLabel = p.status === 'complete' ? 'Complete' : p.status === 'in-progress' ? 'In progress' : 'Not started';
              const statusBg = p.status === 'complete' ? '#30d158' : p.status === 'in-progress' ? '#ffd60a' : '#a1a1a6';
              const statusColor = p.status === 'complete' || p.status === 'in-progress' ? '#000000' : '#f5f5f7';

              return (
                <div
                  key={p.anchor}
                  style={{
                    background: '#1d1d1f',
                    border: '1px solid #3a3a3c',
                    borderRadius: '14px',
                    padding: '24px',
                    display: 'flex',
                    flexDirection: 'column',
                    minHeight: '380px',
                  }}
                >
                  {/* Header */}
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '16px' }}>
                    <div>
                      <div style={{ fontSize: '11px', color: '#a1a1a6', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: '4px' }}>Phase {p.number}</div>
                      <div style={{ fontSize: '16px', fontWeight: 600, color: '#f5f5f7', lineHeight: 1.3 }}>{p.name}</div>
                    </div>
                    <div style={{ padding: '5px 10px', borderRadius: '999px', background: statusBg, color: statusColor, fontSize: '11px', fontWeight: 600, flexShrink: 0, marginLeft: '12px' }}>
                      {statusLabel}
                    </div>
                  </div>

                  {/* Objective + Methodology */}
                  <ul style={{ margin: 0, paddingLeft: '18px', color: '#a1a1a6', fontSize: '13px', flexGrow: 1 }}>
                    {objectiveText && (
                      <li className="text-sm text-neutral-200" style={{ marginBottom: 12 }}>
                        {objectiveText}
                      </li>
                    )}
                    {methodology.map((m, i) => (
                      <li key={`meth-${i}`} className="text-sm text-neutral-400" style={{ marginBottom: '6px' }}>
                        {m}
                      </li>
                    ))}
                  </ul>

                  {/* Outputs — visually separated, accent-coloured */}
                  <div style={{ borderTop: '1px solid #2c2c2e', marginTop: '20px', paddingTop: '16px' }}>
                    <p style={{ fontSize: '10px', letterSpacing: '0.15em', textTransform: 'uppercase', color: '#a1a1a6', margin: '0 0 12px 0' }}>Outputs</p>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                      {outputs.map((d, i) => (
                        <div key={`out-${i}`} style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <span style={{ display: 'inline-block', width: '3px', height: '20px', background: p.accentColor, borderRadius: '2px', flexShrink: 0 }} />
                          <span style={{ fontSize: '13px', fontWeight: 500, color: '#f5f5f7', lineHeight: 1.4 }}>{d}</span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {/* View button */}
                  <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-end' }}>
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
              );
            })}
          </div>
        </div>
        {/* navigation controls removed */}
      </section>

      {/* SectionNav removed */}
    </>
  );
}

