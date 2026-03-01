'use client';

/**
 * @file NavBar.tsx
 * @description Apple-style sticky navigation bar.
 * Links to each major landing page section: Introduction, Phase 1, Phase 2, Phase 3.
 * Translucent dark backdrop on scroll; transparent when at top.
 *
 * @module layout
 * @inputs None — static nav items
 * @outputs Sticky navigation JSX
 */

import React, { useEffect, useState, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { usePathname } from 'next/navigation';

const NAV_ITEMS = [
  { label: 'Introduction', href: '#introduction' },
  { label: 'Phase 1', href: '#phase1' },
  { label: 'Phase 2', href: '#phase2' },
  { label: 'Phase 3', href: '#phase3' },
] as const;

/**
 * NavBar
 *
 * Sticky top navigation bar matching the Apple AirPods Max page aesthetic.
 * - Transparent at page top, frosted dark on scroll
 * - Each link smooth-scrolls to its section anchor
 * - Active section highlighted with blue underline indicator
 *
 * @returns {JSX.Element}
 */
export default function NavBar() {
  const [scrolled, setScrolled] = useState(false);
  const pathname = usePathname();
  const router = useRouter();

  // activeSection tracks which in-page section is highlighted. Start empty
  // and compute on mount/route change so we pick up URL hashes correctly.
  const [activeSection, setActiveSection] = useState<string>('');
  // Small client-side toggle used to ensure the Dashboard underline animates
  // (width transition) when navigating to /dashboard. Next may render the
  // nav in its active state immediately which prevents the CSS transition
  // from running; toggling after a tick forces the animation.
  const [dashboardUnderlineActive, setDashboardUnderlineActive] = useState<boolean>(false);
  const [notebooksUnderlineActive, setNotebooksUnderlineActive] = useState<boolean>(false);

  const handleScroll = useCallback(() => {
    setScrolled(window.scrollY > 20);

    // Determine active section by which one is most visible
    const sectionIds = NAV_ITEMS.map((item) => item.href.slice(1));
    for (const id of [...sectionIds].reverse()) {
      const el = document.getElementById(id);
      if (el) {
        const rect = el.getBoundingClientRect();
        if (rect.top <= 80) {
          setActiveSection(id);
          break;
        }
      }
    }
  }, []);

  useEffect(() => {
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, [handleScroll]);

  // Keep activeSection in sync with route changes. If we navigate away from
  // the index page there are no section elements to observe, so clear active.
  useEffect(() => {
    if (pathname !== '/') {
      setActiveSection('');
      return;
    }

    // We're on the homepage. If the URL contains a hash (e.g. /#phase3) prefer
    // to highlight that section. Otherwise run the scroll handler to detect
    // which section is currently visible.
    const hash = typeof window !== 'undefined' ? window.location.hash : '';
    if (hash) {
      const id = hash.slice(1);
      if (document.getElementById(id)) {
        setActiveSection(id);
        return;
      }
    }

    // Fallback: compute active section from scroll position
    handleScroll();
  }, [pathname]);

  // Ensure dashboard underline animates when arriving at /dashboard. Use a
  // short timeout to flip the active flag on the client after navigation.
  useEffect(() => {
    let t: number | undefined;
    if (pathname === '/dashboard') {
      // Clear any previous state then set after a tick so the width
      // transition has a start and end value.
      setDashboardUnderlineActive(false);
      t = window.setTimeout(() => setDashboardUnderlineActive(true), 40);
    } else {
      setDashboardUnderlineActive(false);
    }
    return () => {
      if (t) window.clearTimeout(t);
    };
  }, [pathname]);

  // Same animation trick for the Notebooks route.
  useEffect(() => {
    let t: number | undefined;
    if (pathname === '/notebooks' || pathname.startsWith('/notebooks/')) {
      setNotebooksUnderlineActive(false);
      t = window.setTimeout(() => setNotebooksUnderlineActive(true), 40);
    } else {
      setNotebooksUnderlineActive(false);
    }
    return () => {
      if (t) window.clearTimeout(t);
    };
  }, [pathname]);

  const scrollToSection = (href: string) => {
    const id = href.slice(1);
    const el = document.getElementById(id);

    // If we're already on the index page, smooth-scroll to the anchor.
    if (el && pathname === '/') {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      return;
    }

    // If we're on another route (e.g. /dashboard) navigate to the index with
    // the hash so the browser will land at the target section. Using a full
    // navigation is robust across environments for hash landing behavior.
    if (pathname !== '/') {
      window.location.assign(`/${href}`);
      return;
    }
  };

  return (
    <nav
      role="navigation"
      aria-label="Main navigation"
      style={{
        position: 'fixed',
        top: 0,
        left: 0,
        right: 0,
        zIndex: 50,
        transition: 'background 0.3s ease, backdrop-filter 0.3s ease',
        background: scrolled
          ? 'rgba(29, 29, 31, 0.85)'
          : 'transparent',
        backdropFilter: scrolled ? 'saturate(180%) blur(20px)' : 'none',
        WebkitBackdropFilter: scrolled ? 'saturate(180%) blur(20px)' : 'none',
        borderBottom: scrolled ? '1px solid rgba(58,58,60,0.6)' : 'none',
      }}
    >
      <div
        className="nav-inner"
        style={{
          maxWidth: '1200px',
          margin: '0 auto',
          padding: '0 24px',
          height: '52px',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
        }}
      >
        {/* Logo / project name */}
        <button
          onClick={() => scrollToSection('#introduction')}
          style={{
            background: 'none',
            border: 'none',
            cursor: 'pointer',
            fontSize: '15px',
            fontWeight: 500,
            color: '#f5f5f7',
            letterSpacing: '-0.01em',
            fontFamily: 'inherit',
          }}
          aria-label="Go to Introduction"
        >
          Patent Evolution
        </button>

        {/* Nav links */}
        <ul
          style={{
            listStyle: 'none',
            margin: 0,
            padding: 0,
            display: 'flex',
            gap: '32px',
            alignItems: 'center',
          }}
        >
          {NAV_ITEMS.map(({ label, href }) => {
            const sectionId = href.slice(1);
            const isActive = activeSection === sectionId;
            return (
              <li key={href}>
                <button
                  onClick={() => scrollToSection(href)}
                  style={{
                    background: 'none',
                    border: 'none',
                    cursor: 'pointer',
                    fontSize: '13px',
                    fontWeight: 400,
                    color: isActive ? '#f5f5f7' : '#a1a1a6',
                    fontFamily: 'inherit',
                    padding: '4px 0',
                    position: 'relative',
                    transition: 'color 0.2s ease',
                  }}
                  aria-current={isActive ? 'page' : undefined}
                >
                  {label}
                  {/* Active underline */}
                  <span
                    style={{
                      position: 'absolute',
                      bottom: '-2px',
                      left: 0,
                      width: isActive ? '100%' : '0%',
                      height: '1.5px',
                      background: '#2997ff',
                      borderRadius: '1px',
                      transition: 'width 0.24s ease',
                    }}
                  />
                </button>
              </li>
            );
          })}
          {/* Dashboard link inside the nav list for direct route access */}
          <li>
            {/* Use a button here to avoid global anchor underline rules */}
            <button
              onClick={() => router.push('/dashboard')}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                fontSize: '13px',
                fontWeight: 400,
                color: pathname === '/dashboard' ? '#f5f5f7' : '#a1a1a6',
                fontFamily: 'inherit',
                padding: '4px 0',
                position: 'relative',
                display: 'inline-block',
              }}
              aria-current={pathname === '/dashboard' ? 'page' : undefined}
            >
              Dashboard
              <span
                style={{
                  position: 'absolute',
                  bottom: '-2px',
                  left: 0,
                  width: dashboardUnderlineActive ? '100%' : '0%',
                  height: '1.5px',
                  background: '#2997ff',
                  borderRadius: '1px',
                  transition: 'width 0.24s ease',
                }}
              />
            </button>
          </li>
          {/* Notebooks link — same style as Dashboard */}
          <li>
            <button
              onClick={() => router.push('/notebooks')}
              style={{
                background: 'none',
                border: 'none',
                cursor: 'pointer',
                fontSize: '13px',
                fontWeight: 400,
                color: (pathname === '/notebooks' || pathname.startsWith('/notebooks/')) ? '#f5f5f7' : '#a1a1a6',
                fontFamily: 'inherit',
                padding: '4px 0',
                position: 'relative',
                display: 'inline-block',
              }}
              aria-current={(pathname === '/notebooks' || pathname.startsWith('/notebooks/')) ? 'page' : undefined}
            >
              Notebooks
              <span
                style={{
                  position: 'absolute',
                  bottom: '-2px',
                  left: 0,
                  width: notebooksUnderlineActive ? '100%' : '0%',
                  height: '1.5px',
                  background: '#2997ff',
                  borderRadius: '1px',
                  transition: 'width 0.24s ease',
                }}
              />
            </button>
          </li>
        </ul>
        {/* CV button (kept) */}
        <a
          href="/cv"
          style={{
            display: 'inline-block',
            marginLeft: '12px',
            background: 'transparent',
            color: '#2997ff',
            border: '1px solid #2997ff',
            borderRadius: '999px',
            padding: '8px 14px',
            fontSize: '13px',
            textDecoration: 'none',
            cursor: 'pointer',
            fontFamily: 'inherit',
          }}
          aria-label="Open CV"
        >
          CV
        </a>
      </div>
    </nav>
  );
}
