# Business Requirements Document (BRD) — V1.0 As-Is Baseline

| Field | Value |
|---|---|
| **Document ID** | `DOC-BRD-001` |
| **Version** | `V1.0` (As-Is Baseline) |
| **Date** | 2026-12-13 |
| **Status** | Baseline Captured |
| **Primary Evidence** | `README.md`, `docs/technical-description.md`, `docs/stories/01..08`, `constants/analysis.ts`, `notebooks/phase{1,2,3}/*.ipynb`, `data/outputs/phase3/phase3_methods_card.md` |

---

## 1. Project Background

The **IOD Capstone — Patent Technology Evolution** project investigates how technology domains emerge and evolve over multi-decade horizons using structured United States Patent and Trademark Office (USPTO) patent records sourced from **PatentsView** (`https://patentsview.org`). Patents provide formal, time-stamped records of technical innovation across industries (`docs/stories/02-introduce-patent-dataset.md`).

This project is strictly independent of any Google Patents / BigQuery hackathon effort and operates exclusively on local USPTO PatentsView downloads, offline/Colab Python notebooks, local DuckDB/Parquet analytical artifacts, and a Next.js 14 research web application.

---

## 2. Problem Statement

Technology trends often exhibit bursts of patenting activity that fade quickly, whereas other domains sustain multi-decade technological growth. Distinguishing **sustained long-term technology growth** from **short-lived or transient trends** using only **early-stage observable signals** is difficult because:

1. Raw patent corpora (9.36 million patents, 1976–2025) are unstructured text and high-dimensional classification records requiring systematic grouping into coherent technology clusters.
2. Analysing early signals without leaking future growth outcomes or post-window citation trajectories requires strict temporal and phase-boundary isolation.
3. Stakeholders and researchers require **interpretable** driver evidence and **relative likelihood rankings** rather than opaque black-box forecasts.

---

## 3. Research Objectives & Central Research Question

### Central Research Question
> *"Can early-stage signals from technology data be used to estimate which technologies are more likely to experience sustained long-term growth?"*  
> *(Sources: `docs/technical-description.md` §1, `docs/stories/01-introduce-project-and-objectives.md`, `constants/analysis.ts:52`; note `README.md:5` omits the word "sustained".)*

### Primary Objectives
- **OBJ-1 (Technology Identification):** Automatically group 9.36M USPTO patents into interpretable technology clusters and construct annual patent-count growth trajectories without using citation or outcome data.
- **OBJ-2 (Growth Driver Analysis):** Engineer strictly early-stage structural and citation-quality signals and test, via interpretable statistical and regularised models, which signals are associated with sustained growth, long-term impact, and future quality.
- **OBJ-3 (Emerging Technology Assessment):** Apply fixed historical models (without retraining) to contemporary/emerging cluster slices to produce transparent, comparative relative likelihood scores (`Growth Potential Score`) and semantic discovery.
- **OBJ-4 (Research Presentation):** Deliver an accessible, interactive web interface presenting the research framing, methodology, datasets, analytical findings, drilldowns, and source notebooks.

---

## 4. Research Hypotheses (Documented Evolution)

The repository documents **two distinct hypothesis formulations** across its lifecycle (recorded verbatim without reconciliation in V1.0):

| Formulation | ID | Statement / Mapping | Evidence |
|---|---|---|---|
| **Original Framing (Stories 01 / README / `constants/analysis.ts`)** | **H1 (Citation Influence)** | Technology clusters that accumulate higher forward citations per patent are more likely to exhibit sustained long-term growth. | `README.md:25–26`, `constants/analysis.ts:55–61`, `docs/stories/01` |
| **Original Framing** | **H2 (Early Signal)** | Early-stage citation intensity, measured within a fixed post-publication window, is positively associated with the likelihood of sustained growth in a technology cluster. | `README.md:28–29`, `constants/analysis.ts:62–68`, `docs/stories/01` |
| **Implemented Phase 2 Focal Inference (`Phase 2.ipynb` Cell 12, `phase2_focal_inference.csv`, `lib/phase2-findings-service.ts`)** | **H1 (Momentum)** | `early_growth_slope` → `sustained_growth` (Logit, two-sided) | `notebooks/phase2/Phase 2.ipynb` Cell 12, `data/outputs/phase2/phase2_focal_inference.csv` |
| **Implemented Phase 2 Focal Inference** | **H2 (Scale)** | `early_scale` → `Y_total_impact` (OLS, two-sided) | `notebooks/phase2/Phase 2.ipynb` Cell 12, `data/outputs/phase2/phase2_focal_inference.csv` |
| **Implemented Phase 2 Focal Inference** | **H3 (Quality)** | `early_quality_z` → `Y_avg_quality` (OLS, two-sided) | `notebooks/phase2/Phase 2.ipynb` Cell 12, `data/outputs/phase2/phase2_focal_inference.csv` |

*(Note: A third internal mapping exists in `lib/phase2-service.ts:641–646`, where `h1Supported` checks `early_scale` and `h2Supported` checks `early_growth_slope` from legacy `phase2_hypothesis_tests.csv`. Logged as defect `CR-006`.)*

---

## 5. Project Scope and Explicit Exclusions

### In Scope
1. Analysis of historical USPTO PatentsView records (1976–2025; 9,361,444 patents).
2. Three strictly sequential, unidirectional analytical phases (Phase 1 → Phase 2 → Phase 3) executed in Python/Colab notebooks and persisted in Parquet/CSV/JSON/Joblib/DuckDB artifacts.
3. Local Next.js 14 / TypeScript research web application serving interactive charts, drilldowns, findings modals, semantic search, and notebook previews.

### Explicit Exclusions
- **EX-01:** Not a production forecasting system or commercial investment/prediction engine (`README.md` §Overview; `docs/stories/01`, `08`).
- **EX-02:** Citations are **not** claimed to measure economic or commercial success; they are strictly a proxy for technological influence (`README.md:31`, `docs/technical-description.md` §2).
- **EX-03:** No backward information flow between phases (Phase 2 labels/citations must not feed back into Phase 1; Phase 3 must not retrain Phase 2 models) (`docs/stories/04–08`).
- **EX-04:** No heavy ML training or raw corpus ingestion inside Next.js API routes (`docs/technical-description.md` §1, §6; `POST /api/ingest/patents` returns `501`).
- **EX-05:** No migration to Google Patents or BigQuery; no paid cloud APIs or external hosted databases required for local research operation.

---

## 6. Numbered Requirements Catalog

### 6.1 Business Requirements (`BR`)

| ID | Title | Description | Provenance |
|---|---|---|---|
| `BR-01` | Research Framing Presentation | Present the research question, problem statement, hypotheses, *"Interpretable. Not predictive."* objective, dataset provenance, architecture pipeline, and timeline before analytical results. | `docs/stories/01`, `IntroSection.tsx` |
| `BR-02` | Interpretability Priority | Prioritise explainable, coefficient-level models and clear uncertainty/caveat framing over opaque predictive optimisation. | `README.md` §Phase 2, `docs/stories/01`, `07` |
| `BR-03` | Relative Likelihood Framing | Present emerging-technology scores strictly as relative likelihood / simulation-based estimates within the cohort, never as absolute predictions or commercial guarantees. | `docs/stories/08`, `phase3_methods_card.md` |
| `BR-04` | Strict Phase Isolation | Enforce unidirectional phase flow (Phase 1 → Phase 2 → Phase 3) with zero backward data leakage. | `README.md`, `docs/stories/03–08` |
| `BR-05` | Local Reproducibility & Cost Control | Operate locally on DuckDB/Parquet/JSON artifacts and cached open-source models without paid cloud services. | `QUICKSTART.md`, Local Development Rules |

### 6.2 Functional Requirements (`FR`)

| ID | Title | Description | Provenance |
|---|---|---|---|
| `FR-01` | Phase 1 Summary & Trend Visualisation | Display total clusters, total patents, year coverage, cluster size distribution, top clusters, and multi-year patent growth series with range filtering. | `docs/stories/03–04`, `Phase1Section.tsx`, `Phase1AnalysisPage.client.tsx` |
| `FR-02` | Phase 1 Cluster & Range Drilldown | Provide per-cluster KPIs (range count, share %, YoY, peak year, all-time count), top descriptive terms, top CPC subclasses with human titles, and sample patent records for any selected cluster and year/range. | `docs/implementation-plans/09`, `drilldown/route.ts`, `range-drilldown/route.ts` |
| `FR-03` | Phase 2 Feature & Signal Exploration | Display early-stage feature definitions/formulas and an interactive scatter/OLS signal explorer linking early signals to later outcomes. | `docs/stories/06`, `docs/implementation-plans/10`, `Phase2Section.tsx` |
| `FR-04` | Phase 2 Formal Inference & Anchor Stability | Present formal L1 hypothesis test results (coefficients, SE, test statistics, p-values, 95%/99% CIs), L2 standardised effect sizes, model validity metrics, and rolling calendar-anchor stability (1976–2015). | `docs/stories/07`, `FindingsBlock.tsx`, `Phase2DriversSummary/*` |
| `FR-05` | Phase 3 Ranked Leaderboard & Validation Modal | Display ranked clusters by Growth Potential Score (GPS), component percentile ranks/bands (Survival, Impact, Quality), model coefficients, ROC diagnostics, and scoring caveats. | `docs/stories/08`, `Phase3Section.tsx`, `LeaderboardTable.tsx`, `Phase3ScoringSummary/*` |
| `FR-06` | Phase 3 Cluster Profile Drawer | Allow inspecting an individual scored cluster's scores, early features, top terms, and representative patent titles. | `ClusterProfileDrawer.tsx`, `app/api/phase3/cluster/[id]/route.ts` |
| `FR-07` | Phase 3 Semantic Similarity Search | Embed natural-language user queries locally (`Xenova/all-MiniLM-L6-v2`, 384-d) and retrieve nearest technology clusters via cosine distance in DuckDB VSS. | `PseudoSemanticSection.tsx`, `app/api/phase3/search/route.ts`, `lib/embedder.ts` |
| `FR-08` | Analytical Dashboard (`/dashboard`) | Provide a consolidated multi-phase analytical dashboard with interactive cluster multi-select, year filtering, and Phase 1–3 visual summaries. | `app/dashboard/page.tsx`, `ShadcnDashboardBlock.tsx` |
| `FR-09` | Notebook Viewer & Raw Download | List and render repository Jupyter notebooks (`.ipynb`) with markdown, code, and outputs, plus raw download. | `app/notebooks/*`, `app/api/notebooks/[name]/route.ts`, `lib/notebook-service.ts` |
| `FR-10` | Health, Metrics & Dataset Metadata APIs | Expose `/api/health`, `/api/metrics`, and `/api/data/metadata` reporting pipeline artifact readiness and dataset provenance. | `app/api/health`, `metrics`, `data/metadata` |
| `FR-11` | Standalone `/dataset` & `/hypotheses` Routes *(Intended, Not Implemented)* | Original Stories 01–02 specified standalone `/dataset` and `/hypotheses` routes; currently integrated inline on `/` only. | `docs/stories/01`, `02` |

### 6.3 Non-Functional Requirements (`NFR`)

| ID | Title | Description | Provenance |
|---|---|---|---|
| `NFR-01` | Read-Only Analytical Runtime | Open persistent DuckDB files strictly in `READ_ONLY` mode; avoid mutating analytical artifacts during web serving. | `lib/project-duckdb.ts`, `lib/phase2-findings-service.ts` |
| `NFR-02` | Windows Concurrency & File-Lock Safety | Prevent Windows DuckDB file-lock contention across concurrent Next.js API requests via cached read-only DB handle and clean connection disposal. | `lib/project-duckdb.ts` |
| `NFR-03` | Offline & System-CA Compatibility | Support local model caching (`.cache/transformers`) with `TRANSFORMERS_OFFLINE=1` and `NODE_OPTIONS="--use-system-ca"` behind local root CAs without disabling TLS verification. | `lib/embedder.ts`, `scripts/dev-server.ps1` |
| `NFR-04` | Accessibility (WCAG / axe-core) | Support keyboard navigation (`SectionNav`, `ShadcnDashboardBlock`) and pass automated `axe-core` audit workflow. | `.github/workflows/accessibility-audit.yml`, `tools/a11y/audit_dashboard.js` |
| `NFR-05` | Repository Hygiene | Exclude large datasets (`data/outputs/`, `*.duckdb`, `data/raw/*.tsv`), model weights (`.cache/`), credentials, and runtime logs from Git tracking. | `.gitignore` |
| `NFR-06` | Structured Error Contracts | Return consistent `ApiResponse<T>` envelopes (`{ success, data?, error?: { code, message } }`) with appropriate HTTP status codes. | `types/index.ts`, `lib/errors.ts` |

### 6.4 Data Requirements (`DR`)

| ID | Title | Description | Provenance |
|---|---|---|---|
| `DR-01` | USPTO PatentsView Corpus | Full USPTO dataset covering 1976–2025 (`9,361,444` patents) with metadata, abstracts, US citations, CPC classifications, and CPC titles. | `README.md`, `IntroSection.tsx`, `phase1_summary.json` |
| `DR-02` | Columnar Parquet & DuckDB Storage | Persist intermediate and final analytical tables in Parquet and DuckDB formats for reproducible, SQL-queryable access. | `README.md`, `docs/stories/02`, `data/projectDuckDB.duckdb` |
| `DR-03` | Cross-Phase Cluster Identity Consistency | Cluster IDs, labels, top terms, and counts must reference a consistent Phase 1 clustering taxonomy across summary, drilldown, Phase 2, and Phase 3 outputs. *(Currently violated — see `CR-001`, `CR-002`.)* | `docs/stories/03–08` |
| `DR-04` | Zero-Filled Annual Growth Series | Annual patent count series per cluster should cover the full active year range with missing years explicitly zero-filled where required. | `docs/stories/04`, `notebooks/phase3/Phase 3.ipynb` Cell 13 |

### 6.5 Analytical Requirements (`AR`)

| ID | Title | Description | Provenance |
|---|---|---|---|
| `AR-01` | Unsupervised Text+CPC Clustering (TF-IDF Default) | Vectorise patent text (+ inventional CPC subclasses) using **TF-IDF** as the default subject-clustering method (for scalability, interpretability, domain discrimination, and low compute) and cluster into technology groups using deterministic random seed (`42`) without citation leakage. Phase 1 identifies technology subjects, not emergence events. (MPNet/MiniLM are experimental alternatives.) | `docs/stories/03`, `Phase 1 TD-IDF.ipynb`, `DEC-020` |
| `AR-02` | Early-Window Feature Isolation | Compute early structural and citation-quality features strictly within the early observation window (`Years 0–2` in implemented notebooks; `EARLY_WINDOW_YEARS = 5` in legacy stories/constants) with zero future data. | `docs/stories/06`, `Phase 2.ipynb` Cells 3–8 |
| `AR-03` | Empirical Sustained-Growth Labelling | Define `sustained_growth` empirically (`late_mean > early_mean` comparing Years 3–10 vs Years 0–2) rather than arbitrary count cutoffs. | `docs/stories/05`, `Phase 2.ipynb` Cell 9 |
| `AR-04` | Two-Layer Inferential & Robustness Modelling | Pair formal `statsmodels` inference (Logit / OLS with SEs, p-values, CIs) with regularised `scikit-learn` L2 Logistic / Ridge models, VIF/correlation diagnostics, bootstrap checks, and rolling calendar-anchor sensitivity (1976–2015). | `Phase 2.ipynb` Cells 11–28 |
| `AR-05` | Non-Retrained Emerging Scoring & Semantic Embeddings | Apply fixed 1976-anchor Phase 2 models to the 2021–2023 simulation slice to compute percentile-averaged `growth_potential_score` and encode cluster text with `all-MiniLM-L6-v2` (384-d, L2-normalised). | `Phase 3.ipynb` Cells 8–20, `phase3_methods_card.md` |

---

## 7. Success Criteria (As-Is Baseline Benchmarks)

1. All 9,361,444 USPTO patents (1976–2025) are assigned to 200 clusters with annual growth series and descriptive metadata (`phase1_summary.json`, `data/projectDuckDB.duckdb`).
2. Phase 2 models quantify focal hypotheses (`H1`, `H2`, `H3`) with p-values, confidence intervals, multicollinearity diagnostics (`VIF < 3`), and 40-year rolling anchor stability (`1976–2015`).
3. Phase 3 scores all 200 clusters on the 2021–2023 simulation slice, produces ranked bands, and supports sub-second offline semantic search.
4. Web application serves Intro, Phase 1–3 sections, `/dashboard`, and `/notebooks` locally via `scripts/dev-server.ps1` with `/api/health` returning `200`.

---

## 8. Assumptions, Constraints & Known Limitations

### Documented Assumptions
- Patent title/abstract text similarity and inventional CPC codes proxy technological relatedness (`docs/stories/03`).
- Forward citation counts proxy technological influence, not commercial value (`README.md:31`).
- An 8-year follow-up window (Relative Years 3–10) approximates 15-year outcomes (`docs/implementation-plans/10-phase2-web-gap-closure.md`: cited `r = 0.998`, rolling `r ≥ 0.988`).

### Constraints
- Local Windows execution behind corporate/local root CA (`NODE_OPTIONS="--use-system-ca"` required for outbound Node TLS).
- No paid APIs, external databases, or cloud compute activated without explicit user approval.

### Known Limitations (Evidenced in V1.0)
1. **Cluster Birth-Year Concentration:** Cluster birth years cluster near 1976, making rolling recent-cohort out-of-sample backtesting infeasible in Phase 3 (`phase3_methods_card.md`).
2. **In-Sample Phase 3 Survival AUC:** Reported Phase 3 AUC-ROC (`0.8275`) is in-sample on the 1976 anchor (`n = 198`) and is not out-of-sample validation (`phase3_methods_card.md`, `phase3_training_summary.json`).
3. **Simulation-Based Phase 3 Estimates:** The 2021–2023 scoring slice produces simulation-based estimates, not realized future outcomes (`phase3_methods_card.md`).
4. **Lifetime vs Windowed Forward Citations:** `Phase 2.ipynb` Cell 8 aggregates lifetime forward citations from `g_us_patent_citation.tsv` normalized within publication year (`citation_z`), rather than strictly truncating citations to a fixed post-publication window (e.g., 3-year forward citations).
5. **Cross-Artifact Taxonomy Drift & Legacy Coexistence:** Three cluster taxonomies (`v1 legacy`, `v2 tfidf`, `v2 mpnet`) and Era 0/1/2 artifacts coexist in the repository (detailed in [05-data-dictionary.md](05-data-dictionary.md), [06-data-lineage.md](06-data-lineage.md), and [11-changelog.md](11-changelog.md)).

---

## 9. Revision History

| Version | Date | Author | Summary |
|---|---|---|---|
| V1.0 | 2026-12-13 | D00 Baseline Assessment | Initial V1.0 As-Is BRD capturing grounded requirements, hypothesis evolution, scope, and limitations. |
