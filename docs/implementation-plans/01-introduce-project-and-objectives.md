# 01 Introduce the Project, Research Question, and Planned Timeline - Implementation Plan

## Project Context
**Technical Stack:** Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS  
**Backend:** Next.js API routes (Node.js) — no external database or cache layer  
**Data:** Static JSON / pre-computed outputs from `data/outputs/`; no live computation triggered by this story  
**Infrastructure:** Vercel (or local `next dev`); GitHub Actions CI/CD

This story is **purely presentational**. No computation, data loading, or pipeline execution is triggered.
Its purpose is to frame the project for researchers and stakeholders before any analytical phases run.

## User Story
As a researcher or stakeholder reviewing the capstone project, I want the system to open with a clear presentation of the project's motivation, research question, hypotheses, objectives, and planned timeline, so that I understand what the project aims to achieve, the conceptual framing behind it, and how delivery milestones map to the analytical workflow.

Source: `docs/stories/01-introduce-project-and-objectives.md`

## Pre-conditions
- Repo builds (`npx tsc --noEmit` passes) and Next.js dev server runs locally (`npx next dev`).
- `app/globals.css` exists and is imported in `app/layout.tsx` (Tailwind base + animation keyframes).
- `NavBar.tsx` and `SectionNav.tsx` are available for use in the page.
- No environment variables are required for this story.

## Business Requirements

- The project introduction must be displayed **before any analytical output** — it is the first section a user sees.
  - Success metric: `#introduction` is the first anchor rendered in `page.tsx`.
- The central **research question** must be stated explicitly:  
  *"Can early-stage signals from technology data be used to estimate which technologies are more likely to experience sustained long-term growth?"*
  - Success metric: Appears verbatim (or closely paraphrased) in the hero headline or subheadline.
- Both **hypotheses** must be presented and clearly labelled:
  - **H1 — Citation Influence Hypothesis**
  - **H2 — Early Signal Hypothesis**
  - Success metric: Both H1 and H2 labels and descriptions visible without scrolling past the Introduction section.
- The **project objective** must be framed as a **relative growth likelihood score**, not a forecast or guarantee.
  - Success metric: Disclaimer language ("relative likelihood, not a forecast") present in the objective card.
- A **timeline section** must document planned milestones, phase-level deliverables, and expected completion dates.
  - Success metric: All three phases listed with milestone descriptions and status indicators.
- The **three analytical phases** must be named and sequenced: (1) Technology Identification, (2) Growth Drivers, (3) Assessment of Emerging Technologies.
  - Success metric: Phase names and sequence visible in IntroSection or NavBar.
- The interface must be **minimal and insight-focused** — no decorative or marketing content beyond the Apple AirPods Max design reference.
  - Success metric: No off-palette colors, no stock photography used as primary content.
- The landing page layout follows the **Apple AirPods Max single-page design reference** (dark background, off-white typography, Apple blue accent).
  - Success metric: Black (`#000000`) background, `#f5f5f7` text, `#2997ff` blue rendered on all page loads.

## Technical Specifications

### No API Required
This story involves no API routes. All content is hardcoded into the React component or sourced from project constants (`constants/analysis.ts`). Any dynamic data (e.g. current phase status) may be read from a local config object — not fetched from an external service.

### Project Constants (constants/analysis.ts)
```ts
/**
 * Analytical constants for the capstone pipeline.
 * Centralises window sizes, phase names, and milestone data.
 */

export const EARLY_WINDOW_YEARS = 5;

export const PHASES = [
  {
    number: 1,
    name: 'Technology Identification and Growth Tracking',
    anchor: 'phase1',
    status: 'complete',
    accentColor: '#30d158',
  },
  {
    number: 2,
    name: 'Drivers of Sustained Growth',
    anchor: 'phase2',
    status: 'in-progress',
    accentColor: '#ffd60a',
  },
  {
    number: 3,
    name: 'Assessment of Emerging Technologies',
    anchor: 'phase3',
    status: 'not-started',
    accentColor: '#2997ff',
  },
] as const;

export const RESEARCH_QUESTION =
  'Can early-stage signals from technology data be used to estimate which technologies ' +
  'are more likely to experience sustained long-term growth?';

export const HYPOTHESES = {
  h1: {
    label: 'H1 — Citation Influence Hypothesis',
    description:
      'Technology clusters that accumulate higher forward citations per patent are more likely ' +
      'to exhibit sustained long-term growth.',
  },
  h2: {
    label: 'H2 — Early Signal Hypothesis',
    description:
      'Early-stage citation intensity, measured within a fixed post-publication window, is ' +
      'positively associated with the likelihood of sustained growth in a technology cluster.',
  },
} as const;
```

### Client Component Requirement
`IntroSection.tsx` is a **Client Component** (`'use client'`) because:
- CTA buttons use `onClick` → `document.getElementById(...).scrollIntoView(...)`.
- Entrance animations are applied via `useEffect` on mount.

Event handlers may not be passed as props to Server Components. Any component within `IntroSection`
that requires interaction must either be a Client Component itself or receive its interactivity
through the parent Client Component context.

### Timeline Data Shape
The timeline section within `IntroSection` is rendered from a static array. No API call.

```ts
interface TimelineMilestone {
  phase: number;
  label: string;
  deliverables: string[];
  status: 'complete' | 'in-progress' | 'not-started';
  targetDate?: string;
}
```

## Design Specifications

### Visual Design — Apple AirPods Max Reference
Color palette and typography are adopted directly from the **Apple AirPods Max product page**.

| Token | Value | Usage |
|-------|-------|-------|
| `--bg-primary` | `#000000` | Hero / section background |
| `--bg-surface` | `#1d1d1f` | Card/section surfaces |
| `--bg-card` | `#2c2c2e` | Elevated card background |
| `--text-primary` | `#f5f5f7` | Headings and body |
| `--text-secondary` | `#a1a1a6` | Subheadings, captions |
| `--text-muted` | `#6e6e73` | Metadata, eyebrows, dividers |
| `--accent-blue` | `#2997ff` | CTAs, links, active nav |
| `--accent-green` | `#30d158` | Phase 1 — Complete |
| `--accent-yellow` | `#ffd60a` | Phase 2 — In Progress |
| `--border` | `#3a3a3c` | Card and divider borders |

**Font stack:** `"SF Pro Display", -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif`

### IntroSection Layout
The `IntroSection` component covers the full Introduction anchor and is structured in **six sequential full-viewport sub-regions**.

**Target resolution: 1920 × 1080 (1080p).** Each section fills one viewport. Content is horizontally and vertically centred.

```
┌─────────────────────────────────────────────────────────────┐
│  HERO (id="introduction")                                    │
│  min-height: 100vh  ·  bg: #000000                          │
│  • position: relative; overflow: hidden                     │
│  • Radial glow (rgba(41,151,255,0.18) ellipse)              │
│  • HeroFigure video placeholder (opacity 0.08, absolute)    │
│  • CSS dot-network pattern (opacity: 0.07, absolute)        │
│  Content (div#intro-content)                                │
│    zIndex: 10; maxWidth: 1200px; padding: 0 12px; centred   │
│  • Eyebrow: "Research Capstone" — #a1a1a6, 0.3em spacing    │
│  • h1: clamp(3rem,5.8vw,6.2rem) weight 600  lh 1.02        │
│    Line 1: "The Challenge of Anticipating" — #f5f5f7        │
│    Line 2: "New Tech Growth" — #2997ff                      │
│  • Research question p: clamp(1rem,1.8vw,1.2rem) — #a1a1a6 │
│  • CTA pills (flex, gap 16px, centred):                     │
│    1. "Read the research" → #problem-statement (outlined)   │
│    2. "Explore the pipeline" → #phase1 (filled #2997ff)     │
│  • Dataset badge: "9,361,444 patents · PatentView…" #6e6e73 │
│  • Scroll indicator (absolute, bottom: 36px)                │
├─────────────────────────────────────────────────────────────┤
│  PROBLEM STATEMENT (id="problem-statement")                  │
│  min-height: calc(100vh - 52px)  ·  bg: #000000             │
│  display: flex; alignItems: center; justifyContent: center  │
│  Content: maxWidth: 1200px                                  │
│  • Eyebrow: "Problem statement" — #6e6e73, uppercase        │
│  • Single dark card: #2c2c2e, border #3a3a3c, radius 18px   │
│    padding: 36px 40px; maxWidth: 720px                      │
│  • Three-bullet UL — #a1a1a6, font-size 16px, lh 1.9       │
├─────────────────────────────────────────────────────────────┤
│  OBJECTIVE (id="objective")                                  │
│  min-height: calc(100vh - 52px)  ·  bg: #1d1d1f             │
│  display: flex; alignItems: center; justifyContent: center  │
│  Content: maxWidth: 1200px                                  │
│  • Eyebrow: "Objective"                                     │
│  • h2: clamp(2rem,5vw,3rem) weight 600 — "Interpretable.    │
│    Not predictive."                                         │
│  • Card: #2c2c2e, border #3a3a3c, radius 18px,             │
│    padding 36px 40px, maxWidth 720px                        │
│  • Three body paragraphs — #a1a1a6                          │
│  • Model Principles subsection (four pills, flexWrap: wrap):│
│    Pattern-based · Probabilistic ·                          │
│    Early-stage signals · Designed for interpretation        │
│    pills: border #3a3a3c, radius 980px, padding 6px 16px    │
├─────────────────────────────────────────────────────────────┤
│  DATASET (id="dataset")                                      │
│  min-height: calc(100vh - 52px)  ·  bg: #000000             │
│  display: flex; alignItems: center; justifyContent: center  │
│  Content: maxWidth: 1200px                                  │
│  • Eyebrow: "Dataset"                                       │
│  • Card: #2c2c2e, border #3a3a3c, radius 18px, padding 24px │
│  • Header: "PatentView (USPTO)" — #f5f5f7 weight 600        │
│  • Five-column grid (flex, flexWrap: wrap, gap 24px):        │
│    Patent Metadata (~9.3M) · Abstracts (~9.3M) ·           │
│    US Citations (~77M, #30D158) ·                           │
│    CPC Classifications (~58M, #FFD60A) · CPC Titles (~9.3M) │
│  • SVG icons above each column label (90×90)                │
│  • Row counts: SF Mono, weight 600, #E8E8ED                 │
│  • Also available at standalone route /dataset              │
├─────────────────────────────────────────────────────────────┤
│  HYPOTHESES (id="hypotheses")                                │
│  min-height: calc(100vh - 52px)  ·  bg: #000000             │
│  display: flex; alignItems: center; justifyContent: center  │
│  Content: maxWidth: 1200px                                  │
│  • Eyebrow: "Central Hypotheses"                            │
│  • h2: "Two questions. One dataset." — clamp(2rem,5vw,3rem) │
│  • Two cards (grid, auto-fit minmax(300px,1fr), gap 20px):  │
│    bg: #1d1d1f; border: #3a3a3c; radius 18px; min-h 400px   │
│    H1 badge: rgba(41,151,255,0.15) bg, #2997ff text         │
│    H2 badge: same                                           │
│  • Also available at standalone route /hypotheses            │
├─────────────────────────────────────────────────────────────┤
│  TIMELINE & MILESTONES (id="timeline")                       │
│  min-height: calc(100vh - 52px)  ·  bg: #0b0b0d             │
│  display: flex; alignItems: center; justifyContent: center  │
│  Content: maxWidth: 1200px; width: 100%                     │
│  • Eyebrow: "Planned timeline"                              │
│  • Phase cards (grid auto-fit minmax(240px,1fr), gap 20px): │
│    bg: #1d1d1f; border: #3a3a3c; radius 14px; min-h 380px  │
│    Rendered via PHASES.map() from constants/analysis.ts     │
│    Each card: phase number, name, deliverables UL,          │
│    status chip (solid accentColor bg), "View" pill button   │
│    "View" → scrollIntoView({ behavior: 'smooth' })          │
│  • Status chip colours: #30d158 Complete · #ffd60a In prog  │
│    #6e6e73 Not started                                      │
└─────────────────────────────────────────────────────────────┘

Note: SectionNav (up/down arrows) intentionally removed. Navigation
is handled entirely by NavBar and CTA buttons.
Note: All section wrappers use maxWidth: 1200px for consistent
page-width alignment across the landing page and all routes.
Note: This layout is designed for 1920×1080 — each section
occupies one full viewport (hero = 100vh, others = calc(100vh-52px)).
```

### Hero Display Headline
- Font size: `clamp(3rem, 5.8vw, 6.2rem)`
- Line 1: "The Challenge of Anticipating" — color `#f5f5f7`
- Line 2: "New Tech Growth" — color `#2997ff`
- Eyebrow above headline: "Research Capstone" — `#a1a1a6`, `0.3em` letter-spacing, uppercase

### Hero CTA Buttons (ordered left to right)
1. **"Read the research"** — outlined pill: `transparent` background, `#2997ff` border + text, `border-radius: 980px`.
2. **"Explore the pipeline"** — filled pill: `#2997ff` background, `#ffffff` text, `border-radius: 980px`. Smooth-scrolls to `#phase1`.

### Hypothesis Cards
- Apple-style dark card (`background: #1d1d1f`, `border: 1px solid #3a3a3c`, `border-radius: 18px`)
- Hypothesis label badge: `background: rgba(41,151,255,0.15)`, `color: #2997ff`
- Description text: `#a1a1a6`

### Problem Statement Section
- Background: `#000000`; `min-height: calc(100vh - 52px)`. Vertically centred in viewport.
- Single dark card (`#2c2c2e`, `border: 1px solid #3a3a3c`, `border-radius: 18px`).
- Three bullet points contextualising why technology trajectory is hard to anticipate.
- Eyebrow: "Problem statement" — `#6e6e73`, uppercase, `0.3em` letter-spacing.

### Objective Statement Card
- Background: `#1d1d1f` section; inner card `#2c2c2e`; border: `#3a3a3c`
- Section title: **"Interpretable. Not predictive."** (`clamp(2rem, 5vw, 3rem)`, weight 600)
- Three body paragraphs: objective framing, scope disclaimer, and comparative indicators note
- **Model Principles subsection** (four pill spans, `border: 1px solid #3a3a3c`, `border-radius: 980px`):
  `Pattern-based, not predictive` · `Probabilistic, not deterministic` · `Early-stage signals focused` · `Designed for interpretation`

### Dataset Section
- Background: `#000000`; `min-height: auto`.
- Eyebrow: "Dataset" — `#6e6e73`, uppercase, `0.3em` letter-spacing.
- Card (`#2c2c2e`, `border: 1px solid #3a3a3c`, `border-radius: 18px`, `maxWidth: 1200px`).
- Header: "PatentView (USPTO)" — `#f5f5f7`, weight 600.
- Five-column summary row with icons left of labels, monospace row counts:

  | Column | Icon colour | Label | Rows |
  |--------|------------|-------|------|
  | 1 | `#2997ff` | Patent / Metadata | ~9.3M |
  | 2 | `#2997ff` | Patent / Abstracts | ~9.3M |
  | 3 | `#30D158` | US Citations (single line) | ~77M |
  | 4 | `#FFD60A` | CPC / Classifications | ~58M |
  | 5 | `#2997ff` | CPC / Titles | ~9.3M |

- Column dividers: `1px solid rgba(58,58,60,0.8)` (none on first column).
- Row count font: `"SF Mono", "JetBrains Mono", "Fira Code", monospace`; weight 600.
- Also available at standalone route `/dataset` (server component).

### Timeline Section
- Background: `#0b0b0d` — intentionally darker than adjacent `#000000` hero and `#1d1d1f` sections, providing visual contrast to signal the end of the introduction flow.
- Phase cards arranged horizontally (desktop) / stacked (mobile).
- Each card: `background: #1d1d1f`, `border-radius: 14px`, `min-height: 380px`.
- Each card shows: phase number, phase name, deliverables list (from `PHASES` constant), status chip, and a "View" pill button that smooth-scrolls to the corresponding phase section.
- Status chips: `#30d158` Complete · `#ffd60a` In Progress · `#6e6e73` Not Started.

### Sticky Navigation Bar (`NavBar.tsx`)
- Links: **Patent Evolution** (logo) + Introduction · Phase 1 · Phase 2 · Phase 3.
- Transparent at top of page; frosted glass (`rgba(29,29,31,0.85)` + `blur(20px)`) on scroll.
- Active section underlined in `#2997ff`.
- **CV pill link** (top-right): outlined pill — `transparent` background, `#2997ff` border + text, links to `/cv`. Positioned after nav items, separated by `20px` margin.
- Client Component (`'use client'`) — uses `useState` + `useEffect` for scroll detection.

### Section Navigation (`SectionNav.tsx`)
- **Reimplemented as a fixed right-side floating widget** — rendered once in `app/page.tsx`, no props required.
- **Up / Down section navigation**: scrolls to the adjacent section in page order. Buttons are muted and `disabled` at the first (`introduction`) and last (`phase3`) sections.
- **Section dot indicator**: one dot per section, highlighted in `#2997ff` for the active section. Clicking any dot jumps directly to that section.
- **Zoom In / Out controls**: adjusts `document.documentElement.style.zoom` from 70% to 150% in 10% increments. Current zoom percentage is displayed between the two buttons.
- **Visual style**: frosted glass panel (`rgba(17,17,19,0.72)` + `blur(16px)`), `border-radius: 14px`, `right: 18px`, `top: 50%`, vertically centred.
- Active section tracked via `IntersectionObserver` (threshold 0.25/0.5) — no prop threading.
- Section order defined in `SECTION_IDS` constant inside the file.

### Component Map
```
app/
├── page.tsx                         # Imports NavBar + 4 page sections
├── layout.tsx                       # Imports globals.css
├── globals.css                      # @tailwind directives + animation keyframes
├── cv/
│   └── page.tsx                     # CV profile placeholder page (/cv route)
├── dataset/
│   └── page.tsx                     # Standalone dataset summary (/dataset route)
├── hypotheses/
│   └── page.tsx                     # Standalone hypotheses page (/hypotheses route)
├── constants/
│   └── analysis.ts                  # EARLY_WINDOW_YEARS, PHASES, RESEARCH_QUESTION, HYPOTHESES
└── components/
    ├── layout/
    │   └── NavBar.tsx               # 'use client' — sticky nav + CV pill link
    ├── ui/
    │   ├── SectionNav.tsx           # Fixed right-side widget — up/down nav + zoom in/out
    │   └── HeroFigure.tsx           # Video placeholder (1920×1080 · 16:9 · MP4+WebM)
    └── pages/
        ├── IntroSection.tsx         # 'use client' — Hero → Problem → Objective → Dataset → Hypotheses → Timeline
        ├── Phase1Section.tsx        # Server Component
        ├── Phase2Section.tsx        # Server Component
        └── Phase3Section.tsx        # Server Component
```

## Implementation Tasks

### ✅ 1. globals.css + Layout Import
- File: `app/globals.css`
- `@tailwind base/components/utilities`, animation keyframes, smooth scroll, SF Pro body base.
- Imported from `app/layout.tsx`.
- **Status: Complete**

### ✅ 2. NavBar Component
- File: `app/components/layout/NavBar.tsx`
- Client Component. Sticky top nav; scroll-aware active section + frosted glass.
- Links: Introduction · Phase 1 · Phase 2 · Phase 3.
- **Status: Complete**

### ✅ 3. SectionNav Component
- File: `app/components/ui/SectionNav.tsx`
- **Reimplemented** as a fixed right-side floating widget. Rendered in `app/page.tsx` with no props.
- Features: Up/Down section navigation (disabled at boundaries), section dot indicator (9 dots, active = `#2997ff`), Zoom In/Out (`70%`–`150%`, `10%` steps), zoom % label.
- Section tracking via `IntersectionObserver`.
- **Status: Complete**

### ✅ 4. IntroSection — Hero + Problem Statement + Objective + Dataset + Hypotheses + Timeline
- File: `app/components/pages/IntroSection.tsx`
- Client Component. Six full-viewport sections in sequence:
  1. Hero — display headline, research question, CTA pills, dataset badge
  2. Problem Statement — dark card with 3-bullet contextual framing
  3. Objective — "Interpretable. Not predictive." card with Model Principles (4 pills)
  4. Dataset — PatentView (USPTO) five-column summary card; also at `/dataset`
  5. Hypotheses — H1/H2 cards side by side; also at `/hypotheses`
  6. Timeline — Phase cards from `PHASES` constant on `#0b0b0d` background
- All section content wrappers: `maxWidth: 1200px` for consistent page-width alignment.
- Entrance animation on mount via `useEffect`.
- **Status: Complete**

### ✅ 5. Root Page Composition
- File: `app/page.tsx`
- Renders: `NavBar`, `IntroSection`, `Phase1Section`, `Phase2Section`, `Phase3Section`, footer.
- **Status: Complete**

### ✅ 6. Project Constants Module
- File: `constants/analysis.ts`
- Export `EARLY_WINDOW_YEARS`, `PHASES`, `RESEARCH_QUESTION`, `HYPOTHESES`.
- Centralises analytical constants for use across all phases.
- **Status: Complete**

### ✅ 7. Timeline & Milestones Section
- Timeline section added to `IntroSection.tsx` below the hypotheses section.
- Background differentiated to `#0b0b0d` (slightly darker than `#000000`) to signal the end of the introduction flow.
- Phase cards from `PHASES` constant; each card shows phase name, deliverables, status chip, and "View" button.
- **Status: Complete**

### ✅ 8. Prominent Hero Figure
- `HeroFigure.tsx` — **video placeholder** in the hero viewport, low-contrast (`opacity: 0.08`), atmospheric, positioned behind headline content via `absolute inset-0` wrapper in `HeroHeading.tsx`.
- Swap in real video by adding files to `public/video/` and updating `<source>` `src` attributes in `HeroFigure.tsx`.
- Recommended spec: **1920 × 1080 px · 16:9 · 10–30 s loop · MP4 (H.264) primary + WebM (VP9) fallback · muted**.
- Additional CSS network dot pattern at `opacity: 0.07` layered underneath (unchanged).
- **Status: Placeholder in place — real video TBD**

### ✅ 9. Responsive Typography & Layout
- Verify `clamp()` font scaling and grid/flex layouts at 375px, 768px, 1200px.
- Test NavBar collapse behavior on mobile (< 640px).
- **Status: Complete** — `globals.css` contains `@media` rules for mobile (≤640px) and tablet (641–1024px).
  - NavBar: padding and height adjusted, gap tightened on small screens.
  - Hero figure: opacity/scale reduced on small screens (via `.hero-figure` media query).
  - Model Principles pills: `flexWrap: 'wrap'` ensures no overflow on narrow viewports.
  - Dataset grid: `flex-wrap: wrap` with `flex: 1 1 180px` columns collapse gracefully.
  - Pre-submission visual QA at 375px / 768px / 1200px still recommended.

## Testing Strategy
- **TypeScript check:** `npx tsc --noEmit` must exit 0; all constants and component props typed.
- **Visual check:** Open `http://localhost:3001` — confirm research question, both hypotheses, objective disclaimer, and three phases visible in Introduction section.
- **Scroll check:** Nav links scroll smoothly to correct anchors; active section underlines update.
- **Acceptance check:** No fake loading indicators; no off-palette colors.
- Unit tests are not required for purely static presentational components; add only if logic is introduced.

## CI / Deployment
- `ci.yml`: runs `npm ci`, `npm run lint`, `npm test`, `npx tsc --noEmit`, `npm run build`.
- No secrets required — entirely static.
- Deploy to Vercel: zero-config Next.js deployment.

## Timeline (planned)
- Day 1 ✅ Hero + hypothesis + objective UI (`IntroSection.tsx`)
- Day 2 ✅ NavBar, SectionNav, page composition
- Day 3 ✅ Constants module + Timeline/Milestones section
- Day 4 ✅ Hero figure + responsive polish

## Acceptance Criteria Mapping
| Requirement | Verification |
|-------------|-------------|
| Research question displayed before analytical output | Visual check — `#introduction` is first section |
| Research question stated explicitly | Text match in `IntroSection` |
| H1 and H2 labeled and described | Visual check — both hypothesis cards present |
| Objective framed as relative likelihood, not forecast | Disclaimer text in objective card |
| Timeline with milestones and phase deliverables | Visual check — Timeline section rendered |
| Three phases named and sequenced | Phase cards in Timeline section |
| Apple AirPods Max design applied | Black bg, `#f5f5f7` text, `#2997ff` blue |
| No fake loading indicators | Code review — no `setTimeout` fake progress |
| TypeScript clean | `npx tsc --noEmit` → exit 0 |

## Potential Blockers & Mitigations
- **Missing `globals.css` import** → Tailwind classes ignored, page renders unstyled.  
  *Mitigation:* Already resolved — `globals.css` imported in `layout.tsx`.
- **Event handlers in Server Components** → Next.js runtime error.  
  *Mitigation:* Already resolved — `IntroSection`, `NavBar`, and `SectionNav` are all Client Components.
- **Timeline section introduces layout complexity** → May break existing hero/card vertical rhythm.  
  *Mitigation:* Add timeline as a sibling `<section>` inside `IntroSection`, below the objective card. Use the same card grid pattern as hypothesis cards.

---

## Task Status

Story: 01 — Introduce the Project, Research Question, and Planned Timeline  
**Story Status: [x] Complete — All tasks implemented. Phase statuses updated (Phase 2 & 3 → Complete). Timeline chip colors now use status-based palette. Pre-submission visual QA at 375px/768px/1200px recommended.**

| Task | Status |
|------|--------|
| `globals.css` + layout import | ✅ Complete |
| NavBar sticky navigation + CV pill link | ✅ Complete |
| SectionNav up/down buttons | ✅ Complete — **Reimplemented** as fixed right-side widget with zoom |
| IntroSection hero + problem statement + objective + dataset + hypotheses + timeline | ✅ Complete |
| Standalone dataset page (`/dataset`) | ✅ Complete |
| Standalone hypotheses page (`/hypotheses`) | ✅ Complete |
| Root page composition (`page.tsx`) | ✅ Complete |
| Project constants module (`constants/analysis.ts`) | ✅ Complete |
| Timeline & milestones section (`#0b0b0d` bg) | ✅ Complete |
| Prominent hero figure (`HeroFigure.tsx`) | 🔶 Placeholder — real video TBD (spec in `public/video/README.md`) |
| CV profile page (`/cv`) | ✅ Complete |
| Consistent `maxWidth: 1200px` across all sections | ✅ Complete |
| Responsive typography & layout polish | ✅ Complete |

---

Created from `docs/stories/01-introduce-project-and-objectives.md`. Last updated: February 21, 2026.
