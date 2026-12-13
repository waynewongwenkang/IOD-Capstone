# Environment and Deployment Documentation — V1.0 As-Is Baseline

| Field | Value |
|---|---|
| **Document ID** | `DOC-ENV-001` |
| **Version** | `V1.0` (As-Is Baseline) |
| **Date** | 2026-12-13 |
| **Status** | Baseline Captured (Consolidates & supersedes `docs/DEPLOYMENT.md`, `docs/QUICK_REFERENCE.md`, and `QUICKSTART.md`) |

---

## 1. Local Development Environment Prerequisites

| Component | Verified Version / Requirement | Notes |
|---|---|---|
| **Operating System** | Windows (`Windows_NT 10.0.26300`, PowerShell 5.1) | Native DuckDB file-lock safety handled via `lib/project-duckdb.ts` |
| **Node.js** | `v24.13.0` (minimum `Node 20+` per `package.json` / `README.md`) | Supports `--use-system-ca` flag for local root CA TLS verification |
| **npm** | `10+` | Install via `$env:NODE_OPTIONS="--use-system-ca"; npm ci` |
| **Python** | `3.13.5` (minimum `3.10+`) | Used by `tools/*.py` export/init scripts and analytical notebooks |
| **Native Addons** | `duckdb@1.4.4` (`node-pre-gyp` prebuilt Windows x64 binary) | Requires `--use-system-ca` during `npm ci` behind local root CA |
| **Local Embedding Cache** | `.cache/transformers/Xenova/all-MiniLM-L6-v2/` (~23.7 MB) | Populated on first `/api/phase3/search` call; runs fully offline thereafter |

---

## 2. Local Data & Model Cache Prerequisites

Before starting the web server locally, the following gitignored local assets must be present:

1. **DuckDB Database:** `data/projectDuckDB.duckdb` (~1.06 GB, Phase 1 v2 TF-IDF + lookup tables).
2. **Phase 1–3 Outputs (`data/outputs/`):**
   - `data/outputs/phase1/phase1_summary.json` (plus `mpnet/`, `tfidf/`, `app_lookups/`)
   - `data/outputs/phase2/` (`phase2.duckdb`, `phase2_features.parquet`, `phase2_summary.json`, and the 14-file manifest CSVs)
   - `data/outputs/phase3/` (`phase3_scored_clusters.parquet`, `phase3_cluster_embeddings.parquet`, `phase3_search_base.parquet`, `phase3_leaderboard.csv`, `phase3_model_coefficients.csv`, `phase3_survival_roc_points.csv`, `phase3_training_summary.json`, `phase3_summary.json`)
3. **Local Transformers Model Cache (`.cache/transformers/Xenova/all-MiniLM-L6-v2/`):**
   - `config.json` (`650 B`)
   - `tokenizer.json` (`711,661 B`)
   - `tokenizer_config.json` (`366 B`)
   - `onnx/model_quantized.onnx` (`22,972,370 B`)

---

## 3. Reproducible Windows Startup & Server Management (`scripts/dev-server.ps1`)

Per the Local Development Rules, Next.js is managed through `scripts/dev-server.ps1` rather than running `npm run dev` as a blocking command:

```powershell
# Start detached Next.js server (auto-sets NODE_OPTIONS="--use-system-ca",
# checks all 4 required embedding model files, enables TRANSFORMERS_OFFLINE="1"
# when cache is complete, prevents duplicate instances, verifies /api/health):
powershell -ExecutionPolicy Bypass -File scripts/dev-server.ps1 -Action start

# Inspect status, logs, or stop server:
powershell -ExecutionPolicy Bypass -File scripts/dev-server.ps1 -Action status
powershell -ExecutionPolicy Bypass -File scripts/dev-server.ps1 -Action logs -Tail 50
powershell -ExecutionPolicy Bypass -File scripts/dev-server.ps1 -Action stop
```

- **PID file:** `.tmp/dev-server.pid`
- **Log files:** `.tmp/dev-server.log` (stdout) and `.tmp/dev-server.err.log` (stderr)
- **Health endpoint:** `http://localhost:3000/api/health` (returns `200 OK` when all three phase summary JSONs exist)

### Dependency Installation Behind Local Root CA
Never disable SSL certificate verification (`NODE_TLS_REJECT_UNAUTHORIZED=0` is prohibited). Always use the OS trust store:
```powershell
$env:NODE_OPTIONS="--use-system-ca"
npm ci
```

---

## 4. Environment Variables Inventory (Active vs. Legacy)

No `.env` or `.env.local` file is required for local analytical execution.

| Variable | Status in V1.0 | Used By | Purpose |
|---|---|---|---|
| `NODE_OPTIONS` | **Active (Required on Windows w/ local CA)** | `scripts/dev-server.ps1`, `npm ci` | Set to `--use-system-ca` so Node.js trusts local root certificates for `duckdb` binary and Hugging Face model downloads |
| `TRANSFORMERS_OFFLINE` | **Active** | `lib/embedder.ts`, `scripts/dev-server.ps1` | Set to `1` to enforce offline loading from `.cache/transformers` (`allowRemoteModels = false`) |
| `NODE_ENV` | **Active** | Next.js, `lib/logger.ts` | `development` \| `production` \| `test` |
| `LOG_LEVEL` | **Active** | `lib/logger.ts` (Pino) | `debug` \| `info` \| `warn` \| `error` (defaults to `info`) |
| `DATABASE_URL` | **Legacy Unused (Era 0)** | `.env.example`, `prisma/schema.prisma`, `.github/workflows/ci-cd.yml` | Leftover Postgres/MongoDB connection string; unused by active app |
| `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` | **Legacy Unused (Era 0)** | `.env.example`, `next.config.js` | Unused Supabase config |
| `API_KEY_SECRET`, `FEATURE_INGEST_ENABLED` | **Legacy Unused (Era 0)** | `.env.example`, `lib/auth.ts` | Unused ingestion endpoint auth/flag (`POST /api/ingest/patents` returns `501`) |

---

## 5. Git Exclusion & Repository Hygiene (`.gitignore`)

Verified exclusions in `.gitignore`:
- `node_modules/`, `.next/`, `out/`, `dist/`, `build/`, `coverage/`
- `.env*`
- `data/outputs/` (all Phase 1–3 Parquet/CSV/JSON/Joblib/DuckDB exports)
- `*.duckdb`, `*.duckdb.wal`, `*.duckdb.tmp` (local DuckDB databases & lock/WAL files)
- `data/raw/*.tsv`, `data/raw/*.csv`, `data/raw/*.parquet` (large raw USPTO archives)
- `.cache/` (local ONNX embedding model weights)
- `tools/credentials.json`, `tools/token.json` (local Google Drive OAuth secrets)
- `tmp_*`, `tmp_screenshots/`, `**/__pycache__/`, `*.pyc`
- *(Note: `.tmp/` is currently NOT listed in `.gitignore`, causing `.tmp/dev-server.pid` to appear untracked in `git status`; logged in `CR-011`.)*

---

## 6. CI/CD Workflows & Deployment Gaps

### Existing GitHub Actions (`.github/workflows/`)
1. **`ci-cd.yml` (Era 0 Legacy — Out of Sync):** Spins up a Postgres 15 service container and runs `npm run db:generate` and `npm run db:migrate` (contradicting `prisma/schema.prisma` which declares `provider = "mongodb"` and the active DuckDB runtime!), followed by `lint`, `type-check`, `test`, `build`, and placeholder `echo` deploy jobs.
2. **`accessibility-audit.yml` (Active):** Builds and starts Next.js on `localhost:3000`, executes `node tools/a11y/audit_dashboard.js` (`axe-core` + Puppeteer), uploads `tmp_a11y_report.json` and `audit_status.txt`, and fails on accessibility violations.

### Known Deployment Gaps (Vercel / Production)
- **Not deployment-ready for Vercel Serverless as-is:** Native `duckdb` bindings, the `1.06 GB` `data/projectDuckDB.duckdb` database, multi-GB Parquet files (`phase1_patent_lookup.parquet` is `3.11 GB`), and the `23.7 MB` `.cache/transformers/` model weights exceed serverless function bundle/memory limits and are excluded from Git. Production cloud deployment is explicitly out of scope for the local research V1.0 baseline (`README.md` §Overview).

---

## 7. Revision History

| Version | Date | Author | Summary |
|---|---|---|---|
| V1.0 | 2026-12-13 | D00 Baseline Assessment | Documented local Windows setup, `scripts/dev-server.ps1`, active vs legacy env vars, `.gitignore` hygiene, CI/CD workflows, and deployment gaps. |
