# MongoDB QuickStart - 5 Minutes to Running

## One-Liner Setup (Copy & Paste)

```bash
# 1. Start MongoDB
docker run --name capstone-mongo -p 27017:27017 -e MONGO_INITDB_ROOT_USERNAME=mongo -e MONGO_INITDB_ROOT_PASSWORD=password -d mongo:latest

# 2. Initialize database
npx prisma generate && npx prisma db push && npx prisma db seed

# 3. Run tests
npm test -- --testPathPattern="api-metadata|DatasetIntro"

# 4. Start dev server
npm run dev

# Visit http://localhost:3000/dashboard
```

---

## Step-by-Step

### Step 1: Docker (30 seconds)

```powershell
docker run --name capstone-mongo `
  -p 27017:27017 `
  -e MONGO_INITDB_ROOT_USERNAME=mongo `
  -e MONGO_INITDB_ROOT_PASSWORD=password `
  -d mongo:latest
```

Wait 5 seconds for container to start.

**Verify:** `docker ps` - should show `capstone-mongo`

### Step 2: Initialize (30 seconds)

```bash
npx prisma generate
npx prisma db push
npx prisma db seed
```

**Verify:** `npm test -- --testPathPattern="api-metadata"` - should show ✅ 21 tests passing

### Step 3: Start Dev Server (10 seconds)

```bash
npm run dev
```

**Verify:** Open http://localhost:3000/dashboard

---

## Test API Endpoint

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

---

## Commands Reference

| Command | Purpose | Time |
|---------|---------|------|
| `docker start capstone-mongo` | Start MongoDB | 3s |
| `docker stop capstone-mongo` | Stop MongoDB | 2s |
| `docker logs capstone-mongo` | View MongoDB logs | - |
| `npx prisma generate` | Update types | 5s |
| `npx prisma db push` | Create collections | 2s |
| `npx prisma db seed` | Load sample data | 1s |
| `npm test` | Run all tests | 5s |
| `npm run dev` | Dev server | - |
| `npm test -- --watch` | Watch mode tests | - |

---

## MongoDB Studio (GUI Optional)

```bash
# Open visual database manager in browser
npx prisma studio
# Opens http://localhost:5555
```

---

## Troubleshooting

| Problem | Fix |
|---------|-----|
| "Cannot connect to port 27017" | Run: `docker start capstone-mongo` |
| "Unauthorized auth failed" | Check `.env.local` has correct password |
| "Database not found" | Run: `npx prisma db push` |
| "No data in dashboard" | Run: `npx prisma db seed` |

---

## Environment File Check

Make sure `.env.local` contains:

```env
DATABASE_URL="mongodb://mongo:password@localhost:27017/capstone?authSource=admin"
```

---

## No Database Experience? No Problem!

MongoDB with Prisma is **simpler than SQL**:

- ❌ No migrations to write
- ❌ No schema changes to manage  
- ❌ No version conflicts
- ✅ Create any field anytime
- ✅ Query with JavaScript objects
- ✅ Full TypeScript support

---

## Next: Add Real Data

Once running, you can add data via the API or MongoDB shell:

```bash
# Via MongoDB shell
docker exec capstone-mongo mongosh -u mongo -p password --authenticationDatabase admin capstone

# Then in mongosh:
db.dataset_metadata.find()
db.dataset_metadata.countDocuments()
```

---

## Using in Cloud

Want to move to production MongoDB Atlas:

1. Sign up: https://mongodb.com/cloud/atlas
2. Create cluster
3. Get connection string
4. Update `.env.local`:
   ```
   DATABASE_URL="mongodb+srv://username:password@cluster.mongodb.net/capstone"
   ```
5. Done! ✅

---

📖 Full docs: See `docs/MONGODB_SETUP.md`  
🚀 Ready to code!
