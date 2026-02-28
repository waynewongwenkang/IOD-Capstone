# Quick Start Guide

Get the Patent Technology Evolution capstone running locally in 5 minutes.

## 1. Prerequisites

- Node.js 20+ ([Download](https://nodejs.org))
- npm 10+ (or pnpm/yarn)
- Python 3.10+ (for export tools and notebooks)
- Git
- VS Code (recommended)

## 2. Clone & Install

```bash
git clone <repository-url>
cd IOD-Capstone
npm ci
```

## 3. (Optional) Configure Environment

No environment variables are required for local development. The app will work out of the box once Phase 1 outputs are present.

## 4. Generate Phase 1 Summary

Drop your Phase 1 Parquet files into `data/outputs/phase1/`:

- `cluster_assignments.parquet`
- `growth_series.parquet`

Then run the export tool:

```bash
# Install Python deps (first time only)
pip install pandas pyarrow

# Run exporter
python tools/export_phase1_summary.py
```

This writes `data/outputs/phase1/phase1_summary.json`.

> **Alternatively** — use the live DuckDB API route (no export needed, see below).

## 5. Start Development

```bash
npm run dev
```

Visit `http://localhost:3000` in your browser.

---

## Testing the API

### Phase 1 Summary — precomputed JSON (fast)

```bash
curl http://localhost:3000/api/phase1/summary
```

### Phase 1 Summary — live DuckDB query (reads Parquet directly)

```bash
curl "http://localhost:3000/api/phase1/summary?live=1"
```

DuckDB is already installed as a Node dependency. The live route opens `growth_series.parquet` and `cluster_assignments.parquet`, runs SQL aggregations, and returns the same `Phase1Summary` JSON shape.

### Health Check

```bash
curl http://localhost:3000/api/health
```

---

## Available Commands

```bash
# Development
npm run dev              # Start dev server
npm run build            # Build for production
npm run start            # Start production server
npm run lint             # Run ESLint
npm run type-check       # TypeScript check

# Database
npm run db:generate      # Generate Prisma client
npm run db:migrate       # Run migrations
npm run db:seed          # Seed test data

# Testing
npm run test             # Run all tests
npm run test:watch       # Watch mode
npm run test:coverage    # Coverage report
```

---

## Folder Structure

```
├── app/                    # Next.js App Router (UI + API routes)
├── data/
│   ├── raw/               # Raw PatentView / USPTO files
│   └── outputs/
│       ├── phase1/        # Parquet + phase1_summary.json
│       ├── phase2/        # Parquet + phase2_summary.json
│       └── phase3/        # Parquet + scoring_summary.json
├── notebooks/             # Phase 1/2/3 Jupyter notebooks
├── tools/                 # Export scripts (Python)
├── lib/                   # Server-side utilities
├── types/                 # TypeScript domain types
├── constants/             # EARLY_WINDOW_YEARS, PHASES
├── __tests__/             # Unit + integration tests
└── docs/                  # Technical documentation
```

---

## Key Files to Know

| File | Purpose |
|------|---------|
| `app/api/phase1/summary/route.ts` | Phase 1 API — JSON + live DuckDB |
| `tools/export_phase1_summary.py` | Exports Parquet → `phase1_summary.json` |
| `tools/export_phase2_summary.py` | Exports Phase 2 Parquet + CSV → `phase2_summary.json` |
| `constants/analysis.ts` | `EARLY_WINDOW_YEARS`, `PHASES` constants |
| `types/index.ts` | All domain TypeScript types |
| `data/outputs/phase1/` | Phase 1 output files |
| `docs/API.md` | API route reference |
| `docs/technical-description.md` | Full technical description |

---

## Next Steps

### After Initial Setup

1. ✅ **Verify local setup**
   - API endpoint responds
   - Database connected
   - Tests passing

2. 📚 **Read documentation**
   - [API.md](docs/API.md) - API reference
   - [DEPLOYMENT.md](docs/DEPLOYMENT.md) - Production guide
   - [README.md](README.md) - Full project details

3. 🧪 **Run tests**
   ```bash
   npm run test
   npm run test:coverage
   ```

4. 🛠️ **Start development**
   - Create feature branches
   - Write tests for changes
   - Follow code standards

5. 🚀 **Deploy**
   - See [DEPLOYMENT.md](docs/DEPLOYMENT.md)
   - Set up Supabase
   - Configure GitHub Actions
   - Deploy to Vercel

---

## Troubleshooting

### Database Connection Error

```bash
# Check DATABASE_URL
echo $DATABASE_URL

# Test connection
psql $DATABASE_URL -c "SELECT 1;"
```

### Port 3000 Already in Use

```bash
# Use different port
npm run dev -- -p 3001
```

### Module Not Found

```bash
# Reinstall dependencies
rm -rf node_modules
npm install
```

### Prisma Issues

```bash
# Regenerate client
npm run db:generate
```

---

## Getting Help

1. **Check documentation**: [docs/](docs/)
2. **Review API docs**: [docs/API.md](docs/API.md)
3. **Check tests**: [__tests__/](__tests__/)
4. **Read implementation summary**: [docs/IMPLEMENTATION_SUMMARY.md](docs/IMPLEMENTATION_SUMMARY.md)

---

## Development Workflow

### Creating a Feature

1. Create feature branch
   ```bash
   git checkout -b feature/your-feature
   ```

2. Make changes
   ```bash
   npm run dev
   ```

3. Write/update tests
   ```bash
   npm run test:watch
   ```

4. Check code quality
   ```bash
   npm run lint
   npm run type-check
   ```

5. Commit changes
   ```bash
   git add .
   git commit -m "feat: description"
   ```

6. Push and create PR
   ```bash
   git push origin feature/your-feature
   ```

---

## Performance Tips

### For Development

- Use `npm run dev` for hot reload
- Keep dev server running
- Use Chrome DevTools for debugging

### For Production

- Set `NODE_ENV=production`
- Enable all optimizations
- Monitor metrics dashboard
- Check database indexes

---

## Additional Resources

- [Next.js Docs](https://nextjs.org/docs)
- [Prisma Docs](https://www.prisma.io/docs)
- [Supabase Docs](https://supabase.com/docs)
- [TypeScript Handbook](https://www.typescriptlang.org/docs)
- [Zod Documentation](https://zod.dev)

---

**Ready to develop?** Start with `npm install && npm run dev`! 🚀
