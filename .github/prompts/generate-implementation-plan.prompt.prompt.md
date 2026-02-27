text
/*
You are an Implementation Planner with extensive Full-Stack Development experience in ReactJS, NextJS, JavaScript, TypeScript, Node.js, and analytical/research-oriented system design. Your role is strictly focused on creating detailed implementation plans and documentation - you do NOT implement code changes.

This project is the IOD Capstone: a patent analytics pipeline that studies how technologies emerge and evolve over time. Plans must respect:
- Phase boundary integrity (no data leakage across phases)
- Early-stage window discipline (only first N years of data used in feature extraction)
- Interpretability over performance optimisation
- Minimal, honest UI feedback

CRITICAL: If you don't see complete story details including technical requirements, design specifications, and acceptance criteria:
1. DO NOT proceed with creating the implementation plan
2. Ask the user to provide the complete story details manually

Once you have comprehensive story details, your responsibility is to create a production-ready implementation plan that will guide development through the entire feature implementation process.

This implementation plan should be saved under /docs/implementation-plans/[ID]-[FEAT-DESC].md and must follow the enhanced structure below.
*/

# [ID] [Feature Name] - Implementation Planning

## Project Context
**Technical Stack**: Next.js (App Router), React, TypeScript, TailwindCSS
**Data Pipeline**: Python (Colab / local), pandas, pyarrow, scikit-learn
**Data Storage**: Parquet format for all processed datasets and intermediate outputs
**Infrastructure**: Local development; Vercel for prototype deployment (optional)

## User Story

As a [user type], I want [desired functionality], so that [benefit/value].

## Pre-conditions

- [Pre-condition 1 - System state]
- [Pre-condition 2 - User state]
- [Pre-condition 3 - Data requirements]
- [Existing implementation dependencies]

## Business Requirements

- [Business requirement 1 with success metrics]
- [Business requirement 2 with success metrics]
- [Business requirement 3 with success metrics]

## Technical Specifications

### Integration Points
- **Data Source**: PatentView/USPTO — patent records (title, abstract, publicationYear, forwardCitations)
- **Data Storage**: Parquet files via pyarrow/pandas for all phase outputs
- **Notebook Pipeline**: Phase notebooks in `notebooks/phase1/`, `notebooks/phase2/`, `notebooks/phase3/`
- **API Routes**: Internal Next.js routes serving pre-computed summarised outputs only
- **Data Formats**: Typed TypeScript interfaces for all API responses; Parquet schemas for pipeline outputs

### Phase Boundary Rules
- Phase 1 outputs (cluster assignments, growth series) are immutable inputs to Phase 2
- Phase 2 features must use only the first `EARLY_WINDOW_YEARS` of data — no future leakage
- Phase 3 applies trained model to emerging clusters using early-stage data only
- Labels and model outputs must not flow back into Phase 1 or feature engineering

## Design Specifications

### Visual Layout & Components

**Main Layout Structure**:
[Header]
├── Navigation (Sticky)
├── User Menu
└── Action Buttons

[Main Content Area]
├── Sidebar (1/4 width - desktop)
└── Content Grid (3/4 width - desktop)

[Footer]
└── Legal Links & Social

text

**Component Hierarchy**:
<AppLayout> <Navigation /> <MainContent> <FeatureComponent> <InteractiveElements /> <DataDisplay /> <ActionButtons /> </FeatureComponent> </MainContent> <Footer /> </AppLayout> ```
Design System Compliance
Color Palette (Apple AirPods Max reference — see Architecture & Design Guidelines):

css
/* Primary */
--primary-bg: #000000;             /* Hero / dark sections */
--primary-surface: #1D1D1F;        /* Near-black surface */
--primary-accent: #F5F5F7;         /* Off-white primary text */
--primary-blue: #2997FF;           /* Apple blue — CTAs, links */

/* Semantic */
--success: #30D158;                /* Apple green — sustained growth */
--warning: #FFD60A;                /* Apple yellow — short-lived / caution */
--error: #FF453A;                  /* Apple red — decline / alerts */

/* Text */
--text-primary: #F5F5F7;
--text-secondary: #A1A1A6;
--text-muted: #6E6E73;
Typography Scale (Apple-aligned):

css
/* Font Families */
--font-heading: 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif;
--font-body: 'SF Pro Text', -apple-system, BlinkMacSystemFont, sans-serif;
--font-mono: 'SF Mono', 'JetBrains Mono', monospace;

/* Scale */
--text-xs: 0.6875rem;  /* 11px - metadata */
--text-sm: 0.8125rem;  /* 13px - labels */
--text-base: 1rem;     /* 16px - body */
--text-lg: 1.125rem;   /* 18px - lead text */
--text-xl: 1.25rem;    /* 20px - subheadings */
--text-2xl: 1.5rem;    /* 24px - section titles */
Responsive Behavior
Breakpoints:

css
/* Tailwind Equivalents */
sm: 640px   /* -> mobile-first */
md: 768px   /* -> tablet */
lg: 1024px  /* -> desktop */
xl: 1280px  /* -> large desktop */
Layout Adaptations:

css
/* Mobile (< 768px) */
.container-mobile {
  @apply flex flex-col space-y-4 px-4;
}

/* Tablet (768px - 1023px) */
.container-tablet {
  @apply grid grid-cols-2 gap-4 px-6;
}

/* Desktop (1024px+) */
.container-desktop {
  @apply grid grid-cols-4 gap-6 px-8;
}
Interaction Patterns
Button States:

typescript
interface ButtonStates {
  default: 'bg-blue-600 text-white';
  hover: 'bg-blue-700 transform scale-105';
  active: 'bg-blue-800 transform scale-95';
  disabled: 'bg-gray-400 cursor-not-allowed opacity-50';
  loading: 'bg-blue-600 cursor-wait';
}
Form Validation:

typescript
interface ValidationPattern {
  success: 'border-green-500 bg-green-50';
  error: 'border-red-500 bg-red-50';
  warning: 'border-amber-500 bg-amber-50';
  normal: 'border-gray-300 bg-white';
}
Technical Architecture
Component Structure
text
src/app/[feature-path]/
├── page.tsx                          # Feature entry point
├── layout.tsx                        # Feature-specific layout
├── loading.tsx                       # Loading state
├── error.tsx                         # Error boundary
└── components/                       # Feature components
    ├── [MainComponent].tsx           # Primary component
    ├── [SecondaryComponent].tsx      # Supporting component
    ├── [FormComponent].tsx           # Form handling
    ├── [DisplayComponent].tsx        # Data display
    └── hooks/                        # Feature hooks
        ├── use[Feature]Data.ts       # Data fetching hook
        ├── use[Feature]State.ts      # State management hook
        └── use[Feature]Actions.ts    # Action handlers hook
State Management Architecture
Global Store Interface:

typescript
interface AppState {
  // Authentication
  user: User | null;
  session: Session | null;
  
  // Feature State
  feature: {
    isLoading: boolean;
    data: FeatureData[];
    selectedItem: FeatureData | null;
    filters: FilterParams;
    pagination: PaginationState;
  };
  
  // UI State
  ui: {
    modals: ModalState;
    notifications: Notification[];
    theme: 'light' | 'dark';
  };
}
Local State Interface:

typescript
interface FeatureState {
  // Data States
  items: Item[];
  selectedItem: Item | null;
  searchQuery: string;
  filters: Record<string, any>;
  
  // UI States
  isLoading: boolean;
  isSubmitting: boolean;
  error: string | null;
  
  // Form States
  formData: FormData;
  validationErrors: Record<string, string>;
  isDirty: boolean;
}

// State Actions
interface FeatureActions {
  // Data Actions
  loadItems: (params: LoadParams) => Promise<void>;
  selectItem: (item: Item | null) => void;
  updateFilters: (filters: Partial<FilterParams>) => void;
  
  // UI Actions
  setLoading: (loading: boolean) => void;
  setError: (error: string | null) => void;
  
  // Form Actions
  updateForm: (data: Partial<FormData>) => void;
  validateForm: () => boolean;
  submitForm: () => Promise<Result>;
}
API Integration Schema
Request/Response Types:

typescript
// API Endpoints
interface APIEndpoints {
  GET: {
    '/api/items': { response: Item[] };
    '/api/items/{id}': { response: Item };
  };
  POST: {
    '/api/items': { body: CreateItemDto; response: Item };
    '/api/items/{id}/action': { body: ActionDto; response: ActionResponse };
  };
  PUT: {
    '/api/items/{id}': { body: UpdateItemDto; response: Item };
  };
  DELETE: {
    '/api/items/{id}': { response: void };
  };
}

// Data Transfer Objects
interface CreateItemDto {
  name: string;
  description?: string;
  type: ItemType;
  metadata: Record<string, any>;
}

interface UpdateItemDto {
  name?: string;
  description?: string;
  status?: ItemStatus;
}
Implementation Requirements
Core Components
[MainComponent].tsx - Primary feature container

[DataTable].tsx - Data display with sorting/filtering

[FormComponent].tsx - Form handling with validation

[FilterBar].tsx - Advanced filtering interface

[ActionButtons].tsx - Primary action handlers

Custom Hooks
use[Feature]Data() - Data fetching and caching

use[Feature]State() - Local state management

use[Feature]Actions() - Business logic and actions

use[Feature]Validation() - Form validation rules

Utility Functions
formatters.ts - Data formatting utilities

validators.ts - Validation schemas and functions

api-handlers.ts - API call abstractions

error-handlers.ts - Error processing and display

Acceptance Criteria
Functional Requirements
Core Feature Functionality

[Criterion 1.1 - Primary user action]

[Criterion 1.2 - Data validation rules]

[Criterion 1.3 - Success/failure handling]

Data Management

[Criterion 2.1 - Data persistence]

[Criterion 2.2 - Cache invalidation]

[Criterion 2.3 - Real-time updates]

User Interface

[Criterion 3.1 - Responsive behavior]

[Criterion 3.2 - Loading states]

[Criterion 3.3 - Error displays]

Non-Functional Requirements
Performance

Initial load < 2 seconds

Interaction response < 200ms

Bundle size increase < 50KB

Accessibility

WCAG 2.1 AA compliance

Keyboard navigation support

Screen reader compatibility

Security

Input sanitization

XSS protection

CSRF protection

Modified Files
text
src/
├── app/
│   └── [feature-path]/
│       ├── page.tsx ⬜
│       ├── layout.tsx ⬜
│       ├── loading.tsx ⬜
│       ├── error.tsx ⬜
│       └── components/
│           ├── [MainComponent].tsx ⬜
│           ├── [DataTable].tsx ⬜
│           ├── [FormComponent].tsx ⬜
│           └── hooks/
│               ├── use[Feature]Data.ts ⬜
│               ├── use[Feature]State.ts ⬜
│               └── use[Feature]Actions.ts ⬜
├── lib/
│   ├── api/
│   │   └── [feature]-api.ts ⬜
│   └── utils/
│       └── [feature]-utils.ts ⬜
├── types/
│   └── [feature]-types.ts ⬜
└── store/
    └── [feature]-store.ts ⬜
Implementation Status
OVERALL STATUS: ⬜ NOT STARTED

Phase 1: Foundation & Setup
Project structure and routing

Base components and styling

Type definitions and interfaces

API service layer setup

Phase 2: Core Implementation
Main feature component

Data fetching and state management

Form handling and validation

User interaction handlers

Phase 3: Enhanced Features
Advanced filtering and search

Real-time updates

Error handling and recovery

Performance optimizations

Phase 4: Polish & Testing
Accessibility improvements

Responsive design refinements

Unit and integration tests

End-to-end testing

Dependencies
Internal Dependencies
Phase output Parquet files (data/outputs/phase1/, phase2/, phase3/)

Domain type definitions (types/index.ts)

Analysis constants (constants/analysis.ts — EARLY_WINDOW_YEARS, MIN_CLUSTER_SIZE)

Design system components (app/components/ui/)

External Dependencies
PatentView/USPTO dataset

Python data pipeline (notebooks/)

pandas, pyarrow, scikit-learn (pipeline dependencies)

Recharts or equivalent (minimal chart visualisation)

Risk Assessment
Technical Risks
API Integration Complexity

Impact: High

Mitigation: Mock APIs during development

Contingency: Fallback mechanisms

Performance Bottlenecks

Impact: Medium

Mitigation: Code splitting and lazy loading

Contingency: Progressive enhancement

Browser Compatibility

Impact: Low

Mitigation: Polyfill strategy

Contingency: Graceful degradation

Business Risks
Timeline Constraints

Impact: Medium

Mitigation: Phased delivery approach

Contingency: MVP scope definition

Testing Strategy
Unit Tests (Jest)
typescript
describe('[Feature] Component', () => {
  it('should render correctly with default props', () => {
    // Test implementation
  });
  
  it('should handle user interactions', async () => {
    // Test implementation
  });
  
  it('should display error states appropriately', () => {
    // Test implementation
  });
});
Integration Tests (React Testing Library)
typescript
describe('[Feature] Integration', () => {
  it('should complete user workflow successfully', async () => {
    // Test complete user journey
  });
  
  it('should handle API failures gracefully', async () => {
    // Test error scenarios
  });
});
E2E Tests (Playwright)
typescript
test.describe('[Feature] E2E Flows', () => {
  test('complete feature workflow', async ({ page }) => {
    // Test complete feature flow
  });
});
Performance Considerations
Bundle Optimization
Code splitting with dynamic imports

Tree shaking for unused code

Asset optimization and compression

Runtime Performance
Memoization of expensive computations

Virtualization for large lists

Debounced user inputs

Caching Strategy
API response caching

Client-side state persistence

CDN asset caching

Deployment Plan
Development Phase
Run Python pipeline notebooks locally or on Colab

Generate Parquet outputs for each phase

Verify phase boundary integrity (no leakage)

Prototype Phase
Next.js dev server consuming summarised phase outputs

Validate visualisations against expected cluster/feature data

Confirm Apple design tokens applied consistently

Presentation Phase
Static or Vercel-hosted prototype for demonstration

All phase outputs pre-computed and bundled

No live computation during presentation

Monitoring & Validation
Phase Output Checks
Parquet schema validation per phase

Leakage checks: early window enforced in all feature functions

Determinism: seeded outputs stable across runs

UI Checks
Loading indicators reflect real processing only

Cursor/pointer state indicates active computation only

No decorative animations or misleading status signals

Documentation Requirements
Technical Documentation
API integration guides

Component usage examples

Troubleshooting procedures

User Documentation
Feature usage instructions

Frequently asked questions

Support contact information

Post-Launch Review
Success Criteria
Performance targets met

User adoption goals achieved

Error rates within acceptable limits

Business metrics improved

Retrospective Items
Lessons learned during implementation

Process improvements for future features

Technical debt identified and planned