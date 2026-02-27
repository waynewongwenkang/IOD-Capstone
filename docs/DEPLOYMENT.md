# Production Deployment Guide

## Overview

This guide provides step-by-step instructions for deploying the Patent Ingestion Platform to production on Vercel (frontend) and a backend service (Fly.io, Render, or similar).

## Prerequisites

- Supabase project configured and accessible
- Database migrations applied to production database
- Environment variables properly configured
- GitHub repository with CI/CD pipeline set up
- Vercel account linked to GitHub repository
- Backend hosting provider account (Fly.io, Render, Railway, etc.)

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                      Client Browser                          │
└────────────────────────────┬────────────────────────────────┘
                             │
┌────────────────────────────▼────────────────────────────────┐
│         Vercel (Frontend - Next.js app)                     │
│  - API routes (/api/ingest/patents, /api/health, /api/metrics)
│  - Dashboard UI (/dashboard)                                │
│  - Documentation homepage (/)                               │
└────────────────────────────┬────────────────────────────────┘
                             │
        ┌────────────────────┴────────────────────┐
        │                                         │
┌───────▼──────────┐                  ┌──────────▼─────────┐
│   Supabase       │                  │   Observability    │
│  PostgreSQL      │                  │  - Logs (Pino)     │
│  - patents_raw   │                  │  - Metrics         │
│  - ingest_metrics │                  │  - Tracing         │
│  - error_logs    │                  └────────────────────┘
└──────────────────┘
```

## Step 1: Prepare Supabase Project

### 1.1 Create Project

1. Go to [Supabase Dashboard](https://app.supabase.com)
2. Click "New Project"
3. Configure project settings:
   - Name: `patent-ingestion`
   - Password: Generate strong password (save securely)
   - Region: Choose closest to your users
   - Pricing: Select appropriate tier

### 1.2 Get Connection Details

1. Navigate to **Project Settings** > **Database**
2. Copy connection string:
   - Full connection string (with password)
   - Connection pooling string (Pgbouncer)
3. Save as `DATABASE_URL` in secrets manager

### 1.3 Apply Migrations

```bash
# Option A: Using Supabase CLI
supabase link --project-ref <project-ref>
supabase db push

# Option B: Using Prisma
DATABASE_URL="postgresql://..." npm run db:migrate
```

### 1.4 Enable RLS (Row Level Security)

For future versions with multi-tenant features:

```sql
-- Enable RLS on patents_raw
ALTER TABLE patents_raw ENABLE ROW LEVEL SECURITY;

-- Create policy for API service
CREATE POLICY "Allow service role access"
  ON patents_raw
  FOR ALL
  USING (true)
  WITH CHECK (true);
```

## Step 2: Configure Environment Variables

### 2.1 Production Secrets

Create environment variables in your hosting platform:

```bash
# Database
DATABASE_URL=postgresql://[user]:[password]@[host]:5432/[database]
SUPABASE_SERVICE_ROLE_KEY=[your-service-role-key]

# API Configuration
API_KEY_SECRET=[generate-random-secure-key-32-chars-minimum]
NODE_ENV=production

# Logging
LOG_LEVEL=info

# Feature Flags
FEATURE_INGEST_ENABLED=true

# Next.js
NEXT_PUBLIC_SUPABASE_URL=https://[project].supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=[your-anon-key]
```

### 2.2 Generate Secure API Key

```bash
# Generate a cryptographically secure random key
openssl rand -base64 32
# or
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

### 2.3 Add Secrets to Vercel

```bash
# Using Vercel CLI
vercel env add DATABASE_URL
vercel env add SUPABASE_SERVICE_ROLE_KEY
vercel env add API_KEY_SECRET
# ... add other secrets
```

Or manually in **Vercel Dashboard** > **Settings** > **Environment Variables**

## Step 3: Deploy to Vercel

### 3.1 Connect Repository

1. Go to [Vercel Dashboard](https://vercel.com)
2. Click **Add New** > **Project**
3. Select GitHub repository
4. Configure project:
   - Framework Preset: Next.js
   - Root Directory: `.` (or adjust if needed)
   - Environment Variables: Add from Step 2.2

### 3.2 Configure Build Settings

```
Build Command: npm run build
Output Directory: .next
Install Command: npm ci
```

### 3.3 Deploy

```bash
# Automatic deployment
# Push to main branch triggers production deployment
git push origin main

# Or manual deployment
vercel deploy --prod

# Monitor deployment
vercel logs
```

### 3.4 Verify Deployment

```bash
curl https://your-project.vercel.app/api/health -H "Authorization: Bearer $API_KEY_SECRET"
```

## Step 4: Database Migration Verification

### 4.1 Check Tables

```bash
# Connect to production database
psql postgresql://[user]:[password]@[host]:5432/[database]

# Verify tables
\dt

# Check patents_raw table structure
\d patents_raw

# Verify indexes
\di patents_raw_*
```

### 4.2 Initial Data Load

For initial testing, load sample patent data:

```bash
curl -X POST https://your-project.vercel.app/api/ingest/patents \
  -H "Authorization: Bearer $API_KEY_SECRET" \
  -H "Content-Type: application/json" \
  -d '{
    "request_id": "550e8400-e29b-41d4-a716-446655440000",
    "source": "production-test",
    "patents": [
      {
        "patent_id": "US1234567B2",
        "title": "Example Patent",
        "abstract": "This is an example patent for testing",
        "publication_year": 2023
      }
    ]
  }'
```

## Step 5: Monitoring & Observability

### 5.1 Enable Request Logging

Logs are automatically captured by pino in production.

### 5.2 Set Up Metrics Dashboard

Access the metrics dashboard:

```
https://your-project.vercel.app/dashboard
```

Query parameters:
- `hours=24` (default)
- `source=USPTO` (optional)
- `limit=100` (default, max 1000)

### 5.3 Database Monitoring

Monitor ingest metrics via Supabase SQL Editor:

```sql
-- Recent ingestion activity
SELECT 
  request_id,
  source,
  total_records,
  success_count,
  failure_count,
  latency_ms,
  created_at
FROM ingest_metrics
ORDER BY created_at DESC
LIMIT 50;

-- Error trends
SELECT 
  error_code,
  COUNT(*) as count,
  DATE_TRUNC('hour', created_at) as hour
FROM validation_error_logs
GROUP BY error_code, hour
ORDER BY hour DESC;
```

### 5.4 Set Up Alerts

Configure alerts in Vercel Dashboard:
- Monitor function execution time
- Track error rates
- Monitor database connection pools

## Step 6: Performance Optimization

### 6.1 Connection Pooling

Use Supabase Connection Pooling (Pgbouncer):

```
Database URL with pooling:
postgresql://[user]:[password]@[host]:6543/[database]?schema=public
```

### 6.2 Caching Strategy

- Redis for request caching (optional)
- CDN for static assets (automatic with Vercel)

### 6.3 Rate Limiting

Current implementation uses in-memory rate limiting (100 requests/minute).

For production scalability, upgrade to:
- Redis-backed rate limiting
- Per-API-key rate limits
- Tiered rate limiting by plan

## Step 7: Security Hardening

### 7.1 API Key Rotation

Implement API key rotation strategy:

```bash
# Generate new key
NEW_KEY=$(openssl rand -base64 32)

# Update in Vercel
vercel env add API_KEY_SECRET $NEW_KEY

# Redeploy
vercel deploy --prod

# Notify API consumers to update their keys
```

### 7.2 CORS Configuration

Update CORS settings in `/app/api/ingest/patents/route.ts`:

```typescript
const ALLOWED_ORIGINS = [
  'https://your-domain.com',
  // Add other authorized domains
];

// Add to OPTIONS response
response.headers.set(
  'Access-Control-Allow-Origin',
  ALLOWED_ORIGINS.includes(origin) ? origin : 'null'
);
```

### 7.3 Rate Limiting Enhancement

Upgrade to Redis-backed rate limiting for multi-instance deployment:

```typescript
import { Redis } from '@upstash/redis';

const redis = new Redis({
  url: process.env.UPSTASH_REDIS_REST_URL,
  token: process.env.UPSTASH_REDIS_REST_TOKEN,
});

// Implement rate limiting with Redis
```

## Step 8: Rollback Procedure

### 8.1 Quick Rollback

If critical issues arise after deployment:

```bash
# View deployment history
vercel deployments

# Revert to previous deployment
vercel rollback

# Or redeploy specific commit
vercel deploy --target production [commit-sha]
```

### 8.2 Database Rollback

If migration had issues:

```bash
# List migrations
prisma migrate status

# Rollback last migration
prisma migrate resolve --rolled-back [migration-name]
```

## Step 9: Maintenance & Updates

### 9.1 Dependency Updates

```bash
# Check for updates
npm outdated

# Update packages
npm update

# Run tests
npm test

# Deploy
git push origin main
```

### 9.2 Database Maintenance

Schedule regular tasks:

```bash
# Analyze query performance
ANALYZE patents_raw;

# Vacuum table (cleanup)
VACUUM patents_raw;

# Check index health
SELECT schemaname, tablename, indexname, idx_scan
FROM pg_stat_user_indexes
WHERE relname = 'patents_raw';
```

### 9.3 Log Retention

Archive or delete old logs to manage storage:

```sql
DELETE FROM validation_error_logs
WHERE created_at < NOW() - INTERVAL '90 days';
```

## Troubleshooting

### Issue: 502 Bad Gateway

- Check application logs: `vercel logs -f`
- Verify database connectivity
- Check environment variables are set

### Issue: Rate Limiting Too Aggressive

- Adjust limit in `/lib/auth.ts` (currently 100/minute)
- Consider per-API-key configuration

### Issue: Slow Ingest Response

- Check database connection pooling
- Analyze slow queries: `EXPLAIN ANALYZE`
- Consider implementing async processing for large batches

## Production Checklist

- [ ] Supabase project created and configured
- [ ] Database migrations applied
- [ ] Environment variables configured in Vercel
- [ ] CI/CD pipeline passing all tests
- [ ] Health check endpoint responding
- [ ] API authentication working
- [ ] Sample data ingestion successful
- [ ] Metrics dashboard accessible
- [ ] Monitoring and logging functional
- [ ] Performance baseline established
- [ ] Backup strategy in place
- [ ] Security review completed
- [ ] Documentation updated
- [ ] Team trained on deployment process
- [ ] Feature flag enabled in production

## Support & Escalation

For issues:
1. Check application logs
2. Review database metrics
3. Consult troubleshooting guide
4. Contact Supabase support if database issue
5. Contact Vercel support if deployment issue

## References

- [Vercel Documentation](https://vercel.com/docs)
- [Supabase Documentation](https://supabase.com/docs)
- [Prisma Documentation](https://www.prisma.io/docs)
- [Next.js Deployment](https://nextjs.org/docs/deployment)
