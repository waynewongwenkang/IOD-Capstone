# Quick Start Guide

Get up and running with the Patent Ingestion Platform in 5 minutes.

## 1. Prerequisites

- Node.js 20+ ([Download](https://nodejs.org))
- npm 10+ (or pnpm/yarn)
- Git
- Text editor (VS Code recommended)

## 2. Clone & Setup

```bash
# Clone repository
git clone <repository-url>
cd patent-ingestion

# Install dependencies
npm install
```

## 3. Configure Environment

```bash
# Copy environment template
cp .env.example .env.local

# Edit .env.local and add:
# DATABASE_URL=postgresql://...
# API_KEY_SECRET=<generate-random-key>
```

### Generate API Key

```bash
# Option 1: OpenSSL
openssl rand -base64 32

# Option 2: Node.js
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## 4. Database Setup

```bash
# Generate Prisma client
npm run db:generate

# Run migrations
npm run db:migrate

# (Optional) Load seed data
npm run db:seed
```

## 5. Start Development

```bash
npm run dev
```

Visit `http://localhost:3000` in your browser.

---

## Testing the API

### Get API Key from Environment

```bash
export API_KEY=$API_KEY_SECRET
echo $API_KEY
```

### Test Health Check

```bash
curl -H "Authorization: Bearer $API_KEY" \
  http://localhost:3000/api/health
```

### Ingest Sample Patents

```bash
curl -X POST http://localhost:3000/api/ingest/patents \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d '{
    "request_id": "550e8400-e29b-41d4-a716-446655440000",
    "source": "test-source",
    "patents": [
      {
        "patent_id": "US1234567B2",
        "title": "Sample Patent",
        "abstract": "This is a sample patent abstract for testing",
        "publication_year": 2023
      }
    ]
  }'
```

### View Metrics

```bash
curl -H "Authorization: Bearer $API_KEY" \
  http://localhost:3000/api/metrics?hours=24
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
├── app/             # Next.js pages and API routes
├── lib/             # Core logic and utilities
├── types/           # TypeScript types
├── prisma/          # Database schema and migrations
├── __tests__/       # Test suite
├── docs/            # Documentation
└── public/          # Static assets
```

---

## Key Files to Know

| File | Purpose |
|------|---------|
| `app/api/ingest/patents/route.ts` | Main ingest endpoint |
| `lib/ingest-service.ts` | Core business logic |
| `lib/schemas.ts` | Validation schemas |
| `prisma/schema.prisma` | Database schema |
| `__tests__/` | Test files |
| `docs/API.md` | API documentation |
| `docs/DEPLOYMENT.md` | Production deployment |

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
