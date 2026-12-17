/**
 * SQL guard: pessimistic, reject-only validation.
 *
 * Rules (plan.md §3.2):
 * - a single statement only (a trailing `;` is allowed)
 * - must start with SELECT or WITH (leading comments are stripped for this check)
 * - reject word-bounded dangerous keywords and file-reading table functions
 *
 * Keywords inside string literals are NOT specially handled: a query such as
 * `SELECT 'drop table x'` is rejected. That pessimism is intentional.
 */

export const FORBIDDEN_KEYWORDS = [
  'ATTACH',
  'DETACH',
  'COPY',
  'EXPORT',
  'IMPORT',
  'INSTALL',
  'LOAD',
  'PRAGMA',
  'SET',
  'CREATE',
  'DROP',
  'ALTER',
  'DELETE',
  'UPDATE',
  'INSERT',
  'CALL',
  'CHECKPOINT',
  'VACUUM',
  'TRUNCATE',
] as const;

export const FORBIDDEN_FUNCTIONS = [
  'read_csv',
  'read_csv_auto',
  'read_json',
  'read_json_auto',
  'read_text',
  'read_blob',
  'parquet_scan',
  'glob',
] as const;

export interface GuardResult {
  ok: boolean;
  reason?: string;
}

function stripLeadingComments(sql: string): string {
  let rest = sql;
  for (;;) {
    const trimmed = rest.trimStart();
    if (trimmed.startsWith('--')) {
      const nl = trimmed.indexOf('\n');
      if (nl === -1) return '';
      rest = trimmed.slice(nl + 1);
      continue;
    }
    if (trimmed.startsWith('/*')) {
      const end = trimmed.indexOf('*/');
      if (end === -1) return '';
      rest = trimmed.slice(end + 2);
      continue;
    }
    return trimmed;
  }
}

export function validateSql(sql: string): GuardResult {
  if (typeof sql !== 'string' || sql.trim() === '') {
    return { ok: false, reason: 'SQL is empty.' };
  }

  // Single statement: drop one trailing semicolon, then forbid any other `;`.
  let body = sql.trim();
  if (body.endsWith(';')) body = body.slice(0, -1).trimEnd();
  if (body.includes(';')) {
    return { ok: false, reason: 'Only a single SQL statement is allowed (found multiple statements).' };
  }

  // Must start with SELECT / WITH after stripping leading comments.
  const head = stripLeadingComments(body);
  if (!/^(SELECT|WITH)\b/i.test(head)) {
    return { ok: false, reason: 'Only SELECT / WITH queries are allowed.' };
  }

  const upper = body.toUpperCase();

  // `httpfs` gives access to remote files / secrets; never needed by user SQL.
  // The trailing `(?:\b|_)` also catches helper names such as httpfs_get(...).
  if (/\bHTTPFS(?:\b|_)/.test(upper)) {
    return { ok: false, reason: 'Blocked: httpfs is not allowed.' };
  }

  for (const kw of FORBIDDEN_KEYWORDS) {
    if (new RegExp(`\\b${kw}\\b`).test(upper)) {
      return { ok: false, reason: `Blocked keyword: ${kw}. Only read-only SELECT queries are allowed.` };
    }
  }

  for (const fn of FORBIDDEN_FUNCTIONS) {
    if (new RegExp(`\\b${fn}\\s*\\(`, 'i').test(body)) {
      return { ok: false, reason: `Blocked function: ${fn}(...). Query the bundled views instead.` };
    }
  }

  return { ok: true };
}
