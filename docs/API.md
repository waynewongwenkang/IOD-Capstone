# Patent Ingestion API Documentation

## Base URL

```
https://your-project.vercel.app/api
```

## Authentication

All API endpoints require authentication via API key in the `Authorization` header.

### Format

```
Authorization: Bearer <api-key>
```

or

```
Authorization: ApiKey <api-key>
```

### Example

```bash
curl -H "Authorization: Bearer your-api-key-here" \
  https://your-project.vercel.app/api/health
```

## Endpoints

### 1. Health Check

Check the health status of the service and database connectivity.

**Endpoint:** `GET /api/health`

**Authentication:** Required

**Response:**

```json
{
  "status": "healthy",
  "timestamp": "2025-01-15T10:30:00.000Z",
  "database": "connected",
  "version": "1.0.0"
}
```

**Status Codes:**
- `200 OK` - Service is healthy and connected to database
- `503 Service Unavailable` - Database connection failed

---

### 2. Ingest Patents (Batch)

Batch ingest patent records into the raw table for processing.

**Endpoint:** `POST /api/ingest/patents`

**Authentication:** Required

**Rate Limiting:** 100 requests per minute per API key

**Request Body:**

```json
{
  "request_id": "550e8400-e29b-41d4-a716-446655440000",
  "source": "USPTO",
  "upsert": false,
  "patents": [
    {
      "patent_id": "US1234567B2",
      "title": "Method and Apparatus for Example",
      "abstract": "A detailed abstract describing the patent...",
      "publication_year": 2023,
      "assignees": ["Company A Inc."],
      "inventors": ["John Doe", "Jane Smith"]
    },
    {
      "patent_id": "US2234567B2",
      "title": "Another Patent Title",
      "abstract": "Another detailed abstract...",
      "publication_year": 2022,
      "inventors": ["Robert Johnson"]
    }
  ]
}
```

**Request Parameters:**

| Field | Type | Required | Description |
|-------|------|----------|-------------|
| `request_id` | UUID | Yes | Unique request identifier for tracing |
| `source` | string | Yes | Source identifier (e.g., "USPTO", "WIPO") |
| `patents` | array | Yes | Array of patent records (1-1000 items) |
| `upsert` | boolean | No | If true, updates duplicate patent_ids; if false, rejects duplicates (default: false) |

**Patent Record Fields:**

| Field | Type | Required | Constraints |
|-------|------|----------|-------------|
| `patent_id` | string | Yes | Max 255 chars; Must be unique unless upsert=true |
| `title` | string | Yes | 1-2000 characters |
| `abstract` | string | Yes | 1-10000 characters |
| `publication_year` | integer | Yes | 1790 to current year |
| `assignees` | array | No | Array of company/assignee names |
| `inventors` | array | No | Array of inventor names |

**Response Success (200):**

```json
{
  "success": true,
  "request_id": "550e8400-e29b-41d4-a716-446655440000",
  "ingested": 100,
  "failed": 0,
  "duplicates": 0,
  "latencyMs": 1234,
  "errors": [],
  "timestamp": "2025-01-15T10:30:00.000Z"
}
```

**Response Partial Success (207):**

```json
{
  "success": false,
  "request_id": "550e8400-e29b-41d4-a716-446655440000",
  "ingested": 98,
  "failed": 2,
  "duplicates": 0,
  "latencyMs": 1450,
  "errors": [
    {
      "patent_id": "US9999999B2",
      "error_code": "VALIDATION_ERROR_TOO_SMALL",
      "message": "abstract must be at least 1 characters long",
      "path": ["abstract"]
    },
    {
      "patent_id": "US8888888B2",
      "error_code": "DUPLICATE_PATENT_ID",
      "message": "Patent ID 'US8888888B2' already exists"
    }
  ],
  "timestamp": "2025-01-15T10:30:00.000Z"
}
```

**Status Codes:**

| Code | Meaning | Description |
|------|---------|-------------|
| 200 | OK | All records ingested successfully |
| 207 | Multi-Status | Some records failed validation or duplicate check |
| 400 | Bad Request | Invalid request format or validation errors |
| 401 | Unauthorized | Missing or invalid API key |
| 429 | Too Many Requests | Rate limit exceeded (retry after header provided) |
| 500 | Internal Server Error | Database or processing error |
| 503 | Service Unavailable | Feature disabled or service unavailable |

**Error Codes:**

| Code | Description |
|------|-------------|
| `UNAUTHORIZED` | Missing or invalid API key |
| `RATE_LIMITED` | Too many requests |
| `BAD_REQUEST` | Invalid request format |
| `VALIDATION_ERROR_*` | Schema validation failure (e.g., TOO_SMALL, INVALID) |
| `DUPLICATE_PATENT_ID` | Patent ID already exists (when upsert=false) |
| `DB_ERROR` | Database insertion error |
| `INTERNAL_SERVER_ERROR` | Server error |
| `FEATURE_DISABLED` | Ingestion feature disabled |

---

### 3. Get Metrics

Retrieve ingestion metrics for monitoring.

**Endpoint:** `GET /api/metrics`

**Authentication:** Required

**Query Parameters:**

| Parameter | Type | Default | Max | Description |
|-----------|------|---------|-----|-------------|
| `hours` | integer | 24 | 720 | Hours to look back |
| `source` | string | - | - | Filter by source |
| `limit` | integer | 100 | 1000 | Max records to return |

**Response:**

```json
[
  {
    "id": "550e8400-e29b-41d4-a716-446655440000",
    "requestId": "550e8400-e29b-41d4-a716-446655440001",
    "source": "USPTO",
    "totalRecords": 100,
    "successCount": 98,
    "failureCount": 2,
    "latencyMs": 1234,
    "createdAt": "2025-01-15T10:30:00.000Z"
  },
  {
    "id": "550e8400-e29b-41d4-a716-446655440002",
    "requestId": "550e8400-e29b-41d4-a716-446655440003",
    "source": "WIPO",
    "totalRecords": 50,
    "successCount": 50,
    "failureCount": 0,
    "latencyMs": 856,
    "createdAt": "2025-01-15T10:15:00.000Z"
  }
]
```

**Status Codes:**
- `200 OK` - Successfully retrieved metrics
- `401 Unauthorized` - Invalid API key
- `500 Internal Server Error` - Database error

---

## Examples

### Example 1: Ingest Single Patent

```bash
curl -X POST https://your-project.vercel.app/api/ingest/patents \
  -H "Authorization: Bearer your-api-key" \
  -H "Content-Type: application/json" \
  -d '{
    "request_id": "550e8400-e29b-41d4-a716-446655440000",
    "source": "USPTO",
    "patents": [
      {
        "patent_id": "US1234567B2",
        "title": "Improved Method",
        "abstract": "A method for improving the process...",
        "publication_year": 2023
      }
    ]
  }'
```

### Example 2: Batch Ingest with Error Handling

```bash
#!/bin/bash

API_KEY="your-api-key"
API_URL="https://your-project.vercel.app/api/ingest/patents"

response=$(curl -s -X POST $API_URL \
  -H "Authorization: Bearer $API_KEY" \
  -H "Content-Type: application/json" \
  -d @patents.json)

# Parse response
ingested=$(echo $response | jq '.ingested')
failed=$(echo $response | jq '.failed')
errors=$(echo $response | jq '.errors')

if [ $failed -eq 0 ]; then
  echo "✓ Successfully ingested $ingested patents"
else
  echo "⚠ Ingested $ingested, failed $failed"
  echo "Errors:"
  echo $errors | jq '.'
fi
```

### Example 3: Monitoring with Metrics

```bash
#!/bin/bash

API_KEY="your-api-key"
METRICS_URL="https://your-project.vercel.app/api/metrics"

# Get last 24 hours of metrics
curl -s "$METRICS_URL?hours=24&limit=50" \
  -H "Authorization: Bearer $API_KEY" | jq '.[] | {
    source,
    timestamp: .createdAt,
    success: .successCount,
    failed: .failureCount,
    latency: .latencyMs
  }'
```

---

## Rate Limiting

Rate limiting is applied per API key:

- **Limit:** 100 requests per minute
- **Header:** `Retry-After` contains seconds to wait
- **Status:** Returns `429 Too Many Requests`

```
HTTP/1.1 429 Too Many Requests
Retry-After: 45

{
  "success": false,
  "error": {
    "code": "RATE_LIMITED",
    "message": "Too many requests. Please try again later."
  }
}
```

---

## Error Handling

Always check the response status code:

```typescript
async function ingestPatents(patents: Patent[]): Promise<void> {
  const response = await fetch('/api/ingest/patents', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${apiKey}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify({
      request_id: generateUUID(),
      source: 'my-app',
      patents,
    }),
  });

  // Handle response
  if (response.status === 200) {
    console.log('All records ingested successfully');
  } else if (response.status === 207) {
    const data = await response.json();
    console.warn(`Partial success: ${data.ingested} ingested, ${data.failed} failed`);
    console.error('Errors:', data.errors);
  } else if (response.status === 401) {
    console.error('Authentication failed');
  } else if (response.status === 429) {
    console.error('Rate limited');
  } else {
    console.error('Server error');
  }
}
```

---

## Best Practices

### 1. Request IDs

Always use unique UUIDs for request tracing:

```typescript
import { v4 as uuidv4 } from 'uuid';

const requestId = uuidv4();
```

### 2. Batch Size

Optimal batch size is 100-500 records. Adjust based on network conditions:

- Smaller batches: Lower risk of timeout, faster response
- Larger batches: More efficient throughput

### 3. Retry Logic

Implement exponential backoff for transient failures:

```typescript
async function ingestWithRetry(
  patents: Patent[],
  maxRetries: number = 3
): Promise<void> {
  let lastError;
  for (let i = 0; i < maxRetries; i++) {
    try {
      const response = await fetch('/api/ingest/patents', { /* ... */ });
      if (response.ok || response.status === 207) return;
      if (response.status === 429) {
        const retryAfter = response.headers.get('Retry-After') || '60';
        await new Promise(r => setTimeout(r, parseInt(retryAfter) * 1000));
      }
    } catch (error) {
      lastError = error;
      await new Promise(r => setTimeout(r, Math.pow(2, i) * 1000));
    }
  }
  throw lastError;
}
```

### 4. Duplicate Handling

Choose the appropriate strategy:

- **upsert=false**: Recommended for first-time ingestion
- **upsert=true**: Recommended for updates or reingestion

### 5. Monitoring

Regularly check metrics to ensure healthy ingestion:

```bash
# Monitor success rate
curl -s "https://api.example.com/api/metrics?hours=1" \
  -H "Authorization: Bearer $API_KEY" | \
  jq 'map(.successCount / .totalRecords * 100) | add / length'
```

---

## Changelog

### Version 1.0.0
- Initial release
- Batch ingest endpoint
- Health check endpoint
- Metrics API
- API key authentication
- Rate limiting
- Request validation
- Duplicate detection
