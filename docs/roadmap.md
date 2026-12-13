# Development Roadmap — IOD Capstone: Patent Technology Evolution

| Field | Value |
|---|---|
| **Document ID** | `DOC-ROADMAP-001` |
| **Version** | `V1.0` |
| **Date** | 2026-12-13 |
| **Status** | Active Governed Roadmap (Separates `V1.1` technical fixes from `V2.0` analytical redevelopment per Decision `D2`) |

---

## Phased Delivery Sequence

```mermaid
flowchart LR
    V10["V1.0 As-Is Baseline\n(D00 + O01 + O02/E1)\nCOMPLETE"] --> G1{"User Gate 1:\nApprove V1.1 & D1\n(Review E1)"}
    G1 --> V11["V1.1 Technical Rectification\n(Zero Methodology Changes)\nCR-002,003,005,007,008,009,010,011\n+ CR-001 Guardrail"]
    G1 --> EXP["Progressive Experiments\nE2 -> E3 -> E4 -> E5\n-> E6 -> E7 -> E8\n(Approved Step-by-Step)"]
    V11 --> V12["V1.2 Engineering Polish\n(Optional: CR-004, CI/Prisma Cleanup,\nTaxonomy Alignment after D1)"]
    EXP --> G2{"User Gate 2:\nApprove D3 & V2.0\nMethodology Spec"}
    G2 --> V20["V2.0 Analytical Redevelopment\n(Causal Windowed Citations,\nShare Targets, Calibrated Scoring,\nCanonical Taxonomy End-to-End)"]
```

---

## Stage Summary & Approval Gates

| Stage | Scope | Analytical Impact | Prerequisites / Approval Gate | Linked CRs / Experiments |
|---|---|---|---|---|
| **Stage 0 — `V1.0` As-Is Baseline** | D00 documentation suite, O01 Analytical Integrity Audit, `AGENTS.md`, `V1.1` Plan, Experiment `E1` execution, `E2`–`E8` plans | Read-only baseline (zero methodology changes) | **Completed** (`2026-12-13`) | `CR-000A`, `CR-000B`, `E1` |
| **Stage 1 — `V1.1` Technical Rectification** | Fix Phase 3 drawer (`CR-002`), repair legacy Phase 1 routes (`CR-003`), add cross-taxonomy guardrail (`CR-001`), fix 28 TS errors & 3 failing Jest suites (`CR-005`), fix `/images/hero-poster.jpg`, `2024→2025`, `/dashboard` overlap (`CR-007`), remove 10× HTTP loop (`CR-008`), standardise error envelopes & debug logs (`CR-009`, `CR-010`), add `.tmp/` to `.gitignore` (`CR-011`) | **Zero analytical or model changes** (`D2`) | Requires user approval to execute [V1.1-technical-rectification-plan.md](plans/V1.1-technical-rectification-plan.md) | `CR-001` (guardrail), `CR-002`, `CR-003`, `CR-005`, `CR-007`, `CR-008`, `CR-009`, `CR-010`, `CR-011` |
| **Stage 2 — Decision `D1` & Progressive Experiments (`E2`–`E8`)** | Review `E1` scorecard to decide canonical Phase 1 taxonomy (`D1`), then approve and run `E2`–`E8` progressively (`E3` windowed citations & `E4`/`E5` share-normalised targets/calibration highest priority; `E6` resolves `D3` hypothesis/window framing) | Experimental only — **no production artifact overwrites** until `V2.0` gate | Explicit per-experiment approval (`D1`, `D4`) | `E2`, `E3`, `E4`, `E5`, `E6`, `E7`, `E8` |
| **Stage 3 — `V1.2` Optional Infrastructure Alignment** | Rebuild stale `phase2.duckdb`/`phase3.duckdb` views (`CR-004`), align Phase 1 summary & DuckDB to `D1` canonical track, clean unused Era 0 Prisma/Supabase/CI remnants (`CR-011`) | Infrastructure alignment only | Requires `D1` approval | `CR-001`, `CR-004`, `CR-011` |
| **Stage 4 — `V2.0` Analytical Redevelopment** | Apply validated findings from `E1`–`E8` to produce a single canonical taxonomy, causal fixed-window citations, inflation-normalised growth targets, calibrated out-of-time validated models, clean semantic embeddings, and reconciled `H1`/`H2`/`H3` framing (`D3`) | **Major analytical version increment (`V2.0`)** — V1.0 baseline preserved in revision history | Explicit `D3` & `V2.0` methodology sign-off after `E1`–`E8` review | `CR-001`, `CR-006`, `CR-012`–`CR-017` |

---

## Revision History

| Version | Date | Author | Summary |
|---|---|---|---|
| V1.0 | 2026-12-13 | O02.4 Governance | Established phased roadmap separating V1.1 technical fixes, progressive experiments (E1–E8), and V2.0 analytical redevelopment. |
| V1.1-cand (O05) | 2026-12-13 | O05 Canonical TF-IDF Restoration | Completed Phase 1 canonical Taxonomy C (`v2 TF-IDF`) restoration (`CR-001` Phase 1) and `CR-018` Explorer fixes; Phase 2/3 alignment remains in `V2.0` (`E1`–`E8`). |
| V1.2-plan (O06A) | 2026-12-13 | O06A Phase 2 Alignment Planning | Added [O06A-phase2-canonical-alignment-plan.md](plans/O06A-phase2-canonical-alignment-plan.md) defining Path A (local Taxonomy C baseline) and Path B (corrected methodology awaiting `D-O06A-1`–`D-O06A-5` approval). |
| V1.2-cand (O06C/O07A) | 2026-12-13 | O06C & O07A Path A | Integrated Phase 2 Path A (`v2-tfidf-pathA-20261213`) into live UI and reconstructed Phase 3 Path A (`data/outputs/phase3/runs/v2-tfidf-pathA-20261213/`); Phase 3 live cutover (`O07B`) and Path B (`E2`–`E8`) remain next. |
| V1.2-cand (O07B) | 2026-12-13 | O07B Phase 3 Integration | Completed Phase 3 Path A (`v2-tfidf-pathA-20261213`) live integration (`active_run.json`, `lib/phase3-run.ts`, `/api/phase3/*`, `/`, `/dashboard`), aligning all three active phases end-to-end on canonical Taxonomy C (`tfidf`); `O08` baseline release validation and Path B (`E2`–`E8`) remain next. |
