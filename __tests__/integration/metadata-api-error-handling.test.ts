/**
 * @file metadata-api-error-handling.test.ts
 * @description Integration tests for metadata API - Error handling, responses
 * @focus Schema validation, error handling, logging
 */

import { getDatasetMetadata } from '@/lib/metadata-service';
import { logger } from '@/lib/logger';

// Mock logger
jest.mock('@/lib/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

describe('Metadata API - Error Handling & Validation', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Success Path', () => {
    it('should return success response on valid request', () => {
      const result = getDatasetMetadata();

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data).toBeDefined();
        expect(result.data.source).toBe('PatentView');
      }
    });

    it('should log successful retrieval', () => {
      getDatasetMetadata();

      expect(logger.info).toHaveBeenCalledWith(
        'metadata_retrieved',
        expect.any(Object)
      );
    });

    it('should include all required metadata fields', () => {
      const result = getDatasetMetadata();

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.source).toBeDefined();
        expect(result.data.timeCoverage).toBeDefined();
        expect(result.data.timeCoverage.start).toBeDefined();
        expect(result.data.timeCoverage.end).toBeDefined();
        expect(result.data.fieldsUsed).toBeDefined();
        expect(Array.isArray(result.data.fieldsUsed)).toBe(true);
      }
    });

    it('should return correct dataset source', () => {
      const result = getDatasetMetadata();

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.source).toBe('PatentView');
      }
    });

    it('should return correct time coverage', () => {
      const result = getDatasetMetadata();

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.timeCoverage.start).toBe(1976);
        expect(result.data.timeCoverage.end).toBe(2024);
        expect(result.data.timeCoverage.end).toBeGreaterThanOrEqual(
          result.data.timeCoverage.start
        );
      }
    });

    it('should include required fields list', () => {
      const result = getDatasetMetadata();

      expect(result.success).toBe(true);
      if (result.success) {
        const requiredFields = ['title', 'abstract', 'publicationYear'];
        expect(result.data.fieldsUsed).toEqual(expect.arrayContaining(requiredFields));
      }
    });

    it('should include provenance information', () => {
      const result = getDatasetMetadata();

      expect(result.success).toBe(true);
      if (result.success) {
        expect(result.data.provenance).toBe('United States Patent and Trademark Office (USPTO)');
      }
    });
  });

  describe('Response Structure', () => {
    it('should always return a structured response', () => {
      const result = getDatasetMetadata();

      expect(result).toHaveProperty('success');
      expect(typeof result.success).toBe('boolean');
    });

    it('should have proper success response structure', () => {
      const result = getDatasetMetadata();

      if (result.success) {
        expect(result).toHaveProperty('data');
        expect(result).not.toHaveProperty('error');
      }
    });

    it('should not expose internal implementation details', () => {
      const result = getDatasetMetadata();

      // Response should never contain sensitive internal info
      const responseStr = JSON.stringify(result);
      expect(responseStr).not.toMatch(/stack/i);
    });
  });

  describe('Logging & Observability', () => {
    it('should log with context data', () => {
      getDatasetMetadata();

      const call = (logger.info as jest.Mock).mock.calls.find(
        (c) => c[0] === 'metadata_retrieved'
      );
      expect(call).toBeDefined();
      expect(call?.[1]).toHaveProperty('source');
      expect(call?.[1]).toHaveProperty('timeSpan');
      expect(call?.[1]).not.toHaveProperty('fieldsCount');
    });

    it('should log timeSpan in correct format', () => {
      getDatasetMetadata();

      const call = (logger.info as jest.Mock).mock.calls.find(
        (c) => c[0] === 'metadata_retrieved'
      );
      expect(call?.[1].timeSpan).toBe('1976-2024');
    });

    it('should log recordCount', () => {
      getDatasetMetadata();

      const call = (logger.info as jest.Mock).mock.calls.find(
        (c) => c[0] === 'metadata_retrieved'
      );
      expect(call?.[1].recordCount).toBe(9_361_444);
    });
  });

  describe('Validation Integration', () => {
    it('should validate metadata against schema', () => {
      const result = getDatasetMetadata();

      expect(result.success).toBe(true);
      if (result.success) {
        // If validation passed, schema parse succeeded
        expect(result.data.source).toBeTruthy();
        expect(result.data.timeCoverage.start).toBeGreaterThan(0);
        expect(result.data.fieldsUsed.length).toBeGreaterThan(0);
      }
    });
  });

  describe('Consistency & Determinism', () => {
    it('should return same metadata on repeated calls', () => {
      const result1 = getDatasetMetadata();
      const result2 = getDatasetMetadata();
      const result3 = getDatasetMetadata();

      if (result1.success && result2.success && result3.success) {
        expect(result1.data).toEqual(result2.data);
        expect(result2.data).toEqual(result3.data);
      }
    });

    it('should handle rapid successive calls', () => {
      const results = Array.from({ length: 10 }, () => getDatasetMetadata());

      expect(results.every((r) => r.success)).toBe(true);
      if (results.every((r) => r.success)) {
        // All should have same data
        const firstData = (results[0] as { success: true; data: unknown }).data;
        expect(results.every((r) => (r as { data: unknown }).data === firstData)).toBe(true);
      }
    });
  });
});
