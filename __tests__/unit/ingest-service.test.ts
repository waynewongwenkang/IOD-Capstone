import { describe, it, expect } from '@jest/globals';
import { validateBatch } from '@/lib/ingest-service';

describe('Ingest Service', () => {
  describe('validateBatch', () => {
    it('should validate a batch of valid record', () => {
      const records = [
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

      const { valid, invalid } = validateBatch(records);
      expect(valid).toHaveLength(2);
      expect(invalid).toHaveLength(0);
    });

    it('should identify invalid records', () => {
      const records = [
        {
          patent_id: 'US1234567B2',
          title: 'Patent 1',
          abstract: 'Abstract 1',
          publication_year: 2023,
        },
        {
          patent_id: 'US2234567B2',
          title: 'Patent 2',
          publication_year: 2022,
          // Missing abstract
        },
        {
          patent_id: 'US3234567B2',
          title: 'Patent 3',
          abstract: 'Abstract 3',
          publication_year: 1700,
          // Invalid year
        },
      ];

      const { valid, invalid } = validateBatch(records);
      expect(valid).toHaveLength(1);
      expect(invalid).toHaveLength(2);
    });

    it('should return empty valid array when all records are invalid', () => {
      const records = [
        {
          // Missing patent_id
          title: 'Patent 1',
          abstract: 'Abstract 1',
          publication_year: 2023,
        },
        {
          // All fields missing
        },
      ];

      const { valid, invalid } = validateBatch(records);
      expect(valid).toHaveLength(0);
      expect(invalid).toHaveLength(2);
    });

    it('should preserve patent_id in invalid records', () => {
      const records = [
        {
          patent_id: 'US_INVALID_001',
          title: 'Patent 1',
          abstract: 'Abstract 1',
          publication_year: 1700,
        },
      ];

      const { invalid } = validateBatch(records);
      expect(invalid[0].patent_id).toBe('US_INVALID_001');
    });

    it('should handle optional fields correctly', () => {
      const records = [
        {
          patent_id: 'US1234567B2',
          title: 'Patent 1',
          abstract: 'Abstract 1',
          publication_year: 2023,
          assignees: ['Company A'],
          inventors: ['John Doe'],
        },
        {
          patent_id: 'US2234567B2',
          title: 'Patent 2',
          abstract: 'Abstract 2',
          publication_year: 2022,
          // No assignees or inventors
        },
      ];

      const { valid } = validateBatch(records);
      expect(valid).toHaveLength(2);
      expect(valid[0].assignees).toEqual(['Company A']);
      expect(valid[1].assignees).toEqual([]);
    });

    it('should validate large batches', () => {
      const records = Array.from({ length: 500 }, (_, i) => ({
        patent_id: `US${i}B2`,
        title: `Patent ${i}`,
        abstract: `Abstract ${i}`,
        publication_year: 2023,
      }));

      const { valid, invalid } = validateBatch(records);
      expect(valid).toHaveLength(500);
      expect(invalid).toHaveLength(0);
    });
  });
});
