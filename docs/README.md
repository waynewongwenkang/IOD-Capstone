# Documentation Index — IOD Capstone: Patent Technology Evolution

| Field | Value |
|---|---|
| **Project** | IOD Capstone — Patent Technology Evolution |
| **Data Source** | USPTO PatentsView (1976–2025; 9,361,444 patents) |
| **Baseline Version** | `V1.0` — As-Is Baseline |
| **Baseline Date** | 2026-12-13 |
| **Git Baseline Commit** | `main` @ `38c6456a2a4f1103f2dcc9cdf3754e86ca85a2a9` (+ local uncommitted Phase 1 DuckDB & Phase 3 embedder fixes; see [11-changelog.md](11-changelog.md)) |
| **Scope Boundary** | Independent of the Google Patents / BigQuery hackathon project |

---

## 1. Purpose of This Documentation Suite

This directory provides the authoritative, version-controlled **V1.0 As-Is Baseline** for the Patent Technology Evolution capstone before any further technical, functional, or analytical optimisation is undertaken.

All claims in the V1.0 baseline documents are grounded in repository source files, Jupyter notebooks, DuckDB schemas, Parquet/CSV/JSON artifacts, or recorded test runs. Every document distinguishes strictly between:

- **Intended requirements** (from `README.md`, `docs/stories/*`, and design notes)
- **Actual implemented behaviour** (verified in code, notebooks, and data files)
- **Confirmed and tested behaviour** (verified via API probes, DuckDB queries, browser checks, or Jest runs)
- **Reported analytical results** (metrics recorded in notebooks and exported artifacts)
- **Unverified assumptions** (not empirically validated in the repository)
- **Proposed future improvements** (logged in the Change Register; not yet approved or implemented)

---

## 2. Authoritative V1.0 Documentation Suite

| # | Document | File | Scope | Version |
|---|---|---|---|---|
| 1 | Documentation Index | [README.md](README.md) | Master navigation, baseline governance, and legacy doc map | V1.0 |
| 2 | Business Requirements Document | [01-business-requirements.md](01-business-requirements.md) | Background, problem statement, research questions, hypotheses, scope, numbered requirements (`BR-*`, `FR-*`, `NFR-*`, `DR-*`, `AR-*`), assumptions, limitations | V1.0 |
| 3 | Functional Specifications | [02-functional-specifications.md](02-functional-specifications.md) | Implemented specs across Phases 1–3, dashboard/visualisation, semantic search, drilldown, and application services (`FS-*`) | V1.0 |
| 4 | Analytical Methodology Specifications | [03-analytical-methodology.md](03-analytical-methodology.md) | Algorithms, mathematical formulations, parameters, schemas, assumptions, and documented/undocumented rationales (`AM-*`) | V1.0 |
| 5 | System Architecture | [04-system-architecture.md](04-system-architecture.md) | Runtime architecture, API route catalog, frontend component map, DuckDB/Windows locking, and confirmed architectural defects | V1.0 |
| 6 | Data Dictionary | [05-data-dictionary.md](05-data-dictionary.md) | Schemas, row counts, sizes, and fingerprints for DuckDB databases, Parquet/CSV/JSON/Joblib artifacts, raw data, and legacy Prisma schema | V1.0 |
| 7 | Data Lineage | [06-data-lineage.md](06-data-lineage.md) | End-to-end provenance from USPTO PatentsView archives through Phases 1–3 to UI components, including cross-taxonomy drift and leakage boundaries | V1.0 |
| 8 | Environment and Deployment | [07-environment-and-deployment.md](07-environment-and-deployment.md) | Local Windows setup, `scripts/dev-server.ps1`, offline `@xenova/transformers` cache, env vars, CI/CD workflows, and deployment gaps | V1.0 |
| 9 | Requirements Traceability Matrix | [08-requirements-traceability-matrix.md](08-requirements-traceability-matrix.md) | End-to-end mapping of every Requirement ID to specs, methodology, source code, tests, and validation status | V1.0 |
| 10 | Decision Register | [09-decision-register.md](09-decision-register.md) | Evidenced architectural and analytical decisions (`DEC-001`–`DEC-015`) and explicit `"Rationale not documented"` flags | V1.0 |
| 11 | Change Register | [10-change-register.md](10-change-register.md) | Incremental change management governance, CR template, and baseline Change Requests (`CR-001`–`CR-012`) | V1.0 |
| 12 | Version Changelog & V1.0 Baseline | [11-changelog.md](11-changelog.md) | V1.0 As-Is Baseline snapshot (Git state, artifacts, metrics, defects, test baseline) and versioning rules | V1.0 |

---

## 2B. Audits, Plans, Experiments & Roadmap

| Type | ID | Document | File | Status |
|---|---|---|---|---|
| Governance | `AGENTS` | Project Governance Rules | [../AGENTS.md](../AGENTS.md) | Active |
| Audit | `O01` | Analytical Integrity and Logic Audit | [audits/O01-analytical-integrity-audit.md](audits/O01-analytical-integrity-audit.md) | Completed (`2026-12-13`) |
| Audit | `O04` | Independent V1.1 Technical Validation | [audits/O04-v1.1-release-validation.md](audits/O04-v1.1-release-validation.md) | Completed — **V1.1 HOLD** (`2026-12-13`) |
| Audit | `O04B` | Final V1.1 Validation (`O04B.6` Phase 1 Explorer) | [audits/O04B-final-release-validation.md](audits/O04B-final-release-validation.md) | Completed (`O04B.6` — `CR-018` logged, `2026-12-13`) |
| Plan | `V1.1` | V1.1 Technical Rectification Plan (`O02.1`) | [plans/V1.1-technical-rectification-plan.md](plans/V1.1-technical-rectification-plan.md) | Planned — Awaiting Execution Approval |
| Plan | `O06A` | Phase 2 Canonical Data Alignment Plan (`O06A`) | [plans/O06A-phase2-canonical-alignment-plan.md](plans/O06A-phase2-canonical-alignment-plan.md) | Planned — Awaiting User Approval (`D-O06A-1`–`5`) |
| Experiment | `E1` | MPNet vs. TF-IDF Taxonomy Comparison (`O02.2`) | [experiments/E1-taxonomy-comparison-report.md](experiments/E1-taxonomy-comparison-report.md) | Completed — Awaiting `D1` Review |
| Register | `EXP` | Experiment Register & Plans `E2`–`E8` (`O02.3`) | [experiments/experiment-register.md](experiments/experiment-register.md) | Planned — Awaiting Progressive Approval |
| Roadmap | `RM` | Development Roadmap (`V1.0 → V1.1 → V2.0`) | [roadmap.md](roadmap.md) | Active |

---

## 3. Pre-Existing & Historical Repository Documentation (Retained for Provenance)

Existing documentation files in the repository are preserved as historical artifacts and **not deleted**, but several reflect earlier architectural eras and are superseded by the V1.0 suite above:

| Existing File | Era / Status | Relationship to V1.0 Baseline |
|---|---|---|
| [../README.md](../README.md) | Era 1–2 (Partially outdated) | Research framing accurate; output paths, Phase 2 feature names, env vars, and test count superseded by [01-business-requirements.md](01-business-requirements.md), [05-data-dictionary.md](05-data-dictionary.md), [07-environment-and-deployment.md](07-environment-and-deployment.md). |
| [../QUICKSTART.md](../QUICKSTART.md) | Era 0–1 (Outdated) | Local setup and DuckDB/Postgres guidance superseded by [07-environment-and-deployment.md](07-environment-and-deployment.md). |
| [technical-description.md](technical-description.md) | Era 1 (`v3.4`, 2026-03-01) | Design-system section (§8) remains accurate; stack, API routes, Phase 1/2/3 schemas superseded by [04-system-architecture.md](04-system-architecture.md) and [05-data-dictionary.md](05-data-dictionary.md). |
| [API.md](API.md) | Era 0 (Obsolete — legacy Postgres/Auth) | Superseded by [02-functional-specifications.md](02-functional-specifications.md) and [04-system-architecture.md](04-system-architecture.md). |
| [DEPLOYMENT.md](DEPLOYMENT.md) | Era 0 (Obsolete — legacy Supabase/Prisma) | Superseded by [07-environment-and-deployment.md](07-environment-and-deployment.md). |
| [IMPLEMENTATION_SUMMARY.md](IMPLEMENTATION_SUMMARY.md) | Era 0 (`v1.0.0`, 2026-02-07) | Retained as historical record of initial ingestion-platform scaffold. |
| [QUICK_REFERENCE.md](QUICK_REFERENCE.md) | Era 0 (Obsolete — legacy Postgres/Docker) | Superseded by [07-environment-and-deployment.md](07-environment-and-deployment.md). |
| `docs/stories/01..08` | Original User Stories | Retained as primary provenance for intended requirements (`BR-*`, `FR-*`, `AR-*`). |
| `docs/implementation-plans/01..10` | Implementation Plans | Retained as historical design plans (including `09-phase1-web-gap-closure.md` and `10-phase2-web-gap-closure.md`). |
| `notebooks/phase{1,2,3}/README.md` | Pre-completion WIP / Era 1 | Phase 2 & 3 READMEs still carry WIP banners and outdated filenames; superseded by [03-analytical-methodology.md](03-analytical-methodology.md). |
| `data/outputs/phase{2,3}/README.md` | Era 1 | Partially outdated; `data/outputs/phase3/phase3_methods_card.md` remains accurate and is incorporated into [03-analytical-methodology.md](03-analytical-methodology.md). |

---

## 4. Revision History

| Version | Date | Author | Summary |
|---|---|---|---|
| V1.0 | 2026-12-13 | D00 Baseline Assessment | Established authoritative V1.0 As-Is documentation framework and consolidated existing documentation inventory. |
| V1.1-cand (O04A) | 2026-12-13 | O04A Blocker Remediation | Updated governance suite (`02`, `04`, `05`, `06`, `08`, `09`, `10`, `11`) for O04A remediation of `RB-01`–`RB-03` and `NBD-01`–`NBD-05`; awaiting `O04B` validation. |
| V1.1-o04b6 | 2026-12-13 | O04B.6 Independent Validation | Indexed [audits/O04B-final-release-validation.md](audits/O04B-final-release-validation.md) and linked `CR-018` in Change Register & RTM. |
| V1.1-cand (O05) | 2026-12-13 | O05 Canonical TF-IDF Restoration | Updated `02`, `04`, `05`, `06`, `08`, `09`, `10`, `11`, and `roadmap.md` for canonical TF-IDF Phase 1 restoration and `CR-018` resolution. |
| V1.2-plan (O06A) | 2026-12-13 | O06A Phase 2 Alignment Planning | Indexed [plans/O06A-phase2-canonical-alignment-plan.md](plans/O06A-phase2-canonical-alignment-plan.md) and updated `08`, `09`, `10`, `experiment-register.md`, and `roadmap.md`. |
