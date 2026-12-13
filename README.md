# Patent Technology Evolution — Research Capstone

> Distinguishing long-term technology growth from short-lived trends using early-stage patent signals.

**Research Question:** Can early-stage signals from technology data be used to estimate which technologies are more likely to experience long-term growth?

![Status](https://img.shields.io/badge/status-complete-brightgreen)
![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue)
![Next.js](https://img.shields.io/badge/Next.js-14-black)
![Python](https://img.shields.io/badge/Python-3.10+-green)
![DuckDB](https://img.shields.io/badge/DuckDB-Node-orange)

---

## Overview

This project studies how technologies emerge and evolve over time. It analyses structured patent data from the USPTO to distinguish technologies with **sustained long-term growth** from those that are **short-lived or transient**. The system is designed for analysis and interpretation — not prediction or production deployment.

The objective is not to predict absolute success, but to produce **relative likelihood scores** based on early observable patterns.

---

## Central Hypotheses

**H1 — Citation Influence Hypothesis**
Technology clusters that accumulate higher forward citations per patent are more likely to exhibit sustained long-term growth.

**H2 — Early Signal Hypothesis**
Early-stage citation intensity, measured within a fixed post-publication window, is positively associated with the likelihood of sustained growth in a technology cluster.

Citations are treated as a proxy for technological influence, not economic success.

---

## Dataset

| Property | Value |
|----------|-------|
| **Source** | [PatentView (USPTO)](https://patentsview.org) |
| **Records** | 9,361,444 granted USPTO patents (`8,451,584` utility / `90.28%`, `852,407` design e.g. `D1004782` / `9.11%`, `32,949` plant / `0.35%`, `21,736` reissue / `0.23%`, `2,768` other / `0.03%`) |
| **Coverage** | 1976–2025 |
| **Fields used** | title, abstract, publication year, forward citations, CPC classifications |

All processed datasets and intermediate outputs are stored in **Parquet format** for reproducibility and efficient querying.

---

## System Architecture

The system runs as three sequential analytical phases. No backward information flow is permitted between phases.

| Phase | Objective | Key Canonical Outputs (`Taxonomy C / tfidf`) |
|-------|-----------|-------------|
| **Phase 1** | Technology identification and growth tracking via NLP clustering | `data/projectDuckDB.duckdb`, `data/outputs/phase1/phase1_summary.json`, `data/outputs/phase1/tfidf/*` |
| **Phase 2** | Drivers of sustained growth via early-stage features and interpretable modelling | `data/outputs/phase2/active_run.json`, `data/outputs/phase2/runs/v2-tfidf-pathA-20261213/*` |
| **Phase 3** | Assessment of emerging technologies via relative likelihood scoring & semantic search | `data/outputs/phase3/active_run.json`, `data/outputs/phase3/runs/v2-tfidf-pathA-20261213/*` |

### Phase 1 — Technology Identification

- Cleans and normalises patent titles and abstracts
- Converts text to numerical vectors (TF-IDF + dimensionality reduction)
- Groups patents into technology clusters using MiniBatchKMeans
- Constructs annual patent-count growth series per cluster

### Phase 2 — Drivers of Sustained Growth

Extracts early-stage features using only the first `EARLY_WINDOW_YEARS` years per cluster:

- Early patent growth rate
- Growth volatility
- Initial cluster size
- Early citation intensity (forward citations per patent)
- Citation-weighted impact per year

Trains an interpretable model (logistic regression / decision tree) to identify which early signals associate with sustained growth. Interpretability is prioritised over performance optimisation.

### Phase 3 — Assessment of Emerging Technologies

Applies the Phase 2 learned relationships to recent and emerging technology clusters using **early-stage data only**. Produces relative growth likelihood scores and comparative rankings.

---

## Tech Stack

### Python — Analysis & Modelling (Colab / Jupyter)

| Library | Purpose |
|---------|---------|
| `pandas` | Data manipulation |
| `numpy` | Numerical computation |
| `scikit-learn` | TF-IDF, MiniBatchKMeans, TruncatedSVD, PCA, logistic regression |
| `scipy` | Scientific and statistical routines |
| `statsmodels` | Statistical modelling and hypothesis tests |
| `sentence_transformers` | Semantic embeddings |
| `hdbscan` | Density-based clustering |
| `matplotlib` / `seaborn` | Visualisation |
| `joblib` | Model persistence |

### Application Layer (Next.js 14 / TypeScript)

| Library | Purpose |
|---------|---------|
| `Next.js 14` | App Router, server-side rendering, API routes |
| `React 18` | Component-based UI |
| `TypeScript 5.3` | Strict type safety |
| `DuckDB (Node)` | Live Parquet queries in API routes |
| `Recharts` | Data visualisation |
| `Framer Motion` | Subtle UI animations |
| `Zod` | Runtime schema validation |
| `Tailwind CSS` | Utility-first styling |

---

## Quick Start & Recovery

### Prerequisites

- **Node.js 20+** and **npm 10+** (`package-lock.json` tracked in Git)
- **Python 3.13.5** verified (3.10+ compatible) with `pip` (`requirements.txt` tracked in Git)
- **Git**

### 1. Source Code & Dependency Installation

```bash
git clone <repository-url>
cd IOD-Capstone
npm ci
pip install -r requirements.txt
```

### 2. Analytical Artifacts & Database Recovery

Large analytical datasets, DuckDB databases, and local model weights are **excluded from Git tracking** via `.gitignore` and **cannot be recovered from `git clone` alone**. Restore them from project storage before starting the server:

- **Primary DuckDB (`1.06 GB`):** `data/projectDuckDB.duckdb` (`phase1_cluster_assignments`, `phase1_growth_series`, `phase1_top_terms`, `phase1_patent_cpc`, `phase1_patent_lookup`, `cpc_lookup`, `phase1_metadata`)
- **Phase 1 Canonical Summary & Manifest:** `data/outputs/phase1/phase1_summary.json` and `data/outputs/phase1/tfidf/phase1_tfidf_manifest.json` (`v2-tfidf-2026-03-30T07:51:58.693275`)
- **Phase 2 Active Run (`v2-tfidf-pathA-20261213`):** `data/outputs/phase2/active_run.json` pointing to `data/outputs/phase2/runs/v2-tfidf-pathA-20261213/` (plus `data/outputs/phase2/patent_citation_counts.parquet` for reconstruction)
- **Phase 3 Active Run (`v2-tfidf-pathA-20261213`):** `data/outputs/phase3/active_run.json` pointing to `data/outputs/phase3/runs/v2-tfidf-pathA-20261213/`
- **Offline Embedding Model Cache (`~23.7 MB`):** `.cache/transformers/Xenova/all-MiniLM-L6-v2/` (`config.json`, `tokenizer.json`, `tokenizer_config.json`, `onnx/model_quantized.onnx`)

> If `data/projectDuckDB.duckdb` and `data/outputs/phase2/patent_citation_counts.parquet` are present, Phase 2 and Phase 3 Path A artifacts can be reconstructed locally without retraining or external APIs:
> ```powershell
> python tools/reconstruct_phase2_pathA.py
> python tools/reconstruct_phase3_pathA.py
> $env:TRANSFORMERS_OFFLINE = "1"
> node tools/build_phase3_embeddings.mjs
> ```

### 3. Required Environment Variables

- `NODE_OPTIONS="--use-system-ca"` — Required on Windows/corporate TLS environments so `@xenova/transformers` uses system root CAs when downloading the embedding model (never disable TLS verification).
- `TRANSFORMERS_OFFLINE="1"` — Automatically enabled by `scripts/dev-server.ps1` when `.cache/transformers/Xenova/all-MiniLM-L6-v2/` is complete; enables zero-network offline semantic search.

### 4. Windows Development Server Management

Manage the local Next.js server exclusively through `scripts/dev-server.ps1`:

```powershell
powershell -ExecutionPolicy Bypass -File scripts/dev-server.ps1 -Action status
powershell -ExecutionPolicy Bypass -File scripts/dev-server.ps1 -Action start
powershell -ExecutionPolicy Bypass -File scripts/dev-server.ps1 -Action logs
powershell -ExecutionPolicy Bypass -File scripts/dev-server.ps1 -Action stop
```

Visit `http://localhost:3000` (and `http://localhost:3000/dashboard`).

### 5. Production Build, Startup & Caching Strategy

Manifest-backed pages and summary routes (`/`, `/dashboard`, `/api/health`, `/api/metrics`, `/api/phase2/summary`, `/api/phase3/summary`) export `dynamic = 'force-dynamic'` so production mode reads `active_run.json` at request time without serving stale build-time snapshots.

```powershell
npm run type-check
npm test
npm run build
$env:NODE_OPTIONS = "--use-system-ca"
$env:TRANSFORMERS_OFFLINE = "1"
npx next start -p 3000
```

### Troubleshooting

- **HTTP 503 `PHASE2_RUN_UNAVAILABLE` / `PHASE3_RUN_UNAVAILABLE` or `409 TAXONOMY_MISMATCH`:** Verify `data/outputs/phase{2,3}/active_run.json`, `data/outputs/phase1/tfidf/phase1_tfidf_manifest.json`, and run manifests match (`v2-tfidf-2026-03-30T07:51:58.693275` / `v2-tfidf-pathA-20261213`). The application fails closed rather than silently falling back to legacy Taxonomy A files.
- **Semantic search SSL/network error:** Ensure `NODE_OPTIONS="--use-system-ca"` is set or `.cache/transformers/Xenova/all-MiniLM-L6-v2/` is populated with `TRANSFORMERS_OFFLINE="1"`.
- **Server logs:** Inspect `.tmp/dev-server.log` and `.tmp/dev-server.err.log`.

---

## Available Scripts

```bash
# Development
npm run dev              # Start dev server at http://localhost:3000
npm run build            # Production build
npm run start            # Start production server
npm run lint             # ESLint
npm run type-check       # TypeScript type checking (no emit)

# Testing
npm run test             # Run all tests
npm run test:watch       # Watch mode
npm run test:coverage    # Coverage report
```

---

## Project Structure

```
├── app/                          # Next.js App Router
│   ├── api/
│   │   ├── phase1/summary/      # GET /api/phase1/summary (JSON-first + DuckDB live)
│   │   ├── phase2/summary/      # GET /api/phase2/summary
│   │   ├── phase3/summary/      # GET /api/phase3/summary
│   │   ├── health/              # GET /api/health
│   │   └── metrics/             # GET /api/metrics
│   ├── components/
│   │   ├── phases/              # Phase-specific display components
│   │   ├── ui/                  # Base UI elements
│   │   └── layout/              # NavBar
│   ├── cv/                      # CV profile page (/cv)
│   ├── dashboard/               # Metrics dashboard
│   └── page.tsx                 # Landing page
├── constants/
│   └── analysis.ts              # EARLY_WINDOW_YEARS, PHASES, etc.
├── data/
│   ├── raw/                     # Raw PatentView / USPTO source files
│   └── outputs/
│       ├── phase1/              # cluster_assignments.parquet, growth_series.parquet, phase1_summary.json
│       ├── phase2/              # phase2_features_complete.parquet, phase2_model_coefficients.csv, phase2_summary.json
│       └── phase3/              # likelihood_scores.parquet, scoring_summary.json
├── lib/                         # Server-side utilities and service modules
├── notebooks/
│   ├── phase1/                  # Phase 1 clustering notebooks
│   ├── phase2/                  # Phase 2 feature engineering + modelling notebooks
│   └── phase3/                  # Phase 3 scoring notebooks
├── tools/
│   ├── export_phase1_summary.py # Parquet -> phase1_summary.json
│   ├── export_phase2_summary.py # Parquet + CSV -> phase2_summary.json
│   └── export_phase3_summary.py # Parquet -> scoring_summary.json
├── types/                       # TypeScript domain types
├── __tests__/
│   ├── unit/                    # Unit tests (schemas, feature logic)
│   └── integration/             # Integration tests (API endpoints)
└── docs/                        # Technical documentation
```

---

## API Endpoints

| Method | Route | Description |
|--------|-------|-------------|
| `GET` | `/api/phase1/summary` | Phase 1 clusters and growth series (JSON) |
| `GET` | `/api/phase1/summary?live=1` | Phase 1 live Parquet query via DuckDB |
| `GET` | `/api/phase2/summary` | Phase 2 feature drivers and model summary |
| `GET` | `/api/phase3/summary` | Phase 3 likelihood scores and rankings |
| `GET` | `/api/health` | Health check |
| `GET` | `/api/metrics` | System metrics |

All routes follow a **JSON-first / DuckDB live-query** pattern:
- **Default:** reads a precomputed JSON summary — fast, no runtime dependencies
- **`?live=1`:** queries Parquet files directly via the DuckDB Node module
- **Auto-fallback:** if the JSON summary is absent, the route switches to live mode automatically

---

## Testing

```bash
npm run test             # All tests
npm run test:coverage    # With coverage report
```

Tests are organised under `__tests__/`:

```
__tests__/
├── unit/
│   ├── schemas.test.ts           # Zod schema validation
│   └── ingest-service.test.ts    # Business logic
└── integration/
    └── ingest-api.test.ts        # API endpoint integration
```

**Testing priorities:**

1. Feature correctness — growth rate, volatility, initial size, citation intensity
2. Leakage prevention — early-stage window enforced in all feature functions
3. Determinism — seeded outputs stable across runs
4. Data validation — schema checks on patent records and phase outputs

---

## Environment Variables

Create a `.env.local` file at the project root. Never commit secrets to version control.

```bash
# Database
DATABASE_URL=                    # PostgreSQL connection string (if using Prisma)

# Supabase (optional)
NEXT_PUBLIC_SUPABASE_URL=        # Supabase project URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=   # Supabase anonymous key (client-safe)
SUPABASE_SERVICE_ROLE_KEY=       # Supabase service role key (server-only)

# Application
NODE_ENV=                        # development | production | test
LOG_LEVEL=                       # debug | info | warn | error
```

---

## Reproducibility

- Fixed random seeds are set in all clustering and modelling notebooks
- `EARLY_WINDOW_YEARS` is defined in `constants/analysis.ts` and applied consistently across feature engineering, UI display, and Phase 3 scoring
- Phase boundaries are strictly enforced: each phase reads only the previous phase's Parquet outputs
- Growth labels are derived post hoc from the empirical distribution and are never used as Phase 1 inputs

---

## Deployment

### Vercel (Recommended)

```bash
npm install -g vercel
vercel deploy --prod
```

Set all environment variables in the Vercel project dashboard before deploying. For a full production guide including database setup and CI/CD, see [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md).

---

## Accessibility

A headless audit script at `tools/a11y/audit_dashboard.js` runs axe-core against `http://localhost:3000/dashboard` and writes results to `tmp_a11y_report.json`. Re-run after local changes to check for regressions.

A GitHub Actions workflow at `.github/workflows/accessibility-audit.yml` runs this audit on every pull request and push to `main`, uploading the report as a build artifact and failing the job if violations are detected.

---

## Documentation

| Document | Description |
|----------|-------------|
| [docs/API.md](docs/API.md) | Full API reference |
| [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) | Production deployment guide |
| [docs/technical-description.md](docs/technical-description.md) | Detailed technical methodology |
| [docs/IMPLEMENTATION_SUMMARY.md](docs/IMPLEMENTATION_SUMMARY.md) | Implementation summary |

---

## References

- [PatentView / USPTO](https://patentsview.org)
- [Next.js Documentation](https://nextjs.org/docs)
- [DuckDB Documentation](https://duckdb.org/docs)
- [scikit-learn Documentation](https://scikit-learn.org)

---

**Institute of Data — Capstone Project, 2026**
