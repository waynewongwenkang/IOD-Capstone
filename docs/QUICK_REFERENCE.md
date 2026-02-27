# Quick Database Reference

## Common Commands

### Start/Stop Database

```bash
# Docker
docker start capstone-db          # Start container
docker stop capstone-db           # Stop container
docker ps                          # List running containers
docker logs capstone-db            # View container logs

# macOS (Homebrew)
brew services start postgresql@15
brew services stop postgresql@15
brew services restart postgresql@15

# Linux (Ubuntu)
sudo systemctl start postgresql
sudo systemctl stop postgresql
sudo systemctl restart postgresql

# Windows PowerShell
net start postgresql-x64-15
net stop postgresql-x64-15
```

### Prisma Migrations

```bash
# Generate Prisma client (after schema changes)
npx prisma generate

# Apply all pending migrations
npx prisma migrate deploy

# Create a new migration
npx prisma migrate dev --name add_my_model

# See migration status
npx prisma migrate status

# Reset database (DEV ONLY - destroys all data)
npx prisma migrate reset

# Seed database
npx prisma db seed

# Open database UI
npx prisma studio
```

### Database Access

```bash
# Connect to database via psql
psql -h localhost -U postgres -d capstone

# List tables
\dt

# Describe table
\d dataset_metadata

# Query data
SELECT * FROM dataset_metadata;

# Reset connection
\c capstone

# Exit
\q
```

### Testing

```bash
# Run all Story 01 tests
npm test -- --testPathPattern="api-metadata|DatasetIntro"

# Run with coverage
npm test -- --coverage

# Run in watch mode
npm test -- --watch

# Run single test file
npm test -- __tests__/unit/api-metadata.test.ts
```

### Development

```bash
# Start dev server
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Check for errors
npm run lint

# Format code
npx prettier --write .
```

### Debugging

```bash
# Enable Prisma debug logging
DEBUG="prisma:*" npm test

# Enable detailed logs
LOG_LEVEL=debug npm run dev

# View Prisma logs
npx prisma db execute --stdin < migration.sql

# Check database connection
psql -h localhost -U postgres -c "\c capstone"
```

## Troubleshooting Quick Fixes

| Problem | Solution |
|---------|----------|
| "could not connect" | Check PostgreSQL is running: `brew services start postgresql@15` |
| "database does not exist" | Create: `createdb capstone` |
| "relation does not exist" | Run migrations: `npx prisma migrate deploy` |
| Tests failing | Clear mocks: `jest.clearAllMocks()` |
| Port 5432 in use | Change `.env.local` port: `postgresql://...@localhost:5433/...` |
| Old migrations cached | Clear Prisma cache: `rm -rf node_modules/.prisma` |

## Connection Strings

```
Local:     postgresql://postgres:postgres@localhost:5432/capstone
Docker:    postgresql://postgres:postgres@localhost:5432/capstone
Supabase:  postgresql://postgres:PASSWORD@db.XXX.supabase.co:5432/postgres
AWS RDS:   postgresql://admin:PASSWORD@mydb.XXX.rds.amazonaws.com:5432/capstone
```

## File Structure

```
prisma/
├── schema.prisma          ← Defines all models
├── seed.ts               ← Populates sample data
└── migrations/
    ├── 0_init/           ← Initial schema
    └── 1_add_dataset_metadata/  ← DatasetMetadata table
```

## API Endpoint

```
GET /api/data/metadata

Response:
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

## Environment Variables

```env
# Database
DATABASE_URL=postgresql://postgres:postgres@localhost:5432/capstone

# Logging
LOG_LEVEL=debug

# Feature flags
FEATURE_INGEST_ENABLED=true

# API
API_KEY_SECRET=dev-secret-key
NODE_ENV=development
```
