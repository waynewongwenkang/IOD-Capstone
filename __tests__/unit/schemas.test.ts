import { describe, it, expect } from '@jest/globals';
import {
  PatentRecordSchema,
  IngestRequestSchema,
  ValidationErrorSchema,
} from '@/lib/schemas';
import { ZodError } from 'zod';

describe('Schema Validation', () => {
  describe('PatentRecordSchema', () => {
    it('should validate a valid patent record', () => {
      const patent = {
        patent_id: 'US1234567B2',
        title: 'Sample Patent Title',
        abstract: 'This is a sample abstract of the patent',
        publication_year: 2023,
      };

      const result = PatentRecordSchema.parse(patent);
      expect(result).toBeDefined();
      expect(result.patent_id).toBe('US1234567B2');
      expect(result.assignees).toEqual([]);
    });

    it('should fail on missing patent_id', () => {
      const patent = {
        title: 'Sample Patent Title',
        abstract: 'This is a sample abstract',
        publication_year: 2023,
      };

      expect(() => PatentRecordSchema.parse(patent)).toThrow(ZodError);
    });

    it('should fail on missing title', () => {
      const patent = {
        patent_id: 'US1234567B2',
        abstract: 'This is a sample abstract',
        publication_year: 2023,
      };

      expect(() => PatentRecordSchema.parse(patent)).toThrow(ZodError);
    });

    it('should fail on missing abstract', () => {
      const patent = {
        patent_id: 'US1234567B2',
        title: 'Sample Patent Title',
        publication_year: 2023,
      };

      expect(() => PatentRecordSchema.parse(patent)).toThrow(ZodError);
    });

    it('should fail on invalid publication_year', () => {
      const patent = {
        patent_id: 'US1234567B2',
        title: 'Sample Patent Title',
        abstract: 'This is a sample abstract',
        publication_year: 1700,
      };

      expect(() => PatentRecordSchema.parse(patent)).toThrow(ZodError);
    });

    it('should fail on future publication_year', () => {
      const futureYear = new Date().getFullYear() + 5;
      const patent = {
        patent_id: 'US1234567B2',
        title: 'Sample Patent Title',
        abstract: 'This is a sample abstract',
        publication_year: futureYear,
      };

      expect(() => PatentRecordSchema.parse(patent)).toThrow(ZodError);
    });

    it('should accept optional fields', () => {
      const patent = {
        patent_id: 'US1234567B2',
        title: 'Sample Patent Title',
        abstract: 'This is a sample abstract',
        publication_year: 2023,
        assignees: ['Company A', 'Company B'],
        inventors: ['John Doe', 'Jane Smith'],
      };

      const result = PatentRecordSchema.parse(patent);
      expect(result.assignees).toEqual(['Company A', 'Company B']);
      expect(result.inventors).toEqual(['John Doe', 'Jane Smith']);
    });
  });

  describe('IngestRequestSchema', () => {
    const validPatents = [
      {
        patent_id: 'US1234567B2',
        title: 'Patent 1',
        abstract: 'Abstract 1',
        publication_year: 2023,
      },
      {
        patent_id: 'US2234567B2',
        title: 'Patent 2',
        abstract: 'Abstract 2',
        publication_year: 2022,
      },
    ];

    it('should validate a valid ingest request', () => {
      const request = {
        request_id: '550e8400-e29b-41d4-a716-446655440000',
        source: 'USPTO',
        patents: validPatents,
      };

      const result = IngestRequestSchema.parse(request);
      expect(result).toBeDefined();
      expect(result.upsert).toBe(false);
    });

    it('should fail on invalid request_id', () => {
      const request = {
        request_id: 'not-a-uuid',
        source: 'USPTO',
        patents: validPatents,
      };

      expect(() => IngestRequestSchema.parse(request)).toThrow(ZodError);
    });

    it('should fail on empty patents array', () => {
      const request = {
        request_id: '550e8400-e29b-41d4-a716-446655440000',
        source: 'USPTO',
        patents: [],
      };

      expect(() => IngestRequestSchema.parse(request)).toThrow(ZodError);
    });

    it('should fail on patents array exceeding limit', () => {
      const patents = Array.from({ length: 1001 }, (_, i) => ({
        patent_id: `US${i}B2`,
        title: `Patent ${i}`,
        abstract: `Abstract ${i}`,
        publication_year: 2023,
      }));

      const request = {
        request_id: '550e8400-e29b-41d4-a716-446655440000',
        source: 'USPTO',
        patents,
      };

      expect(() => IngestRequestSchema.parse(request)).toThrow(ZodError);
    });

    it('should accept upsert parameter', () => {
      const request = {
        request_id: '550e8400-e29b-41d4-a716-446655440000',
        source: 'USPTO',
        patents: validPatents,
        upsert: true,
      };

      const result = IngestRequestSchema.parse(request);
      expect(result.upsert).toBe(true);
    });
  });

  describe('ValidationErrorSchema', () => {
    it('should validate a valid error object', () => {
      const error = {
        patent_id: 'US1234567B2',
        error_code: 'VALIDATION_ERROR',
        message: 'Patent ID is invalid',
      };

      const result = ValidationErrorSchema.parse(error);
      expect(result).toBeDefined();
      expect(result.error_code).toBe('VALIDATION_ERROR');
    });

    it('should accept optional fields', () => {
      const error = {
        error_code: 'VALIDATION_ERROR',
        message: 'Validation failed',
      };

      const result = ValidationErrorSchema.parse(error);
      expect(result).toBeDefined();
    });
  });
});
