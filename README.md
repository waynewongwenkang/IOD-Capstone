# Patent Ingestion Platform

A secure, scalable batch ingestion system for patent records built with Next.js 14, TypeScript, and Supabase PostgreSQL. Designed for high-throughput patent data ingestion with validation, deduplication, and comprehensive monitoring.

![Status](https://img.shields.io/badge/status-production--ready-brightgreen)
![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue)
![Next.js](https://img.shields.io/badge/Next.js-14-black)
![License](https://img.shields.io/badge/license-proprietary-red)

## Features

✨ **Secure Batch Ingestion**
- RESTful API for batch patent ingestion
- API key authentication with rate limiting
- Support for 1-1000 patents per request

🔒 **Data Integrity**
- Request-level tracing with UUIDs
- Unique constraint enforcement on patent IDs
- Duplicate detection and upsert support
- Transaction-safe batch operations

📊 **Comprehensive Validation**
- Zod schema validation for all inputs
- Patent ID uniqueness enforcement
- Publication year range validation
- Detailed error reporting per record

📈 **Production Monitoring**
- Real-time metrics dashboard
- Ingest performance tracking
- Structured logging with Pino
- Database query analytics

⚡ **High Performance**
- Chunked batch insertion (500 records/chunk)
- Connection pooling with Supabase
- CDN caching with Vercel
- Optimized PostgreSQL indexes

---

## Tech Stack

| Layer | Technology | Version |
|-------|-----------|---------|
| **Frontend/API** | Next.js | 14.1+ |
| **Language** | TypeScript | 5.3+ |
| **Styling** | TailwindCSS | 3.4+ |
| **Database** | Supabase PostgreSQL | 15+ |
| **ORM** | Prisma | 5.7+ |
| **Validation** | Zod | 3.22+ |
| **Logging** | Pino | 8.17+ |
| **Hosting** | Vercel | Latest |
| **Testing** | Jest | 29.7+ |

---

## Quick Start

### Prerequisites

- Node.js 20 or higher
- npm 10 or higher (or pnpm 8+)
- Supabase account (or PostgreSQL database)
- Git

### Installation

1. **Clone the repository**
```bash
git clone <repository-url>
cd patent-ingestion
```

2. **Install dependencies**
```bash
npm install
```

3. **Configure environment variables**
```bash
cp .env.example .env.local
```

Edit `.env.local` with your configuration:
```bash
# Database
DATABASE_URL=postgresql://user:password@localhost:5432/patent_db
SUPABASE_SERVICE_ROLE_KEY=your-service-role-key

# API
API_KEY_SECRET=generate-with-openssl-rand-base64-32
NODE_ENV=development

# Logging
LOG_LEVEL=info

# Features
FEATURE_INGEST_ENABLED=true
```

4. **Set up the database**
```bash
# Generate Prisma client
npm run db:generate

# Run migrations
npm run db:migrate
```

5. **Start development server**
```bash
npm run dev
```

Visit `http://localhost:3000` to view the documentation homepage.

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
│   │   ├── ingest/patents/      # Main ingest endpoint
│   │   ├── health/              # Health check
│   │   └── metrics/             # Metrics API
│   ├── dashboard/               # Metrics dashboard
│   ├── layout.tsx               # Root layout
│   └── page.tsx                 # Homepage / docs
├── lib/                         # Core libraries
│   ├── db.ts                    # Prisma client
│   ├── auth.ts                  # API key authentication
│   ├── schemas.ts               # Zod validation schemas
│   ├── logger.ts                # Pino logging
│   ├── errors.ts                # Error handling
│   └── ingest-service.ts        # Business logic
├── types/                       # TypeScript types
├── prisma/
│   ├── schema.prisma            # Database schema
│   └── migrations/              # Database migrations
├── __tests__/
│   ├── unit/                    # Unit tests
│   ├── integration/             # Integration tests
│   └── setup.ts                 # Test configuration
├── docs/
│   ├── DEPLOYMENT.md            # Deployment guide
│   ├── API.md                   # API documentation
│   └── ...
└── package.json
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

### Health Check
```bash
GET /api/health
Authorization: Bearer <api-key>
```

### Ingest Patents
```bash
POST /api/ingest/patents
Authorization: Bearer <api-key>
Content-Type: application/json

{
  "request_id": "uuid",
  "source": "USPTO",
  "patents": [...]
}
```

### Get Metrics
```bash
GET /api/metrics?hours=24&limit=100
Authorization: Bearer <api-key>
```

### Metrics Dashboard
```
GET /dashboard
```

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

## Roadmap

### Phase 2
- [ ] Async processing for large batches
- [ ] Webhook notifications
- [ ] GraphQL API support
- [ ] Multi-source validation

### Phase 3
- [ ] Data quality scoring
- [ ] NLP preprocessing
- [ ] Duplicate detection ML
- [ ] Advanced analytics

---

## References

- [Next.js Documentation](https://nextjs.org/docs)
- [Prisma Documentation](https://www.prisma.io/docs)
- [Supabase Documentation](https://supabase.com/docs)
- [TypeScript Handbook](https://www.typescriptlang.org/docs)
- [API Documentation](docs/API.md)
- [Deployment Guide](docs/DEPLOYMENT.md)

---

## Support

For issues and questions:
1. Check the [Troubleshooting Guide](docs/DEPLOYMENT.md#troubleshooting)
2. Review [API Documentation](docs/API.md)
3. Check application logs: `vercel logs`
4. Contact support team

---

## License

Proprietary - All rights reserved.

---

## Changelog

### v1.0.0 (2025-01-15)
- Initial release
- Batch ingest endpoint
- API key authentication
- Rate limiting
- Metrics collection
- Health check endpoint
- Dashboard UI
- Comprehensive test suite

---

**Version:** 1.0.0  
**Last Updated:** 2025-01-15  
**Maintained by:** Development Team
