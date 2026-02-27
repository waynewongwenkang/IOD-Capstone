import { getDatasetMetadata } from '../../lib/metadata-service';

describe('Metadata API', () => {
  it('returns metadata with expected shape', () => {
    const res = getDatasetMetadata();
    expect(res).toBeDefined();
    expect(res.success).toBe(true);
    if (res.success) {
      const md = res.data;
      expect(md.source).toBe('PatentView');
      expect(md.timeCoverage).toHaveProperty('start');
      expect(md.timeCoverage).toHaveProperty('end');
      expect(Array.isArray(md.fieldsUsed)).toBe(true);
    }
  });
});
