import { describe, expect, it } from 'vitest';
import { caveatsForSql, tablesReferenced } from './caveats';

describe('caveats', () => {
  it('finds referenced tables case-insensitively', () => {
    expect(tablesReferenced('SELECT * FROM Trending_Repos JOIN repos USING (repo_id)')).toEqual(['trending_repos', 'repos']);
  });
  it('returns no caveats for unknown SQL', () => {
    expect(caveatsForSql('SELECT 1')).toEqual([]);
  });
  it('warns about broken monthly columns', () => {
    const c = caveatsForSql('SELECT issues FROM repo_monthly_summary');
    expect(c).toHaveLength(1);
    expect(c[0].notes).toContain('Never use');
  });
  it('exposes trending cutoff', () => {
    const c = caveatsForSql('SELECT * FROM trending_repos')[0];
    expect(c.cutoff).toContain('Top 10');
  });
});
