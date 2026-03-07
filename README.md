# Patent Technology Evolution — Research Capstone

> Distinguishing long-term technology growth from short-lived trends using early-stage patent signals.

**Research Question:** Can early-stage signals from technology data be used to estimate which technologies are more likely to experience long-term growth?

![Status](https://img.shields.io/badge/status-in--progress-yellow)
![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue)
![Next.js](https://img.shields.io/badge/Next.js-14-black)
![Python](https://img.shields.io/badge/Python-3.10+-green)
![DuckDB](https://img.shields.io/badge/DuckDB-Node-orange)

---

## System Overview

The system is structured as three sequential analytical phases:

| Phase | Goal | Outputs |
|-------|------|---------|
| **Phase 1** | Technology identification and growth tracking (NLP + clustering) | `cluster_assignments.parquet`, `growth_series.parquet`, `phase1_summary.json` |
| **Phase 2** | Drivers of sustained growth (early-stage features + interpretable model) | `phase2_features_complete.parquet`, `phase2_model_coefficients.csv`, `phase2_summary.json` |
| **Phase 3** | Assessment of emerging technologies (relative likelihood scoring) | `likelihood_scores.parquet`, `scoring_summary.json` |

No backward information flow between phases. No future-data leakage.

---

## Dataset

- **Source:** PatentView (USPTO)
- **Records:** 9,361,444 patents
- **Coverage:** 1976–2025
- **Fields used:** title, abstract, publicationYear, forward citations

---

## Central Hypotheses

**H1 — Citation Influence Hypothesis**
Technology clusters accumulating higher forward citations per patent are more likely to exhibit sustained long-term growth.

**H2 — Early Signal Hypothesis**
Early-stage citation intensity (within a fixed post-publication window) is positively associated with sustained growth likelihood.

---

## Tech Stack

Python (Colab — Prototyping & Modelling)
• pandas — data manipulation
• numpy — numerical computation
• scikit-learn — clustering & modelling (TF‑IDF vectorization, MiniBatchKMeans, TruncatedSVD, PCA)
• scipy — scientific & statistical routines
• statsmodels — statistical modelling and tests
• matplotlib — plotting
• seaborn — plotting & visualisation
• sentence_transformers — embeddings
• hdbscan — density-based clustering
• joblib — model persistence
• tqdm — progress bars

API Layer (Next.js)
• TypeScript — typed API routes
• JSON — API responses consumed by the UI

UI Layer (Next.js / React)
• React — component-based interface
• Tailwind CSS — styling
• Framer Motion — subtle animations

Notes
- The notebooks and Colab prototypes contain the primary Python analysis and modelling code. The application serves precomputed summaries to the UI.

---

## Quick Start

### Prerequisites

- Node.js 20 or higher
- npm 10 or higher
- Python 3.10+ with `pip` (for running pipeline notebooks and export tools)
- Git

### Installation

```bash
git clone <repository-url>
cd IOD-Capstone
npm ci
```

### Generate Phase 1 Summary (first-time setup)

Drop Phase 1 Parquet outputs into `data/outputs/phase1/`, then:

```bash
pip install pandas pyarrow
python tools/export_phase1_summary.py
```

This writes `data/outputs/phase1/phase1_summary.json`.

### Start Development Server

```bash
npm run dev
```

Visit `http://localhost:3000`.

### Live Parquet Queries via DuckDB

`duckdb` (Node) is already installed. The Phase 1 API route can query Parquet files directly — no export step required:

```bash
# Uses precomputed JSON (fast)
curl http://localhost:3000/api/phase1/summary

# Queries Parquet live via DuckDB
curl http://localhost:3000/api/phase1/summary?live=1
```

---

## Development Workflow

### Available Scripts

```bash
# Development
npm run dev              # Start dev server (http://localhost:3000)
npm run build            # Build for production
npm run start            # Start production server
npm run lint             # Run ESLint
npm run type-check       # TypeScript type checking

# Database
npm run db:generate      # Generate Prisma client
npm run db:migrate       # Run pending migrations
npm run db:seed          # Seed test data

# Testing
npm run test             # Run all tests
npm run test:watch       # Watch mode
npm run test:coverage    # Coverage report
```

### Project Structure

```
├── app/                          # Next.js App Router
│   ├── api/
│   │   ├── phase1/summary/      # GET /api/phase1/summary (JSON + DuckDB live)
│   │   ├── health/
│   │   └── metrics/
│   ├── components/
│   │   ├── phases/              # Phase-specific UI components
│   │   └── layout/              # NavBar
│   ├── dashboard/               # Metrics dashboard
│   ├── cv/                      # CV profile page (/cv)
│   └── page.tsx                 # Landing page
├── data/
│   ├── raw/                     # Raw PatentView / USPTO source files
│   └── outputs/
│       ├── phase1/              # cluster_assignments.parquet, growth_series.parquet, phase1_summary.json
│       ├── phase2/              # phase2_features_complete.parquet, phase2_model_coefficients.csv
│       └── phase3/              # likelihood_scores.parquet
├── notebooks/
│   ├── phase1/                  # Phase 1 clustering notebooks
│   ├── phase2/                  # Phase 2 feature engineering + modeling notebooks
│   └── phase3/                  # Phase 3 scoring notebooks
├── tools/
│   ├── export_phase1_summary.py # Parquet → phase1_summary.json
│   └── export_phase2_summary.py # Parquet + CSV → phase2_summary.json
├── lib/                         # Server-side utilities
├── types/                       # TypeScript domain types
├── constants/                   # EARLY_WINDOW_YEARS, PHASES, etc.
├── __tests__/                   # Unit and integration tests
└── docs/                        # Technical documentation
```

## Accessibility notes

- Automated accessibility audits: a headless audit script is available at `tools/a11y/audit_dashboard.js` which runs axe-core against `http://localhost:3000/dashboard` and writes `tmp_a11y_report.json` with results.
- LocalStorage key: the dashboard persists UI state under `dashboard:phase1` with shape `{ selectedIds: number[], colorMap: Record<number,string> }`.
- Recent accessibility fixes applied:
  - Increased color contrast of primary blue elements (updated to `#1f6ed6`) across the dashboard and intro CTAs.
  - Improved link distinguishability and keyboard operability for chart legend and cluster list (Enter/Space toggles).

Please re-run the audit script after local changes to verify there are no regressions.

CI integration
-------------

An automated accessibility audit runs on pull requests and pushes to `main` using the workflow at `.github/workflows/accessibility-audit.yml`. The workflow builds the app, starts a production server, runs the headless audit, uploads `tmp_a11y_report.json` as an artifact, and fails the job if the audit detects violations.

### Environment Variables Reference

```bash
# Database Configuration
DATABASE_URL=                   # PostgreSQL connection string
SUPABASE_SERVICE_ROLE_KEY=     # Supabase admin key

# API Configuration
API_KEY_SECRET=                 # Secret key for API authentication
NODE_ENV=                       # development | production | test

# Logging
LOG_LEVEL=                      # debug | info | warn | error

# Feature Flags
FEATURE_INGEST_ENABLED=        # true | false

# Supabase (Next.js Client)
NEXT_PUBLIC_SUPABASE_URL=      # Supabase project URL
NEXT_PUBLIC_SUPABASE_ANON_KEY= # Supabase anonymous key
```

---

## API Endpoints

| Method | Route | Description |
|--------|-------|-------------|
| `GET` | `/api/phase1/summary` | Phase 1 clusters + growth series (JSON) |
| `GET` | `/api/phase1/summary?live=1` | Phase 1 live Parquet query via **DuckDB** |
| `GET` | `/api/health` | Health check |
| `GET` | `/api/metrics` | System metrics |

### DuckDB live query behaviour

- Default (no `?live=1`): reads from precomputed `data/outputs/phase1/phase1_summary.json` — fast & no dependencies beyond the JSON file.
- `?live=1`: opens `growth_series.parquet` and `cluster_assignments.parquet` with DuckDB, runs SQL aggregations, returns the same `Phase1Summary` shape.
- If JSON is missing, the route automatically falls back to live mode.
- If `duckdb` Node module is missing, the route returns `DUCKDB_NOT_INSTALLED` with a helpful message.

For detailed API documentation, see [docs/API.md](docs/API.md).

---

## Testing

### Run Tests

```bash
# All tests
npm run test

# Watch mode
npm run test:watch

# Coverage report
npm run test:coverage
```

### Test Structure

```
__tests__/
├── unit/
│   ├── schemas.test.ts           # Zod schema validation
│   └── ingest-service.test.ts    # Business logic
└── integration/
    └── ingest-api.test.ts        # API endpoint tests
```

### Test Coverage

Current coverage targets:
- Branches: 70%
- Functions: 70%
- Lines: 70%
- Statements: 70%

---

## Deployment

### Local Testing

```bash
# Build
npm run build

# Start production build
npm run start

# Test health check
curl http://localhost:3000/api/health \
  -H "Authorization: Bearer $API_KEY_SECRET"
```

### Deploy to Vercel

```bash
# Install Vercel CLI
npm install -g vercel

# Deploy
vercel deploy

# Deploy to production
vercel deploy --prod
```

### Deploy to Production

See [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) for comprehensive production deployment guide including:

- Supabase setup and configuration
- Environment variables and secrets
- Database migrations
- CI/CD pipeline setup
- Monitoring and alerting
- Performance optimization
- Security hardening
- Rollback procedures

---

## Monitoring & Observability

### Metrics Dashboard

Access at `https://your-domain.com/dashboard`

Displays:
- Total records ingested
- Success/failure rates
- Average latency
- Request count
- Source breakdown

### Request Logging

All requests are logged with:
- Request ID (UUID)
- Timestamp
- Source
- Success/failure counts
- Latency measurements

### Database Analytics

Query metrics from Supabase:

```sql
-- Latest ingest metrics
SELECT * FROM ingest_metrics
ORDER BY created_at DESC
LIMIT 50;

-- Error analysis
SELECT error_code, COUNT(*) 
FROM validation_error_logs
GROUP BY error_code;
```

---

## Performance

### Throughput
- **Target:** 1,000+ records/minute in typical operation
- **Batch Processing:** 100 records/chunk
- **Concurrent:** ~100 concurrent requests with connection pooling

### Latency
- **Small batches (<100):** < 2 seconds
- **Medium batches (100-500):** 2-5 seconds
- **Large batches (500+):** 5-15 seconds (configurable async)

### Database
- **Indexes:** Optimized on patent_id, publication_year, source, ingest_ts
- **Connection Pooling:** Pgbouncer for connection management
- **Transactions:** ACID-compliant batch inserts

---

## Security

### API Authentication
- API key in `Authorization` header
- Supports both `Bearer` and `ApiKey` schemes
- Rate limiting: 100 requests/minute per key

### Data Protection
- No sensitive data in logs
- Parameterized queries (Prisma ORM)
- CORS configuration
- Input validation and sanitization

### Deployment
- Environment variables for secrets
- No hardcoded credentials
- HTTPS only in production
- Regular dependency updates

---

## Troubleshooting

### Database connection failed
```bash
# Verify DATABASE_URL format
psql $DATABASE_URL -c "SELECT 1;"

# Check Supabase dashboard for connection limits
```

### Rate limiting issues
- Check request frequency
- Implement exponential backoff
- Consider upgrading API key tier

### Slow ingestion
- Check database connection pooling
- Analyze slow queries with `EXPLAIN`
- Reduce batch size
- Monitor server resources

---

## Contributing

1. Create a feature branch
2. Make changes following code standards
3. Write/update tests
4. Run linter and type checks
5. Submit pull request

### Code Standards
- Follow TypeScript strict mode
- Use absolute imports (`@/`)
- Add JSDoc comments for public APIs
- Write descriptive commit messages

---

## Performance Optimization Tips

### For High Throughput
- Use larger batch sizes (500+ records)
- Enable async processing
- Implement request queuing
- Consider sharding

### For Low Latency
- Use smaller batch sizes (50-100 records)
- Enable response compression
- Deploy regionally
- Optimize database queries

### For Cost Efficiency
- Connection pooling
- Cache frequently accessed metadata
- Archive old metrics
- Right-size database tier

---

## Reproducibility

- Fixed random seeds in clustering and modeling notebooks
- `EARLY_WINDOW_YEARS` constant defined in `constants/analysis.ts` — used across UI, feature engineering and scoring
- Phase boundaries are strictly enforced: each phase only reads the previous phase's outputs
- No data leakage: growth labels are derived post hoc and never used as Phase 1 inputs

---

## References

- [PatentView / USPTO](https://patentsview.org)
- [Next.js Documentation](https://nextjs.org/docs)
- [DuckDB Documentation](https://duckdb.org/docs)
- [API Documentation](docs/API.md)
- [Technical Description](docs/technical-description.md)

---

## Changelog

### 2026-02-28
- Added DuckDB (Node) for live Parquet querying on `/api/phase1/summary?live=1`
- Added `tools/export_phase2_summary.py` for Phase 2 features + model coefficients export
- Moved Hypotheses block from Intro into Phase 2 section
- Created `data/outputs/phase1`, `phase2`, `phase3` folders with README schemas
- Generated `phase1_summary.json` from 9,361,444 patents across 200 clusters (1976–2025)

---

**Last Updated:** 2026-02-28
