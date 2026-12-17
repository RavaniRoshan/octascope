import { describe, expect, it } from 'vitest';
import { buildShareHash, decodeShare, encodeShare } from './share';

describe('share links', () => {
  it('round-trips a question with unicode and SQL', () => {
    const payload = { q: 'Which repos trended in JavaScript? 🎯', sql: "SELECT * FROM repos WHERE primary_language = 'JavaScript'" };
    expect(decodeShare(encodeShare(payload))).toEqual(payload);
  });
  it('round-trips without SQL', () => {
    expect(decodeShare(encodeShare({ q: 'hello' }))).toEqual({ q: 'hello' });
  });
  it('uses base64url characters only', () => {
    expect(encodeShare({ q: 'a?b&c=✓' })).toMatch(/^[A-Za-z0-9_-]+$/);
  });
  it('builds a hash route', () => {
    expect(buildShareHash({ q: 'x' })).toMatch(/^#\/q\/[A-Za-z0-9_-]+$/);
  });
  it('returns null for garbage', () => {
    expect(decodeShare('%%%')).toBeNull();
    expect(decodeShare(btoa('{}'))).toBeNull();
  });
});
