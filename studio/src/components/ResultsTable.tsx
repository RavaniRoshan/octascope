import { formatValue } from '../lib/format';

interface Props {
  columns: string[];
  rows: Record<string, unknown>[];
}

function isNumericColumn(rows: Record<string, unknown>[], col: string): boolean {
  return rows.slice(0, 20).some((r) => typeof r[col] === 'number');
}

export default function ResultsTable({ columns, rows }: Props) {
  if (columns.length === 0) return null;
  if (rows.length === 0) {
    return <p className="empty-note">No rows matched this query in the bundled seed.</p>;
  }
  return (
    <div className="table-wrap" role="region" aria-label="Query results table">
      <table className="results-table">
        <thead>
          <tr>
            {columns.map((c) => (
              <th key={c} className={isNumericColumn(rows, c) ? 'num' : undefined}>{c}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, i) => (
            <tr key={i}>
              {columns.map((c) => (
                <td key={c} className={typeof row[c] === 'number' ? 'num' : undefined}>
                  {formatValue(row[c])}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
