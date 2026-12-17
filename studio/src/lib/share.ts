export interface SharePayload {
  q: string;
  sql?: string;
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunk = 0x8000;
  for (let i = 0; i < bytes.length; i += chunk) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunk));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(s: string): Uint8Array {
  const normalized = s.replace(/-/g, '+').replace(/_/g, '/');
  const padded = normalized + '='.repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

export function encodeShare(payload: SharePayload): string {
  const json = JSON.stringify(payload);
  return bytesToBase64Url(new TextEncoder().encode(json));
}

export function decodeShare(encoded: string): SharePayload | null {
  try {
    const json = new TextDecoder().decode(base64UrlToBytes(encoded.trim()));
    const parsed = JSON.parse(json) as SharePayload;
    if (!parsed || typeof parsed !== 'object' || typeof parsed.q !== 'string') return null;
    return { q: parsed.q, sql: typeof parsed.sql === 'string' ? parsed.sql : undefined };
  } catch {
    return null;
  }
}

export function buildShareHash(payload: SharePayload): string {
  return `#/q/${encodeShare(payload)}`;
}
