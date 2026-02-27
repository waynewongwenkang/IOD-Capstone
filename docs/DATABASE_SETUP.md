# Database Setup Guide - Story 01

This guide explains how to set up PostgreSQL and run the database migrations for the capstone project.

## Quick Start (Docker - Recommended)

### Prerequisites
- Docker installed ([https://docs.docker.com/get-docker/](https://docs.docker.com/get-docker/))

### Step 1: Start PostgreSQL Container

```bash
docker run --name capstone-db \
  -e POSTGRES_PASSWORD=postgres \
  -e POSTGRES_DB=capstone \
  -p 5432:5432 \
  -d postgres:15
```

This creates a PostgreSQL 15 container with:
- Database name: `capstone`
- Username: `postgres`
- Password: `postgres`
- Port: `5432` (local machine)

### Step 2: Verify Connection

```bash
# Test the connection (you should have psql installed)
psql -h localhost -U postgres -d capstone -c "\dt"
```

Or verify in Node.js:
```bash
npx prisma db execute --stdin < /dev/null
```

### Step 3: Run Migrations

```bash
# Generate Prisma client
npx prisma generate

# Run all pending migrations
npx prisma migrate deploy
```

### Step 4: Seed Database

```bash
# Populate sample data
npx prisma db seed
```

### Step 5: Verify Setup

```bash
# Check the dataset_metadata table
psql -h localhost -U postgres -d capstone -c "SELECT * FROM dataset_metadata;"
```

You should see:
```
 source |                  provenance                  | timecoveragestart | timecoverageend | fieldsused       | recordcount |           createdat            |           updatedat
--------|----------------------------------------------|-------------------|-----------------|-----------------|-------------|--------------------------------|--------------------------------
 PatentView | United States Patent and Trademark Office  |              1976 |            2024 | {title,...}     |     5000000 | 2026-02-07 12:34:56.123000+00 | 2026-02-07 12:34:56.123000+00
```

---

## Setup with Local PostgreSQL

### macOS (Homebrew)

```bash
# Install PostgreSQL
brew install postgresql@15

# Start PostgreSQL service
brew services start postgresql@15

# Create a database
createdb capstone

# Verify installation
psql -d capstone -c "\dt"
```

### Windows (PostgreSQL Installer)

1. Download from [https://www.postgresql.org/download/windows/](https://www.postgresql.org/download/windows/)
2. Run the installer
3. Note your password when prompted
4. During installation, select port 5432
5. After installation, create a database:

```powershell
# Open PostgreSQL command line
psql -U postgres

# In the psql prompt:
CREATE DATABASE capstone;
```

### Linux (Ubuntu/Debian)

```bash
sudo apt update
sudo apt install postgresql postgresql-contrib

sudo systemctl start postgresql

# Create database
sudo -u postgres createdb capstone
```

---

## Environment Configuration

The `.env.local` file is already configured with:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/capstone"
```

### For Remote Database (Supabase, AWS RDS, etc.)

Update `.env.local`:
```env
DATABASE_URL="postgresql://username:password@host:5432/database_name"
```

---

## Troubleshooting

### Migration Error: "Could not connect to database"

**Cause:** PostgreSQL service not running

**Solution:**
```bash
# macOS
brew services start postgresql@15

# Linux
sudo systemctl start postgresql

# Windows - Start the service from Services app or:
net start postgresql-x64-15
```

### Migration Error: "database 'capstone' does not exist"

```bash
# Create the database
createdb capstone

# Or via psql
psql -U postgres -c "CREATE DATABASE capstone;"
```

### Check If Migrations Applied

```bash
# List applied migrations
npx prisma migrate status
```

### Reset Database (Development Only)

```bash
# ⚠️ WARNING: This deletes all data!
npx prisma migrate reset

# Confirm and re-run migrations + seeding
```

---

## Running Tests

Once the database is set up:

```bash
# Run all tests (including database integration)
npm test

# Run only Story 01 tests
npm test -- --testPathPattern="api-metadata|DatasetIntro"
```

Expected output:
```
PASS __tests__/unit/api-metadata.test.ts (21 tests)
PASS __tests__/unit/DatasetIntro.test.tsx (2 tests)

Test Suites: 2 passed, 2 total
Tests: 23 passed, 23 total
```

---

## Development Server

```bash
# Start the development server
npm run dev

# Visit http://localhost:3000/dashboard
# The DatasetIntro component should display metadata from the database
```

---

## Database Schema

**dataset_metadata** table structure:

| Column | Type | Description |
|--------|------|-------------|
| `id` | UUID | Primary key |
| `source` | VARCHAR(255) | Data source name (e.g., "PatentView") |
| `provenance` | TEXT | Data source attribution |
| `timeCoverageStart` | INT | First year in dataset (e.g., 1976) |
| `timeCoverageEnd` | INT | Last year in dataset (e.g., 2024) |
| `fieldsUsed` | TEXT[] | Array of field names (e.g., ['title', 'abstract', 'publicationYear']) |
| `recordCount` | INT | Total number of records (optional) |
| `createdAt` | TIMESTAMPTZ | Record creation timestamp |
| `updatedAt` | TIMESTAMPTZ | Record update timestamp |

---

## Next Steps

After database setup:

1. **Verify API endpoint works:**
   ```bash
   curl http://localhost:3000/api/data/metadata
   ```
   Should return:
   ```json
   {
     "success": true,
     "data": {
       "source": "PatentView",
       "provenance": "United States Patent and Trademark Office",
       "timeCoverage": { "start": 1976, "end": 2024 },
       "fieldsUsed": ["title", "abstract", "publicationYear"],
       "recordCount": 5000000
     }
   }
   ```

2. **Story 02 Preparation:**
   - Database is ready for ingesting patent data
   - Ready to set up BullMQ for async jobs
   - Can create TechnologyCluster model for clustering results

---

## Useful Commands

```bash
# Open database admin UI (Prisma Studio)
npx prisma studio

# Generate new migration
npx prisma migrate dev --name add_my_model

# Format Prisma schema
npx prisma format

# Check database push (without apply)
npx prisma db push --skip-generate --dry-run
```

---

## Cleanup (If Needed)

**Stop Docker container:**
```bash
docker stop capstone-db
```

**Remove Docker container:**
```bash
docker rm capstone-db
```

**Remove PostgreSQL service (local):**
```bash
# macOS
brew services stop postgresql@15
brew uninstall postgresql@15

# Ubuntu
sudo apt remove postgresql postgresql-contrib
```

---

## Support

If you encounter issues:

1. Check `.env.local` has correct `DATABASE_URL`
2. Verify PostgreSQL is running: `psql -d capstone -c "\dt"`
3. Check migration status: `npx prisma migrate status`
4. Review Prisma logs: Enable debug output with `DEBUG="prisma:*" npm test`
