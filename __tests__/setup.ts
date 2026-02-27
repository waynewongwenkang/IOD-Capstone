// Setup file for Jest tests
import dotenv from 'dotenv';

// Load test environment variables
dotenv.config({ path: '.env.test' });

// Mock DATABASE_URL for tests if not set
if (!process.env.DATABASE_URL) {
  process.env.DATABASE_URL =
    'postgresql://test:test@localhost:5432/patent_ingestion_test';
}

// NODE_ENV is read-only in strict TypeScript; Jest sets it automatically
// process.env.NODE_ENV = 'test';
process.env.LOG_LEVEL = 'error';
process.env.FEATURE_INGEST_ENABLED = 'true';

// Mock NextJs server environment
global.Request = global.Request || class Request {};
global.Response = global.Response || class Response {};
global.fetch = global.fetch || jest.fn();
