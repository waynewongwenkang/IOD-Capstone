/**
 * @file api-metadata.test.ts
 * @description Unit tests for getDatasetMetadata() — static metadata service (Story 01)
 * @focus Return shape, field values, logging, schema validation
 */

import { getDatasetMetadata } from '@/lib/metadata-service';
import { DatasetMetadataSchema } from '@/lib/schemas';
import { logger } from '@/lib/logger';

// Mock logger to verify logging calls
jest.mock('@/lib/logger', () => ({
  logger: {
    info: jest.fn(),
    warn: jest.fn(),
    error: jest.fn(),
  },
}));

describe('getDatasetMetadata() - Static Metadata', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return success response with PatentView metadata', () => {
    const result = getDatasetMetadata();

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.source).toBe('PatentView');
    }
  });

  it('should return correct time coverage (1976–2025)', () => {
    const result = getDatasetMetadata();

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.timeCoverage.start).toBe(1976);
      expect(result.data.timeCoverage.end).toBe(2025);
    }
  });

  it('should include required fieldsUsed list', () => {
    const result = getDatasetMetadata();

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.fieldsUsed).toEqual(
        expect.arrayContaining(['title', 'abstract', 'publicationYear'])
      );
    }
  });

  it('should include recordCount of 9,361,444', () => {
    const result = getDatasetMetadata();

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.recordCount).toBe(9_361_444);
    }
  });

  it('should have all required fields in metadata', () => {
    const result = getDatasetMetadata();

    expect(result.success).toBe(true);
    if (result.success) {
      expect(result.data.source).toBeDefined();
      expect(result.data.timeCoverage).toBeDefined();
      expect(result.data.timeCoverage.start).toBeDefined();
      expect(result.data.timeCoverage.end).toBeDefined();
      expect(result.data.fieldsUsed).toBeDefined();
      expect(Array.isArray(result.data.fieldsUsed)).toBe(true);
      expect(result.data.fieldsUsed.length).toBeGreaterThan(0);
    }
  });

  it('should log metadata_retrieved with source and timeSpan', () => {
    getDatasetMetadata();

    expect(logger.info).toHaveBeenCalledWith(
      'metadata_retrieved',
      expect.objectContaining({
        source: 'PatentView',
        timeSpan: '1976-2025',
        recordCount: 9_361_444,
      })
    );
  });

  it('should validate metadata against DatasetMetadataSchema', () => {
    const result = getDatasetMetadata();

    expect(result.success).toBe(true);
    if (result.success) {
      expect(() => DatasetMetadataSchema.parse(result.data)).not.toThrow();
    }
  });

  it('should return identical results on repeated calls', () => {
    const r1 = getDatasetMetadata();
    const r2 = getDatasetMetadata();

    expect(r1).toEqual(r2);
  });
});

describe('DatasetMetadataSchema - Validation', () => {
  it('should accept valid metadata', () => {
    const validMetadata = {
      source: 'PatentView',
      provenance: 'United States Patent and Trademark Office',
      timeCoverage: { start: 1976, end: 2025 },
      fieldsUsed: ['title', 'abstract', 'publicationYear'],
      recordCount: 1000000,
    };

    expect(() => DatasetMetadataSchema.parse(validMetadata)).not.toThrow();
  });

  it('should reject empty source', () => {
    const invalidMetadata = {
      source: '',
      timeCoverage: { start: 1976, end: 2024 },
      fieldsUsed: ['title'],
    };

    expect(() => DatasetMetadataSchema.parse(invalidMetadata)).toThrow();
  });

  it('should reject missing timeCoverage', () => {
    const invalidMetadata = {
      source: 'PatentView',
      fieldsUsed: ['title'],
    };

    expect(() => DatasetMetadataSchema.parse(invalidMetadata)).toThrow();
  });

  it('should reject empty fieldsUsed', () => {
    const invalidMetadata = {
      source: 'PatentView',
      timeCoverage: { start: 1976, end: 2024 },
      fieldsUsed: [],
    };

    expect(() => DatasetMetadataSchema.parse(invalidMetadata)).toThrow();
  });

  it('should reject negative recordCount', () => {
    const invalidMetadata = {
      source: 'PatentView',
      timeCoverage: { start: 1976, end: 2024 },
      fieldsUsed: ['title'],
      recordCount: -100,
    };

    expect(() => DatasetMetadataSchema.parse(invalidMetadata)).toThrow();
  });

  it('should reject non-integer recordCount', () => {
    const invalidMetadata = {
      source: 'PatentView',
      timeCoverage: { start: 1976, end: 2024 },
      fieldsUsed: ['title'],
      recordCount: 123.456,
    };

    expect(() => DatasetMetadataSchema.parse(invalidMetadata)).toThrow();
  });

  it('should reject invalid year in timeCoverage', () => {
    const invalidMetadata = {
      source: 'PatentView',
      timeCoverage: { start: 1500, end: 2024 }, // 1500 is before 1790
      fieldsUsed: ['title'],
    };

    expect(() => DatasetMetadataSchema.parse(invalidMetadata)).toThrow();
  });

  it('should allow optional provenance to be omitted', () => {
    const metadataWithoutProvenance = {
      source: 'PatentView',
      timeCoverage: { start: 1976, end: 2024 },
      fieldsUsed: ['title'],
    };

    expect(() => DatasetMetadataSchema.parse(metadataWithoutProvenance)).not.toThrow();
  });

  it('should allow optional recordCount to be omitted', () => {
    const metadataWithoutRecordCount = {
      source: 'PatentView',
      timeCoverage: { start: 1976, end: 2024 },
      fieldsUsed: ['title'],
    };

    expect(() => DatasetMetadataSchema.parse(metadataWithoutRecordCount)).not.toThrow();
  });
});

describe('DatasetMetadataSchema - Edge Cases', () => {
  it('should accept source at max length (255 chars)', () => {
    const longSource = 'A'.repeat(255);
    const metadata = {
      source: longSource,
      timeCoverage: { start: 1976, end: 2024 },
      fieldsUsed: ['title'],
    };

    expect(() => DatasetMetadataSchema.parse(metadata)).not.toThrow();
  });

  it('should reject source over max length (>255 chars)', () => {
    const tooLongSource = 'A'.repeat(256);
    const metadata = {
      source: tooLongSource,
      timeCoverage: { start: 1976, end: 2024 },
      fieldsUsed: ['title'],
    };

    expect(() => DatasetMetadataSchema.parse(metadata)).toThrow();
  });

  it('should accept maximum 10 fields', () => {
    const metadata = {
      source: 'PatentView',
      timeCoverage: { start: 1976, end: 2024 },
      fieldsUsed: [
        'title',
        'abstract',
        'publicationYear',
        'assignees',
        'inventors',
        'citations',
        'applicant',
        'examiner',
        'category',
        'status',
      ],
    };

    expect(() => DatasetMetadataSchema.parse(metadata)).not.toThrow();
  });

  it('should reject more than 10 fields', () => {
    const metadata = {
      source: 'PatentView',
      timeCoverage: { start: 1976, end: 2024 },
      fieldsUsed: [
        'title',
        'abstract',
        'publicationYear',
        'assignees',
        'inventors',
        'citations',
        'applicant',
        'examiner',
        'category',
        'status',
        'claims', // 11th field
      ],
    };

    expect(() => DatasetMetadataSchema.parse(metadata)).toThrow();
  });

  it('should handle zero recordCount', () => {
    const metadata = {
      source: 'PatentView',
      timeCoverage: { start: 1976, end: 2024 },
      fieldsUsed: ['title'],
      recordCount: 0,
    };

    expect(() => DatasetMetadataSchema.parse(metadata)).not.toThrow();
  });

  it('should accept very large recordCount', () => {
    const metadata = {
      source: 'PatentView',
      timeCoverage: { start: 1976, end: 2024 },
      fieldsUsed: ['title'],
      recordCount: 10000000000, // 10 billion
    };

    expect(() => DatasetMetadataSchema.parse(metadata)).not.toThrow();
  });
});
