# MongoDB Setup Guide - Story 01

This guide explains how to set up MongoDB and run the application with NoSQL database.

## Quick Start (Docker - Recommended)

### Option 1: Basic MongoDB (No Auth)

```bash
docker run --name capstone-mongo -p 27017:27017 -d mongo:latest
```

Then update `.env.local`:
```env
DATABASE_URL="mongodb://localhost:27017/capstone"
```

### Option 2: MongoDB with Authentication (Recommended for Dev)

```bash
docker run --name capstone-mongo \
  -p 27017:27017 \
  -e MONGO_INITDB_ROOT_USERNAME=mongo \
  -e MONGO_INITDB_ROOT_PASSWORD=password \
  -d mongo:latest
```

Already configured in `.env.local`:
```env
DATABASE_URL="mongodb://mongo:password@localhost:27017/capstone?authSource=admin"
```

---

## Step 1: Start MongoDB

```bash
# Start the Docker container
docker run --name capstone-mongo \
  -p 27017:27017 \
  -e MONGO_INITDB_ROOT_USERNAME=mongo \
  -e MONGO_INITDB_ROOT_PASSWORD=password \
  -d mongo:latest

# Verify it's running
docker logs capstone-mongo

# Check connection
docker exec capstone-mongo mongosh -u mongo -p password --authenticationDatabase admin --eval "db.adminCommand('ping')"
```

---

## Step 2: Verify Prisma MongoDB Setup

```bash
# Generate Prisma client
npx prisma generate

# Push schema to MongoDB (creates collections)
npx prisma db push

# Verify collections created
docker exec capstone-mongo mongosh -u mongo -p password --authenticationDatabase admin --eval "show collections"
```

---

## Step 3: Seed Database

```bash
# Populate with sample data
npx prisma db seed

# Verify data was inserted
docker exec capstone-mongo mongosh -u mongo -p password --authenticationDatabase admin --eval "db.dataset_metadata.find()"
```

Expected output:
```json
{
  "_id": ObjectId("..."),
  "source": "PatentView",
  "provenance": "United States Patent and Trademark Office",
  "timeCoverageStart": 1976,
  "timeCoverageEnd": 2024,
  "fieldsUsed": ["title", "abstract", "publicationYear"],
  "recordCount": 5000000,
  "createdAt": ISODate("2026-02-07T12:34:56.000Z"),
  "updatedAt": ISODate("2026-02-07T12:34:56.000Z")
}
```

---

## Step 4: Run Tests

```bash
# All tests (including database mocking)
npm test

# Story 01 only
npm test -- --testPathPattern="api-metadata|DatasetIntro"

# Expected: 23 tests passing
```

---

## Step 5: Start Development Server

```bash
npm run dev

# Visit http://localhost:3000/dashboard
# The DatasetIntro component will fetch metadata from MongoDB
```

---

## Verify API Endpoint

```bash
# Test the metadata endpoint
curl http://localhost:3000/api/data/metadata

# Expected response:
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

---

## MongoDB vs PostgreSQL

| Feature | MongoDB | PostgreSQL |
|---------|---------|-----------|
| Schema | Flexible (document) | Rigid (tables) |
| Migrations | No migrations needed | Requires migrations |
| Scaling | Horizontal | Vertical |
| ACID Transactions | Yes (multi-document) | Yes |
| Setup | Simpler for NoSQL | More structured |
| Prisma Support | ✅ Full | ✅ Full |

**For this capstone:** MongoDB with Prisma gives you schema flexibility while maintaining type safety.

---

## Common Commands

### Docker Management

```bash
# Start container
docker start capstone-mongo

# Stop container
docker stop capstone-mongo

# View logs
docker logs capstone-mongo -f

# Remove container
docker rm capstone-mongo

# Connect to MongoDB shell
docker exec -it capstone-mongo mongosh -u mongo -p password --authenticationDatabase admin
```

### Prisma Management

```bash
# View schema in Prisma Studio UI
npx prisma studio

# Reset database (DEV ONLY - destroys all data)
npx prisma db push --force-reset

# Generate TypeScript types
npx prisma generate

# Format schema
npx prisma format
```

### MongoDB Shell (mongosh)

```bash
# Inside docker exec or mongosh connected:

# Show databases
show dbs

# Use capstone database
use capstone

# Show collections
show collections

# View dataset_metadata
db.dataset_metadata.find()

# Find by source
db.dataset_metadata.find({ source: "PatentView" })

# Count records
db.dataset_metadata.countDocuments()

# Insert a document
db.dataset_metadata.insertOne({
  source: "TestSource",
  timeCoverageStart: 2020,
  timeCoverageEnd: 2024,
  fieldsUsed: ["test"],
  recordCount: 100
})

# Delete all documents
db.dataset_metadata.deleteMany({})
```

---

## Troubleshooting

### Connection Error: "ECONNREFUSED 127.0.0.1:27017"

```bash
# Check if MongoDB is running
docker ps | grep capstone-mongo

# If not running, start it
docker start capstone-mongo

# Check logs
docker logs capstone-mongo
```

### Authentication Error: "Unauthorized: not authorized on admin"

Ensure `.env.local` has correct credentials:
```env
DATABASE_URL="mongodb://mongo:password@localhost:27017/capstone?authSource=admin"
```

### Collections Not Created

```bash
# Force create collections
npx prisma db push --force-reset

# Or push without reset
npx prisma db push
```

### Tests Failing with MongoDB

Tests use mocked database, so MongoDB doesn't need to be running for tests. However, to use real MongoDB:

```bash
# Add integration test with real MongoDB running
npm test -- --testPathPattern="integration"
```

---

## Cloud MongoDB Options

If you want to move away from Docker:

### MongoDB Atlas (Recommended - Free Tier)
1. Sign up at [mongodb.com/cloud](https://mongodb.com/cloud/atlas)
2. Create a cluster
3. Get connection string: `mongodb+srv://username:password@cluster.mongodb.net/capstone`
4. Update `.env.local`:
   ```env
   DATABASE_URL="mongodb+srv://username:password@cluster.mongodb.net/capstone"
   ```

### Local MongoDB (macOS)
```bash
brew install mongodb-community
brew services start mongodb-community
# Connection: mongodb://localhost:27017/capstone
```

### Local MongoDB (Ubuntu/Debian)
```bash
sudo apt-get install -y mongodb
sudo systemctl start mongodb
# Connection: mongodb://localhost:27017/capstone
```

---

## Advantages of MongoDB for This Project

✅ **No Schema Enforcement** - Add fields to documents without migrations
✅ **Flexible Validation** - Use Zod for application-level validation
✅ **Document-Oriented** - JSON-like documents map well to JavaScript
✅ **Array Support** - Native support for `fieldsUsed: [...]` arrays
✅ **Horizontal Scalability** - Ready for large-scale patent data
✅ **Prisma Type Safety** - Still get full TypeScript support

---

## Resources

- [Prisma MongoDB Guide](https://www.prisma.io/docs/orm/overview/databases/mongodb)
- [MongoDB Docker Hub](https://hub.docker.com/_/mongo)
- [MongoDB Shell Documentation](https://docs.mongodb.com/mongodb-shell/)
- [MongoDB Atlas Free Tier](https://www.mongodb.com/cloud/atlas/register)

---

## Next Steps

Now that you have MongoDB set up:

1. **Story 02:** Set up async job queue with BullMQ for clustering
2. **Expand Models:** Add TechnologyCluster, Jobs, ProcessingMetrics collections
3. **Scale Data:** Load real patent data from PatentView API
4. **Optimize:** Add indexes for query performance as data grows

Your capstone is now ready for flexible, schema-free data operations! 🚀
