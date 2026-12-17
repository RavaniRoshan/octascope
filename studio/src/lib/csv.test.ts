import { describe, expect, it } from 'vitest';
import { toCsv } from './csv';

describe('toCsv', () => {
  it('escapes commas, quotes and newlines', () => {
    expect(toCsv(['name', 'value'], [
      { name: 'a,b', value: 'say "hi"\nnext' },
      { name: null, value: 7 },
    ])).toBe('name,value\r\n"a,b","say ""hi""\nnext"\r\n,7');
  });
  it('handles booleans and empty rows', () => {
    expect(toCsv(['a', 'b'], [])).toBe('a,b');
    expect(toCsv(['a'], [{ a: true }])).toBe('a\r\ntrue');
  });
});
