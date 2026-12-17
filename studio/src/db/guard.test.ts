import { describe, expect, it } from 'vitest';
import { validateSql } from './guard';

const good = [
  'SELECT 1',
  'select count(*) from repos',
  'WITH t AS (SELECT 1 AS x) SELECT * FROM t',
  'SELECT repo_name FROM repos WHERE stars > 100;',
  'SELECT * FROM (SELECT 1) s LIMIT 10',
  'SELECT count(*) FROM repo_monthly_summary WHERE CAST(month AS DATE) >= DATE \'2025-01-01\'',
  'SELECT * FROM trending_repos ORDER BY total_score DESC LIMIT 10',
  'SELECT 1 -- harmless comment\n',
];

const bad = [
  ['multi-statement', 'SELECT 1; SELECT 2'],
  ['DDL', 'CREATE TABLE x (id INT)'],
  ['DROP', 'DROP TABLE repos'],
  ['ALTER', 'ALTER TABLE repos ADD COLUMN x INT'],
  ['DELETE', 'DELETE FROM repos'],
  ['UPDATE', 'UPDATE repos SET stars = 0'],
  ['INSERT', 'INSERT INTO repos VALUES (1)'],
  ['ATTACH', "ATTACH 'file.db' AS x"],
  ['DETACH', 'DETACH x'],
  ['COPY', "COPY repos TO 'x.csv'"],
  ['EXPORT', 'EXPORT DATABASE TO \'x\''],
  ['IMPORT', 'IMPORT DATABASE FROM \'x\''],
  ['INSTALL', 'INSTALL httpfs'],
  ['LOAD', 'LOAD httpfs'],
  ['PRAGMA', 'PRAGMA database_list'],
  ['SET', 'SET threads=1'],
  ['CALL', 'CALL pragma_version()'],
  ['VACUUM', 'VACUUM'],
  ['TRUNCATE', 'TRUNCATE repos'],
  ['CHECKPOINT', 'CHECKPOINT'],
  ['read_csv', "SELECT * FROM read_csv('http://evil/x.csv')"],
  ['read_json', "SELECT * FROM read_json('x.json')"],
  ['read_text', "SELECT * FROM read_text('x.txt')"],
  ['read_blob', "SELECT * FROM read_blob('x.bin')"],
  ['parquet_scan', "SELECT * FROM parquet_scan('x.parquet')"],
  ['glob', "SELECT * FROM glob('*')"],
  ['httpfs', 'SELECT httpfs_get(\'x\')'],
  ['leading comment DDL', '-- hi\nDROP TABLE repos'],
  ['block comment DDL', '/* hi */ DELETE FROM repos'],
  ['empty', '   '],
  ['keyword inside string (pessimistic)', "SELECT 'drop table x' AS literal"],
];

describe('validateSql', () => {
  it.each(good)('allows %s', (sql) => {
    expect(validateSql(sql).ok, sql).toBe(true);
  });
  it.each(bad)('rejects %s', (_label, sql) => {
    expect(validateSql(sql).ok, sql).toBe(false);
  });
});
