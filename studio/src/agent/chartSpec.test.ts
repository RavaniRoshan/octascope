import { describe, expect, it } from 'vitest';
import { pickChart } from './chartSpec';

describe('pickChart', () => {
  it('returns table for empty results', () => {
    expect(pickChart([], []).kind).toBe('table');
  });
  it('uses line for date + numeric', () => {
    const spec = pickChart(['month', 'stars'], [{ month: '2025-01-01', stars: 3 }]);
    expect(spec.kind).toBe('line');
    expect(spec.xColumn).toBe('month');
    expect(spec.yColumn).toBe('stars');
  });
  it('uses bar for category + numeric', () => {
    expect(pickChart(['language', 'n'], [{ language: 'Rust', n: 3 }, { language: 'Go', n: 2 }]).kind).toBe('bar');
  });
  it('uses scatter for two numeric columns', () => {
    expect(pickChart(['stars', 'forks'], [{ stars: 1, forks: 2 }, { stars: 3, forks: 4 }]).kind).toBe('scatter');
  });
  it('falls back to table for text only', () => {
    expect(pickChart(['name'], [{ name: 'a' }]).kind).toBe('table');
  });
});
