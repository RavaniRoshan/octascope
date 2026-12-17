/** Deterministic chart selection (plan.md §3.2). No heuristics beyond shape. */

export type ChartKind = 'line' | 'bar' | 'scatter' | 'table';

export interface ChartSpec {
  kind: ChartKind;
  xColumn?: string;
  yColumn?: string;
  labelColumn?: string;
}

type Cell = unknown;

function isDateColumnName(name: string): boolean {
  return /^(dt|date|day|month|time|timestamp|record_time)$/i.test(name) || /(_at|_date|_time)$/i.test(name);
}

function looksISODate(v: unknown): boolean {
  if (v instanceof Date) return true;
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v);
}

function columnKinds(columns: string[], rows: Record<string, Cell>[]): Map<string, 'date' | 'number' | 'category'> {
  const sample = rows.slice(0, 50);
  const kinds = new Map<string, 'date' | 'number' | 'category'>();
  for (const col of columns) {
    const values = sample.map((r) => r[col]).filter((v) => v !== null && v !== undefined && v !== '');
    if (values.length === 0) {
      kinds.set(col, 'category');
      continue;
    }
    if (values.every((v) => typeof v === 'number' && Number.isFinite(v))) {
      kinds.set(col, 'number');
      continue;
    }
    if (isDateColumnName(col) || values.every(looksISODate)) {
      kinds.set(col, 'date');
      continue;
    }
    kinds.set(col, 'category');
  }
  return kinds;
}

export function pickChart(columns: string[], rows: Record<string, Cell>[]): ChartSpec {
  if (columns.length === 0 || rows.length === 0) return { kind: 'table' };
  const kinds = columnKinds(columns, rows);
  const byKind = (k: 'date' | 'number' | 'category') => columns.filter((c) => kinds.get(c) === k);
  const dates = byKind('date');
  const numbers = byKind('number');
  const categories = byKind('category');

  // date + numeric -> line
  if (dates.length >= 1 && numbers.length >= 1) {
    return { kind: 'line', xColumn: dates[0], yColumn: numbers[0] };
  }

  // categorical (<=30 distinct) + numeric -> bar
  if (categories.length >= 1 && numbers.length >= 1) {
    for (const cat of categories) {
      const distinct = new Set(rows.map((r) => String(r[cat] ?? '')).filter((s) => s !== '')).size;
      // Count raw distinct including empty-ish labels only via sample bound:
      const rawDistinct = new Set(rows.map((r) => r[cat])).size;
      if (distinct <= 30 && rawDistinct <= 30) {
        return { kind: 'bar', xColumn: cat, yColumn: numbers[0] };
      }
    }
  }

  // two numerics only -> scatter
  if (numbers.length >= 2 && dates.length === 0 && categories.length === 0) {
    return { kind: 'scatter', xColumn: numbers[0], yColumn: numbers[1] };
  }
  if (numbers.length >= 2 && columns.length === 2) {
    return { kind: 'scatter', xColumn: numbers[0], yColumn: numbers[1] };
  }

  return { kind: 'table' };
}
