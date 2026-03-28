# 02 Introduce Patent Dataset - Implementation Plan

## Project Context
**Technical Stack:** Next.js 14 (App Router), React 18, TypeScript, Tailwind CSS  
**Backend:** Next.js API routes (Node.js) — no external database or cache layer  
**Data:** Pre-computed JSON summaries read from the filesystem (`data/outputs/`)  
**Infrastructure:** Vercel (or local `next dev`); GitHub Actions CI/CD

> **Note:** MongoDB, Prisma, and Redis have been removed from this project.
> All data is sourced from Parquet-backed Python pipeline outputs, serialised to JSON
> and read directly from the filesystem via `lib/db.ts`. No ORM or cache layer is required.

## User Story
As a researcher or analyst, I want the system to introduce and contextualize the patent dataset at the start of the workflow, so that I understand the data source, time coverage, and fields being used in the analysis.

Source: `docs/stories/01-introduce-patent-dataset.md`

## Pre-conditions
- Repo builds (`npx tsc --noEmit` passes) and Next.js dev server runs locally (`npx next dev`).
- Static metadata is defined in `lib/metadata-service.ts` (no external DB required).
- No environment variables are needed for this story.
- Story 01 (project introduction) UI is already in place (`IntroSection.tsx`).

## Business Requirements
- Display dataset provenance (PatentView/USPTO) prominently before processing.
  - Success metric: Visible in first viewport on desktop 100% of test page loads.
- Show time coverage (start/end year) and fields used (`title`, `abstract`, `publicationYear`).
  - Success metric: No missing values in 95%+ automated test runs.
- Landing page must visually match the **Apple AirPods Max product page** aesthetic (dark, Apple design tokens, SF Pro Display, pill CTAs).
  - Success metric: Black (`#000000`) background, `#f5f5f7` text, `#2997ff` blue accent rendered on all page loads.
- A sticky navigation bar must appear at the top of every page with links to **Introduction**, **Phase 1**, **Phase 2**, **Phase 3**.
  - Success metric: Nav present, transparent at top, frosted-glass on scroll, active section underlined in `#2997ff`.
- Each page section must include up/down **slide navigation buttons** to allow users to move between sections.
  - Success metric: `SectionNav` buttons present at bottom of each section; clicking scrolls smoothly to the target section.
  - **Implementation note:** `SectionNav` is rendered in `app/page.tsx` as a fixed right-side floating widget with up/down section navigation, section dot indicator, and zoom in/out (70%–150%) controls.
- Do **not** show fake loading animations or misleading progress indicators.
  - Success metric: All loading/progress indicators reflect real processing only.

## Technical Specifications

### Integration Points
- API: `GET /api/data/metadata` returns static dataset metadata (no DB, no cache).
- Metadata is defined as a constant in `lib/metadata-service.ts` and returned synchronously.
- `lib/db.ts` provides `readOutputJson<T>(path)` and `outputExists(path)` helpers for reading pre-computed phase output JSON from `data/outputs/`.

### API & Data Contract
```ts
interface DatasetMetadata {
  source: string;
  provenance?: string;
  timeCoverage: { start: number; end: number };
  fieldsUsed: string[];
  recordCount?: number;
}

interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: { code: string; message: string };
}
```

### Static Metadata (lib/metadata-service.ts)
```ts
// No DB or Redis — entirely static. Synchronous return.
const DATASET_METADATA: DatasetMetadata = {
  source: 'PatentView',
  provenance: 'United States Patent and Trademark Office (USPTO)',
  timeCoverage: { start: 1976, end: 2025 },
  fieldsUsed: ['title', 'abstract', 'publicationYear', 'forwardCitationCount'],
  recordCount: 9_361_444,
};

export function getDatasetMetadata(): ApiResponse<DatasetMetadata> {
  return { success: true, data: DATASET_METADATA };
}
```

### Route (app/api/data/metadata/route.ts)
```ts
import { NextResponse } from 'next/server';
import { getDatasetMetadata } from '@/lib/metadata-service';

export async function GET() {
  const result = getDatasetMetadata();
  return NextResponse.json(result);
}
```

### No Caching / No Queue
There is no Redis caching layer and no BullMQ ingest queue in this project. The metadata
endpoint is a pure static read. All progress indicators (if shown) reflect real filesystem
state via `outputExists()` — never fake or simulated.

### Observability & Logging
- Structured logs via `lib/logger.ts` on the server side.
- No Sentry in this prototype (local dev + CI only).
- API returns structured `ApiResponse<T>` — no raw stack traces to client.

## Design Specifications

### Visual Design — Apple AirPods Max Reference
The landing page adopts its color palette and typography directly from the
**Apple AirPods Max product page** (`https://www.apple.com/airpods-max/`).

| Token | Value | Usage |
|-------|-------|-------|
| `--bg-primary` | `#000000` | Hero / section background |
| `--bg-surface` | `#1d1d1f` | Card/section surfaces |
| `--bg-card` | `#2c2c2e` | Elevated card background |
| `--text-primary` | `#f5f5f7` | Headings and body |
| `--text-secondary` | `#a1a1a6` | Subheadings, captions |
| `--text-muted` | `#6e6e73` | Metadata, eyebrows, dividers |
| `--accent-blue` | `#2997ff` | CTAs, links, active nav |
| `--accent-green` | `#30d158` | Phase 1/2/3 complete status chip |
| `--accent-yellow` | `#ffd60a` | Phase 2 accent color |
| `--border` | `#3a3a3c` | Card and divider borders |

**Font stack:** `"SF Pro Display", -apple-system, BlinkMacSystemFont, "Helvetica Neue", sans-serif`

### Page Layout Architecture
The landing page is a **single-page catalog layout**, not a multi-page app.
It is composed of four named sections that anchor navigation:

| Section | Anchor | Background | Status indicator |
|---------|--------|------------|-----------------|
| Introduction | `#introduction` | `#000000` | — |
| Phase 1 | `#phase1` | `#000000` | Green · Complete |
| Phase 2 | `#phase2` | `#000000` | Green · Complete |
| Phase 3 | `#phase3` | `#000000` | Green · Complete |

### Sticky Navigation Bar (`NavBar.tsx`)
- Fixed to the top of the viewport (`position: fixed; top: 0; z-index: 50`).
- Links: **Patent Evolution** (logo, scrolls to Introduction) + Introduction · Phase 1 · Phase 2 · Phase 3.
- Transparent when at top of page; frosted glass (`backdrop-filter: blur(20px); background: rgba(29,29,31,0.85)`) when scrolled.
- Active section link underlined with `#2997ff` (2px); determined via `scroll` event listener.
- **Implementation note:** `NavBar` is a Client Component (`'use client'`) because it uses `useState` and `useEffect` for scroll tracking.

### Section Navigation (`SectionNav.tsx`)
- Each section ends with `SectionNav` — pill buttons (outlined and filled) that smooth-scroll to the adjacent section.
- `prev` button: outlined `border: 1px solid #3a3a3c`, hover → `#2997ff` border.
- `next` button: filled `background: #2997ff`.
- Uses `document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' })` — therefore a **Client Component** (`'use client'`).

### Dataset Introduction (`DatasetIntro` within IntroSection)
The patent dataset is surfaced in `IntroSection.tsx` as a **dedicated Dataset section** between the Objective and Hypotheses sub-regions.

- **Dataset badge** (hero): `"9,361,444 patents · PatentView / USPTO · 1976–2025"` rendered as a pill tag in the hero sub-region.
- **Dataset section** (`id="dataset"`, `bg: #000000`): Full PatentView (USPTO) card with a five-column summary row:

  | Column | Icon colour | Label | Rows |
  |--------|------------|-------|------|
  | 1 | `#2997ff` | Patent / Metadata | ~9.3M |
  | 2 | `#2997ff` | Patent / Abstracts | ~9.3M |
  | 3 | `#30D158` | US Citations | ~77M |
  | 4 | `#FFD60A` | CPC / Classifications | ~58M |
  | 5 | `#2997ff` | CPC / Titles | ~9.3M |

  Icons are inline SVGs, placed to the left of each two-line label. Row counts use a monospace font stack (`"SF Mono", "JetBrains Mono", "Fira Code", monospace`). Column max-width: 1200px; columns use `flex: '1 1 180px'` with `flexWrap`.
- **Standalone route `/dataset`**: Server component (`app/dataset/page.tsx`) mirrors the same five-column card for direct linking.
- **Fields documented** (hypothesis/objective cards): Context clarifies that `title`, `abstract`, `publicationYear`, and `forwardCitationCount` are the fields used.

### Component Map
```
app/
├── page.tsx                        # Imports NavBar + 4 page sections
├── layout.tsx                      # Imports globals.css (Tailwind base + CSS tokens)
├── globals.css                     # @tailwind directives + CSS animation keyframes
├── dataset/
│   └── page.tsx                    # Standalone dataset summary page (/dataset route)
└── components/
    ├── layout/
    │   └── NavBar.tsx              # 'use client' — sticky top nav, scroll-aware
    ├── ui/
    │   ├── DatasetIntro.tsx        # Dataset metadata display card (reusable)
    │   └── SectionNav.tsx          # 'use client' — up/down section nav pill buttons
    └── pages/
        ├── IntroSection.tsx        # 'use client' — hero + problem + objective + dataset + hypotheses + timeline
        ├── Phase1Section.tsx       # Server Component — Phase 1 display
        ├── Phase2Section.tsx       # Server Component — Phase 2 display
        └── Phase3Section.tsx       # Server Component — Phase 3 display
```

### Server vs Client Component Rules
| Component | Type | Reason |
|-----------|------|--------|
| `NavBar` | Client (`'use client'`) | `useState` + `useEffect` for scroll detection |
| `SectionNav` | Client (`'use client'`) | `onClick` calling `document.getElementById` |
| `IntroSection` | Client (`'use client'`) | CTA button `onClick` + `useEffect` entrance animation |
| `DatasetIntro` | Server | Static metadata display; no browser APIs |
| `Phase1Section` | Server | Static content only; no browser APIs |
| `Phase2Section` | Server | Static content only; no browser APIs |
| `Phase3Section` | Server | Static content only; no browser APIs |

> **Rule:** Event handlers (`onClick`, `onChange`, etc.) may **never** be passed as
> props to a Server Component. Convert only the components that require interactivity.

## Implementation Tasks

### ✅ 1. Static Metadata Service
- File: `lib/metadata-service.ts`
- `getDatasetMetadata()` returns `ApiResponse<DatasetMetadata>` synchronously.
- No DB, no Redis, no Prisma.
- **Status: Complete**

**Note:** A temporary photographic placeholder has been added as the hero image for visual QA. File: `public/images/hero-steve-jobs.jpg`.

- Source: Julia de Boer / The Next Web — licensed CC BY-SA 2.0 (Wikimedia Commons).
- Attribution requirement: provide credit and link to license where used. See file page: https://commons.wikimedia.org/wiki/File:Steve_Jobs_is_a_genius_-_TNW_Conference_2010_-_Day_2_(4562970384).jpg
### ✅ 2. Metadata API Route
- File: `app/api/data/metadata/route.ts`
- `GET` handler calls `getDatasetMetadata()` and returns `NextResponse.json(result)`.
- **Status: Complete**

### ✅ 3. globals.css
- File: `app/globals.css`
- Contains `@tailwind base/components/utilities` directives.
- Defines CSS animation keyframes (`fadeInUp`, delay variants).
- Sets `html { scroll-behavior: smooth }` and `body` base styles (black bg, SF Pro font).
- Imported in `app/layout.tsx`.
- **Status: Complete**

### ✅ 4. NavBar Component
- File: `app/components/layout/NavBar.tsx`
- Client Component (`'use client'`).
- Sticky top nav; scroll listener updates `scrolled` and `activeSection` state.
- Uses inline styles to avoid Tailwind JIT limitations in dynamic class names.
- Links: Introduction · Phase 1 · Phase 2 · Phase 3.
- **Status: Complete**

### ✅ 5. SectionNav Component
- File: `app/components/ui/SectionNav.tsx`
- Client Component (`'use client'`).
- Renders up/down pill buttons using `document.getElementById(id)?.scrollIntoView(...)`.
- Props: `prev`, `prevLabel`, `next`, `nextLabel` — all optional.
- **Status: Complete**

### ✅ 6. DatasetIntro Component
- File: `app/components/ui/DatasetIntro.tsx`
- Server Component — static metadata card.
- Displays source, provenance, time coverage, and fields used.
- **Status: Complete**

### ✅ 7. IntroSection (Landing Hero with Dataset Badge and Dataset Section)
- File: `app/components/pages/IntroSection.tsx`
- Client Component (`'use client'`) — CTA onClick + useEffect entrance animation.
- Contains: full-viewport hero (radial glow, display headline, subhead, pill CTAs, dataset badge, scroll indicator), problem statement card, objective card with Model Principles, **Dataset section** (PatentView USPTO five-column card), hypothesis cards (H1, H2), timeline.
- Dataset badge `"9,361,444 patents · PatentView / USPTO · 1976–2024"` displayed in hero.
- **Status: Complete**

### ✅ 7a. Standalone Dataset Page
- File: `app/dataset/page.tsx`
- Server Component — mirrors the five-column PatentView card from `IntroSection`.
- Available at `/dataset` route.
- **Status: Complete**

### ✅ 8. Phase Section Components
- Files: `Phase1Section.tsx`, `Phase2Section.tsx`, `Phase3Section.tsx` in `app/components/pages/`.
- Server Components (no interactivity).
- Phase 1: stats grid, 4-step methodology, output file listing. Green `#30d158` accent. Status: Complete.
- Phase 2: 6 feature cards, modelling principles, leakage prevention badge. Yellow `#ffd60a` accent. Status: Complete.
- Phase 3: 4-step scoring process, disclaimer card. Blue `#2997ff` accent. Status: Complete.
- `<SectionNav>` is rendered in `app/page.tsx` as a fixed right-side widget — not inside individual phase sections.
- **Status: Complete (static display)**

### ✅ 9. Root Page Composition
- File: `app/page.tsx`
- Imports and renders: `NavBar`, `IntroSection`, `Phase1Section`, `Phase2Section`, `Phase3Section`, footer.
- **Status: Complete**

### ✅ 10. Tests
- Unit: `__tests__/unit/DatasetIntro.test.tsx` — renders metadata card, asserts fields.
- Integration: `__tests__/integration/metadata-api.test.ts` — GET /api/data/metadata returns expected shape.
- Error handling: `__tests__/integration/metadata-api-error-handling.test.ts`.
- All 85 tests passing (`npx jest --no-coverage`).
- **Status: Complete**

### 🔶 11. Prominent Hero Figure
- `HeroFigure.tsx` — **video placeholder** in the hero viewport. Low-contrast (`opacity: 0.08`), positioned behind headline content, responsive via `.hero-figure` media query in `globals.css`.
- To activate: place `hero.mp4` (and optionally `hero.webm`) in `public/video/` and update the `<source>` `src` attributes in `app/components/ui/HeroFigure.tsx`.
- Recommended spec: **1920 × 1080 px · 16:9 · 10–30 s loop · MP4 (H.264) + WebM (VP9) · muted**.
- **Status: Placeholder in place — real video TBD**

### ✅ 12. Responsive Typography & Layout
- Major headings and subheads use `clamp(...)` for fluid typography (see `IntroSection.tsx` headings). Grid and flex containers use `flex-wrap` and `minmax()` to collapse gracefully on narrow viewports.
- CSS responsive tweaks are present in `app/globals.css` (media queries for ≤640px and 641–1024px) that adjust `.nav-inner`, `#intro-content` and `.hero-figure` scaling/opacities.
- Visual QA recommended at 375px / 768px / 1200px, but functional responsive rules are in place.
- **Status: Complete**

## Testing Strategy
- **Unit tests:** Render components with mock props; assert all metadata fields are present.
- **Integration tests:** Call `GET /api/data/metadata` and assert `success: true`, correct `source`, `timeCoverage`, and `fieldsUsed`.
- **TypeScript check:** `npx tsc --noEmit` must return exit code 0.
- **Visual check:** Open `http://localhost:3001` — confirm black background, white text, blue accents, navigation bar, hero headline, section nav buttons, and dataset badge visible.
- No E2E framework required for MVP; manual browser verification is sufficient.

## CI / Deployment
- `ci.yml`: runs `npm ci`, `npm run lint`, `npm test`, `npx tsc --noEmit`, `npm run build`.
- No `DATABASE_URL` or `REDIS_URL` secrets needed — all data is static.
- Deploy to Vercel: zero-config Next.js deployment.

## Timeline (actual)
- Day 1 ✅ Static metadata API + unit tests
- Day 2 ✅ `DatasetIntro` component + layout fix (missing `globals.css` import)
- Day 3 ✅ Full landing page redesign: NavBar, 4-section catalog layout, SectionNav, Apple AirPods Max aesthetic
- Day 4 🔲 Hero figure + responsive polish

## Acceptance Criteria Mapping
| Requirement | Verification |
|-------------|-------------|
| Source/provenance visible | Unit test + manual check |
| Coverage and fields shown | Unit + integration test |
| Black `#000000` background, `#f5f5f7` text | Manual browser check |
| Sticky nav with 4 links | Manual browser check |
| Active section underlined in `#2997ff` | Manual scroll check |
| Section up/down buttons smooth-scroll | Manual browser check |
| No fake loading animations | Code review (no `setTimeout` fake progress) |
| TypeScript clean | `npx tsc --noEmit` → exit code 0 |
| All 85 tests pass | `npx jest --no-coverage` → 85/85 |

## Potential Blockers & Mitigations
- **No `globals.css` imported** → Tailwind classes ignored, page renders as unstyled HTML.
  *Mitigation:* Import `./globals.css` in `app/layout.tsx`. **Already resolved.**
- **Event handlers in Server Components** → Next.js runtime error (`onClick` cannot be passed to Server Component props).
  *Mitigation:* Add `'use client'` directive to `NavBar`, `SectionNav`, and any component using `onClick` or `useEffect`. **Already resolved.**
- **Port conflicts on dev server** → `EADDRINUSE` on `npx next dev`.
  *Mitigation:* Use `npx next dev --port 3001` or kill the existing Node process with `Stop-Process`.

---

## Task Status

Story: 02 — Introduce Patent Dataset  
**Story Status: [x] Complete**

| Task | Status |
|------|--------|
| Static Metadata Service (`lib/metadata-service.ts`) | ✅ Complete |
| Metadata API Route (`/api/data/metadata`) | ✅ Complete |
| `globals.css` + Tailwind directives | ✅ Complete |
| NavBar sticky navigation | ✅ Complete |
| SectionNav up/down buttons | ✅ Complete |
| DatasetIntro component | ✅ Complete |
| IntroSection hero + dataset section (Client Component) | ✅ Complete |
| Standalone dataset page (`/dataset`) | ✅ Complete |
| Phase1/2/3 Section components | ✅ Complete (static display) |
| Root page composition (`page.tsx`) | ✅ Complete |
| Tests (85/85 passing) | ✅ Complete |
| Prominent hero figure | � Placeholder in place — real video TBD |
| Responsive typography polish | ✅ Complete |

---

Created from `docs/stories/01-introduce-patent-dataset.md`. Last updated: February 21, 2026.
