# Data Lineage — V1.0 As-Is Baseline

| Field | Value |
|---|---|
| **Document ID** | `DOC-LIN-001` |
| **Version** | `V1.0` (As-Is Baseline) |
| **Date** | 2026-12-13 |
| **Status** | Baseline Captured |

---

## 1. End-to-End Provenance Diagram (As-Is State)

The diagram below shows the **actual observed lineage** in the V1.0 baseline, including the three separate Phase 1 clustering branches (`v1 legacy`, `v2 mpnet`, `v2 tfidf`) and where current web endpoints read from different branches.

```mermaid
flowchart TD
    subgraph Raw["USPTO PatentsView Raw Archives (Colab Drive + data/raw/)"]
        R1["g_patent.tsv.zip\n(9.36M metadata)"]
        R2["g_patent_abstract.tsv.zip\n(9.36M abstracts)"]
        R3["g_cpc_current.tsv.zip\n(58M CPC classifications)"]
        R4["g_us_patent_citation.tsv.zip\n(77M US citations)"]
        R5["g_cpc_title.tsv\n(CPC titles)"]
    end

    subgraph P1V1["Phase 1 — v1 Legacy Branch (Phase 1 TD-IDF.ipynb, pre-2026-03-27)"]
        V1A["v1 cluster_assignments.parquet\n& growth_series.parquet\n(NOT in local data/outputs/phase1/)"]
        V1T["v1 top_terms_by_cluster_tfidf.parquet\n(NOT in local data/outputs/phase1/)"]
    end

    subgraph P1V2["Phase 1 — v2 Branch (Colab v2, 2026-03-30 — Notebook Not in Repo)"]
        MP["mpnet/*.parquet\n(Taxonomy B: MPNet, 10,000 growth rows)"]
        TF["tfidf/*.parquet\n(Taxonomy C: TF-IDF, 9,951 growth rows)"]
        LU["app_lookups/*.parquet\n(patent_lookup, patent_cpc, cpc_lookup)"]
    end

    subgraph P1App["Phase 1 Local Serving Artifacts"]
        P1J["phase1_summary.json\n(Exported from Taxonomy B: MPNet)"]
        PDB["data/projectDuckDB.duckdb\n(Loaded from Taxonomy C: TF-IDF + app_lookups)"]
    end

    subgraph P2["Phase 2 — Phase 2.ipynb (Taxonomy A: v1 Legacy, 2026-03-24/25)"]
        CIT["patent_citation_counts.parquet\n(9.05M patents)"]
        P2F["phase2_features.parquet\n(200 clusters)"]
        P2C["phase2_focal_inference.csv,\ncoefficients, anchor_*, vif, perf"]
        P2DB["phase2.duckdb\n(4 valid views + 1 stale view)"]
    end

    subgraph P3["Phase 3 — Phase 3.ipynb (Taxonomy A: v1 Legacy, 2026-03-27)"]
        P3S["phase3_scored_clusters.parquet\n(200 clusters, 2021-2023 slice)"]
        P3E["phase3_cluster_embeddings.parquet\n(all-MiniLM-L6-v2 384-d)"]
        P3L["phase3_leaderboard.csv &\nphase3_search_base.parquet"]
        P3M["model_{survival,impact,quality}.joblib\n& feature_scaler.joblib"]
    end

    subgraph UI["Next.js 14 Application Endpoints"]
        E1S["/api/phase1/summary &\n/api/phase1/year-totals"]
        E1D["/api/phase1/cluster/:id/drilldown &\nrange-drilldown"]
        E2["/api/phase2/{summary,findings,analysis}"]
        E3["/api/phase3/{summary,search,cluster/:id}"]
    end

    R1 & R2 & R3 & R5 --> V1A & V1T
    R1 & R2 & R3 & R5 --> MP & TF & LU
    MP --> P1J
    TF & LU --> PDB
    V1A & R4 --> CIT
    V1A & CIT --> P2F --> P2C & P2DB
    V1A & V1T & CIT & P2F --> P3S & P3E & P3L & P3M

    P1J --> E1S
    PDB --> E1D
    P2F & P2C & P2DB --> E2
    P3S & P3E & P3L --> E3
```

---

## 2. Stage-by-Stage Lineage & Leakage Boundaries

| Stage | Upstream Inputs | Transformation / Script | Downstream Outputs | Leakage Boundary Enforced? |
|---|---|---|---|---|
| **Stage 0: Raw Acquisition** | USPTO PatentsView bulk downloads (`g_patent`, `g_patent_abstract`, `g_cpc_current`, `g_us_patent_citation`, `g_cpc_title`) | Manual download to Google Drive (`/Colab Notebooks/Capstone/Data/`) & `data/raw/g_cpc_title.tsv` | Raw `.tsv` / `.tsv.zip` archives | Yes — raw immutable inputs |
| **Stage 1A: Phase 1 v1 Clustering** | `g_patent`, `g_patent_abstract`, `g_cpc_current`, `g_cpc_title` | `notebooks/phase1/Phase 1 TD-IDF.ipynb` (TF-IDF → TruncatedSVD → MiniBatchKMeans `K=200` → Local TF-IDF top terms → Gemini labels) | Colab Drive `Phase1/v1/{cluster_assignments,growth_series,top_terms_by_cluster_tfidf}.parquet` (absent locally; fed Phase 2 & 3) | **Yes** — zero citations or growth labels enter Phase 1 |
| **Stage 1B: Phase 1 v2 Dual Tracks** | USPTO raw corpus + CPC | External Colab `Phase1/v2` pipeline *(notebook not in repo)* → `mpnet/` and `tfidf/` + `app_lookups/` | `data/outputs/phase1/{mpnet,tfidf,app_lookups}/*`, `phase1_summary.json` (MPNet), `data/projectDuckDB.duckdb` (TF-IDF) | **Yes** — structural text/CPC only |
| **Stage 2: Phase 2 Feature & Inference** | Phase 1 `v1` `growth_series.parquet`, `cluster_assignments.parquet` + `g_us_patent_citation.tsv.zip` | `notebooks/phase2/Phase 2.ipynb` (Cells 3–28) → `tools/export_phase2_summary.py`, `tools/init_phase2_duckdb.py` | `patent_citation_counts.parquet`, `phase2_features.parquet`, 14-file manifest CSVs, `phase2.duckdb`, `phase2_summary.json` | **Partial Caveat** — calendar-year windows strictly isolate `t ∈ [0,2]` vs `t ∈ [3,10]`, **except** `citation_count` is lifetime total citations normalised by publication year rather than post-publication windowed citations |
| **Stage 3: Phase 3 Scoring & Embeddings** | Phase 1 `v1` `cluster_assignments`, `growth_series`, `top_terms` + Phase 2 `phase2_features`, `patent_citation_counts` | `notebooks/phase3/Phase 3.ipynb` (Cells 2–20) | `phase3_scored_clusters.parquet`, `phase3_cluster_embeddings.parquet`, `phase3_search_base.parquet`, `phase3_leaderboard.csv`, `*.joblib`, `phase3_training_summary.json`, `phase3_methods_card.md` | **Yes (No Retraining on 2021–2023)** — fixed 1976-anchor models applied to 2021–2023 slice (same lifetime citation caveat applies) |
| **Stage 4: Web Serving** | Local `data/` & `.cache/transformers/` | Next.js `lib/*` & `app/api/*` | Browser UI (`/`, `/dashboard`, `/notebooks`) | **Yes** — read-only runtime |

---

## 3. Confirmed Lineage Breaks & Drift Points (V1.0 Baseline)

1. **Phase 1 Intra-Phase Split (`CR-001`):**
   - `phase1_summary.json` (`GET /api/phase1/summary`) comes from **Taxonomy B (`mpnet`)**.
   - `data/projectDuckDB.duckdb` (`GET /api/phase1/cluster/[id]/{drilldown,range-drilldown}`) comes from **Taxonomy C (`tfidf`)**.
   - Result: Selecting Cluster `68` in the Phase 1 chart (MPNet: *Sports and Recreational Equipment*, `151,480` patents) triggers a drilldown returning TF-IDF Cluster `68` (*Modular Distributed Security Computing*, `51,384` patents).
2. **Inter-Phase Taxonomy Split (`CR-001`):**
   - Phase 2 and Phase 3 artifacts come from **Taxonomy A (`v1 legacy`)**, whose raw `cluster_assignments.parquet` and `top_terms_by_cluster_tfidf.parquet` are not present in `data/outputs/phase1/`.
   - Joining Phase 3 `cluster_label` against `data/projectDuckDB.duckdb` (`Taxonomy C`) would produce **false cross-cluster matches** (e.g., Cluster `195` = *Footwear Soles* in Phase 3 vs *Light Emitting Organic Compounds* in `projectDuckDB.duckdb`).
3. **Missing Root Phase 1 Parquet Links (`CR-002`, `CR-003`):**
   - `app/api/phase3/cluster/[id]/route.ts`, `lib/phase1-service.ts`, `lib/phase2-service.ts`, `app/api/phase1/cluster/[id]/route.ts`, and `app/api/phase1/cluster/[id]/details/route.ts` still reference flat `data/outputs/phase1/{cluster_assignments,growth_series,top_terms_by_cluster_tfidf,cluster_names_v2_tfidf}.parquet` paths that do not exist locally.
4. **Missing Source Notebook for Phase 1 v2:**
   - `phase1_mpnet_manifest.json` and `phase1_tfidf_manifest.json` reference `/content/drive/MyDrive/Colab Notebooks/Capstone/Phase1/v2/outputs/...` (`2026-03-30`), but only the `v1` notebook (`notebooks/phase1/Phase 1 TD-IDF.ipynb`) is stored in the repository.

---

## 4. Revision History

| Version | Date | Author | Summary |
|---|---|---|---|
| V1.0 | 2026-12-13 | D00 Baseline Assessment | Mapped end-to-end lineage from USPTO PatentsView through Phases 1–3 to Next.js APIs and documented all confirmed taxonomy drift and broken file references. |
| V1.1-cand | 2026-12-13 | O03 V1.1 Rectification | Added explicit `TAXONOMY_MISMATCH` runtime guardrail between `phase1_summary.json` (Taxonomy B) and `data/projectDuckDB.duckdb` (Taxonomy C); routed `/api/phase3/cluster/[id]` to self-contained Taxonomy A `phase3_scored_clusters.parquet`. |
| V1.1-cand (O04A) | 2026-12-13 | O04A Blocker Remediation | Enforced fail-closed `taxonomyTrack` + `analyticalRunId` provenance contract across `/api/phase1/summary`, `/api/phase1/cluster/[id]/*`, and UI callers; removed fabricated `patent_id`/`year` from Phase 3 cluster lineage (`titlesSource: 'phase3_scored_clusters_sample_title'`). |
| V1.1-cand (O05) | 2026-12-13 | O05 Canonical TF-IDF Restoration | Restored end-to-end Phase 1 lineage to canonical Taxonomy C (`tfidf`, `v2-tfidf-2026-03-30T07:51:58.693275`) across `phase1_summary.json` and `data/projectDuckDB.duckdb`; preserved MPNet summary copy; Phase 2 & 3 remain on historical Taxonomy A (`v1 legacy`). |
| V1.2-cand (O06B) | 2026-12-13 | O06B Phase 2 Path A | Reconstructed Path A Phase 2 baseline (`v2-tfidf-pathA-20261213`) from `data/projectDuckDB.duckdb` (`phase1_cluster_assignments`, `phase1_growth_series`) + `patent_citation_counts.parquet` (`72.03%` join coverage across `9.36M` patents) via `tools/reconstruct_phase2_pathA.py` into `data/outputs/phase2/runs/v2-tfidf-pathA-20261213/`. Live Phase 2/3 UI remains on Taxonomy A pending validation & Path B. |
| V1.2-cand (O06C) | 2026-12-13 | O06C Phase 2 Integration | Switched live Phase 2 application data flow (`lib/phase2-run.ts`, `phase2-service.ts`, `phase2-findings-service.ts`, `/api/phase2/*`, `/`, `/dashboard`) to canonical `v2-tfidf-pathA-20261213` via `active_run.json`; Phase 1 & Phase 2 now share canonical Taxonomy C (`tfidf`); Phase 3 remains isolated on historical Taxonomy A. |
| V1.2-cand (O07A) | 2026-12-13 | O07A Phase 3 Path A | Reconstructed Phase 3 Path A (`v2-tfidf-pathA-20261213`) from `data/projectDuckDB.duckdb` + `phase2/runs/v2-tfidf-pathA-20261213/` (models + citation metrics) + offline `Xenova/all-MiniLM-L6-v2` into `data/outputs/phase3/runs/v2-tfidf-pathA-20261213/`. Live Phase 3 UI remains on Taxonomy A pending `O07B` integration. |
| V1.2-cand (O07B) | 2026-12-13 | O07B Phase 3 Integration | Switched live Phase 3 application (`lib/phase3-run.ts`, `lib/phase3-service.ts`, `/api/phase3/{summary,cluster/[id],search}`, `/`, `/dashboard`) to canonical `v2-tfidf-pathA-20261213` via `active_run.json`; `/api/phase3/cluster/[id]` reads canonical 2021–2023 representative patents from `data/projectDuckDB.duckdb` (`phase1_cluster_assignments`); all three active phases (`Phase 1 -> Phase 2 -> Phase 3`) are now end-to-end aligned on canonical Taxonomy C (`tfidf`). |
