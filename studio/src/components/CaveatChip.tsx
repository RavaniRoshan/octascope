import { caveatsForSql, type TableCaveat } from '../db/caveats';

interface Props {
  sql?: string;
  caveats?: TableCaveat[];
}

export default function CaveatChip({ sql, caveats }: Props) {
  const list = caveats ?? (sql ? caveatsForSql(sql) : []);
  if (list.length === 0) return null;
  return (
    <div className="caveat-row" aria-label="Data caveats for tables used">
      {list.map((c) => (
        <span key={c.table} className="caveat-chip" title={`${c.coverage}\n\n${c.notes}${c.cutoff ? `\n\nCutoff: ${c.cutoff}` : ''}`}>
          {c.table}: {c.badge}
        </span>
      ))}
    </div>
  );
}
