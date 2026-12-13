# AGENTS.md — Project Governance Rules (IOD Capstone: Patent Technology Evolution)

> **Scope:** Authoritative agent and contributor governance rules for `c:\Projects\IOD-Capstone`.  
> **Project Independence:** This USPTO PatentsView research capstone is strictly independent of any Google Patents / BigQuery hackathon project.

---

## 1. Authoritative Documentation & Baseline Preservation

1. **Baseline Reference:** Before proposing or implementing any change, consult the authoritative V1.0 As-Is documentation suite indexed at [docs/README.md](docs/README.md):
   - Business Requirements: [docs/01-business-requirements.md](docs/01-business-requirements.md) (`31` numbered requirements: `BR-01..05`, `FR-01..11`, `NFR-01..06`, `DR-01..04`, `AR-01..05`)
   - Functional Specifications: [docs/02-functional-specifications.md](docs/02-functional-specifications.md) (`FS-*`)
   - Analytical Methodology (V1.0 As-Is): [docs/03-analytical-methodology.md](docs/03-analytical-methodology.md) (`AM-*`)
   - System Architecture: [docs/04-system-architecture.md](docs/04-system-architecture.md)
   - Data Dictionary & Lineage: [docs/05-data-dictionary.md](docs/05-data-dictionary.md), [docs/06-data-lineage.md](docs/06-data-lineage.md)
   - Environment & Deployment: [docs/07-environment-and-deployment.md](docs/07-environment-and-deployment.md)
   - Governance Registers: [docs/08-requirements-traceability-matrix.md](docs/08-requirements-traceability-matrix.md), [docs/09-decision-register.md](docs/09-decision-register.md), [docs/10-change-register.md](docs/10-change-register.md), [docs/11-changelog.md](docs/11-changelog.md)
   - Audits, Plans, Experiments & Roadmap: `docs/audits/`, `docs/plans/`, `docs/experiments/`, [docs/roadmap.md](docs/roadmap.md)
2. **Preserve Historical V1.0 Baseline:** Never overwrite historical V1.0 baseline sections or V1.0 methodology descriptions without preserving revision history. Record new versions (`V1.1`, `V1.2`, `V2.0`) incrementally.
3. **Evidence Discipline:** Support every implementation or analytical claim with specific file paths, notebook cell numbers, database schemas, or verified command outputs. Distinguish strictly between *intended requirements*, *actual implemented behaviour*, *confirmed/tested behaviour*, *reported analytical results*, *unverified assumptions*, and *proposed changes*. Never invent historical rationales (`"Rationale not documented"`).

---

## 2. Change Management & Approval Gates

1. **No Unapproved Changes:**
   - Do **not** modify analytical methodology, retrain models, regenerate datasets, overwrite DuckDB/Parquet artifacts, select a canonical taxonomy, or alter hypothesis framing/observation windows without explicit user approval.
   - Do **not** commit or push changes to GitHub without explicit user approval.
2. **Mandatory Governance Updates:** Every approved implementation task MUST update:
   - [docs/10-change-register.md](docs/10-change-register.md) (CR status, validation evidence, actual release version)
   - [docs/09-decision-register.md](docs/09-decision-register.md) (new `DEC-NNN` records for architectural/analytical decisions)
   - [docs/08-requirements-traceability-matrix.md](docs/08-requirements-traceability-matrix.md) (updated validation status and test coverage)
   - Affected specification document revision history tables and [docs/11-changelog.md](docs/11-changelog.md).
3. **No Silent Cross-Taxonomy Substitution:** Where cluster taxonomy compatibility (`Taxonomy A`, `B`, `C`) cannot be guaranteed, fail loudly or disable the incompatible cross-lookup rather than silently joining mismatched cluster IDs.

---

## 3. Server Management Rules (Windows Local Development)

- Manage Next.js exclusively through [scripts/dev-server.ps1](scripts/dev-server.ps1) (`-Action status|start|logs|stop`).
- Check server status before starting; prevent duplicate server instances.
- Never run `npm run dev` as a blocking task.
- Keep the development server running between tasks; restart only when necessary.
- Inspect `.tmp/dev-server.log` and `.tmp/dev-server.err.log` when investigating runtime errors.
- Verify `/api/health` after every restart.
- Always apply `NODE_OPTIONS="--use-system-ca"` (never disable TLS verification via `NODE_TLS_REJECT_UNAUTHORIZED=0`). Enable `TRANSFORMERS_OFFLINE="1"` automatically when `.cache/transformers/Xenova/all-MiniLM-L6-v2/` is complete.

---

## 4. Data, Compute & Cost Controls

- **Local First:** Use local DuckDB (`READ_ONLY` via `lib/project-duckdb.ts`), local Parquet artifacts, and local CPU resources for lightweight queries, verification, and small-sample experiments.
- **Colab MCP:** Reserve Colab MCP for computationally intensive workloads (e.g., 77M-edge citation windowing, 9.36M-patent reprocessing); request GPU acceleration only when justified.
- **Cache Reusable Results:** Persist approved reusable computational artifacts and local model weights (never commit them to Git).
- **Strict Zero-Spend Guardrails:**
  - Do **not** activate paid APIs or cloud services without explicit approval.
  - Do **not** invoke the Gemini API without explicit approval.
  - Do **not** migrate to Google Patents or BigQuery (and if BigQuery is ever authorised in another context, always dry-run first).

---

## 5. Repository Hygiene

- Never commit datasets (`data/outputs/`, `*.duckdb*`, `data/raw/*.{tsv,csv,parquet}`), model weights (`.cache/`), credentials (`tools/credentials.json`, `tools/token.json`, `.env*`), or runtime logs/PIDs (`.tmp/`, `tmp_*`).
- Always run relevant unit/integration tests and `npm run type-check` when validating approved code changes.
