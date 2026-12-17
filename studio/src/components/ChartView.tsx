import { useEffect, useMemo, useRef, useState } from 'react';
import { pickChart, type ChartKind } from '../agent/chartSpec';
import { formatValue } from '../lib/format';

type ViewKind = ChartKind | 'pie';

interface Props {
  columns: string[];
  rows: Record<string, unknown>[];
}

function numericValue(v: unknown): number {
  return typeof v === 'number' ? v : Number(v ?? 0);
}

export default function ChartView({ columns, rows }: Props) {
  const hostRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<{ dispose: () => void; setOption: (o: unknown) => void; resize?: () => void } | null>(null);
  const [echartsMod, setEchartsMod] = useState<any>(null);
  const [loadError, setLoadError] = useState('');
  const auto = useMemo(() => pickChart(columns, rows), [columns, rows]);
  const [override, setOverride] = useState<ViewKind | null>(null);
  const kind: ViewKind = override ?? auto.kind;

  const numericCols = columns.filter((c) => rows.slice(0, 20).some((r) => typeof r[c] === 'number'));
  const stringCols = columns.filter((c) => !numericCols.includes(c));

  // Reset the manual override whenever a new result arrives.
  useEffect(() => {
    setOverride(null);
  }, [columns, rows]);

  useEffect(() => {
    let cancelled = false;
    import('echarts')
      .then((m) => {
        if (!cancelled) setEchartsMod(m);
      })
      .catch(() => {
        if (!cancelled) setLoadError('Could not load the chart library.');
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!echartsMod || !hostRef.current || rows.length === 0) return;
    if (kind === 'table') return;
    const chart = echartsMod.init(hostRef.current);
    chartRef.current = chart;
    const xCol = auto.xColumn ?? stringCols[0] ?? columns[0];
    const yCol = auto.yColumn ?? numericCols[0];
    let option: any = {};
    if (kind === 'line') {
      option = {
        tooltip: { trigger: 'axis' },
        grid: { left: 56, right: 16, top: 24, bottom: 48 },
        xAxis: { type: 'category', data: rows.map((r) => formatValue(r[xCol])) },
        yAxis: { type: 'value' },
        series: [{ name: yCol, type: 'line', smooth: false, data: rows.map((r) => numericValue(r[yCol])) }],
      };
    } else if (kind === 'bar') {
      const labels = rows.map((r) => formatValue(r[xCol]));
      const longLabels = labels.some((l) => l.length > 18);
      option = {
        tooltip: { trigger: 'axis' },
        grid: { left: longLabels ? 140 : 48, right: 16, top: 24, bottom: 56 },
        xAxis: longLabels ? { type: 'value' } : { type: 'category', data: labels, axisLabel: { rotate: labels.length > 8 ? 35 : 0 } },
        yAxis: longLabels ? { type: 'category', data: labels } : { type: 'value' },
        series: [
          {
            name: yCol,
            type: 'bar',
            data: rows.map((r) => numericValue(r[yCol])),
          },
        ],
      };
    } else if (kind === 'scatter') {
      option = {
        tooltip: {},
        grid: { left: 56, right: 16, top: 24, bottom: 48 },
        xAxis: { type: 'value', name: xCol },
        yAxis: { type: 'value', name: yCol },
        series: [{ type: 'scatter', data: rows.map((r) => [numericValue(r[xCol]), numericValue(r[yCol])]) }],
      };
    } else if (kind === 'pie') {
      const cat = stringCols[0] ?? columns[0];
      const num = numericCols[0] ?? yCol;
      option = {
        tooltip: { trigger: 'item' },
        series: [
          {
            name: num,
            type: 'pie',
            radius: ['35%', '65%'],
            data: rows.map((r) => ({ name: formatValue(r[cat]), value: numericValue(r[num]) })),
          },
        ],
      };
    }
    chart.setOption(option);
    const onResize = () => chart.resize?.();
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      chart.dispose();
      chartRef.current = null;
    };
  }, [echartsMod, kind, columns, rows, auto, numericCols, stringCols]);

  if (rows.length === 0 || columns.length === 0) return null;
  if (auto.kind === 'table' && !override) {
    return <p className="empty-note">No chart fits this result shape — the table below is the answer.</p>;
  }

  const buttons: { kind: ViewKind; label: string }[] = [
    { kind: 'line', label: 'Line' },
    { kind: 'bar', label: 'Bar' },
    { kind: 'scatter', label: 'Scatter' },
    { kind: 'pie', label: 'Pie' },
  ];

  return (
    <section className="chart-panel" aria-label="Chart">
      <div className="chart-toolbar">
        {buttons.map((b) => (
          <button
            key={b.kind}
            type="button"
            className={kind === b.kind ? 'chip chip-active' : 'chip'}
            onClick={() => setOverride(b.kind)}
          >
            {b.label}
          </button>
        ))}
        {auto.kind !== 'table' ? (
          <span className="hint">auto: {auto.kind}</span>
        ) : null}
      </div>
      {loadError ? <p className="empty-note">{loadError}</p> : null}
      <div ref={hostRef} className="chart-host" role="img" aria-label={`${kind} chart`} />
    </section>
  );
}
