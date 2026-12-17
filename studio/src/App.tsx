import { useCallback, useEffect, useRef, useState } from 'react';
import AskBar, { type AskMode } from './components/AskBar';
import CaveatChip from './components/CaveatChip';
import ChartView from './components/ChartView';
import Gallery from './components/Gallery';
import HistoryDrawer from './components/HistoryDrawer';
import Narrative from './components/Narrative';
import ResultsTable from './components/ResultsTable';
import SettingsDialog from './components/SettingsDialog';
import ShareBar from './components/ShareBar';
import SqlEditor from './components/SqlEditor';
import { ask, runGuardedSql, type AskResult, type TraceStep } from './agent/loop';
import type { ProviderSettings } from './agent/provider';
import { hasUsableKey } from './agent/provider';
import { caveatsForSql } from './db/caveats';
import { initDb, resetDb, type InitResult, type QueryResult } from './db/runner';
import { GALLERY_QUESTIONS, findGalleryQuestion, type GalleryQuestion } from './gallery/questions';
import { toCsv } from './lib/csv';
import { formatMs, formatNumber } from './lib/format';
import { buildShareHash, decodeShare } from './lib/share';
import {
  addHistory,
  clearHistory,
  type HistoryItem,
  clearSavedSettings,
  loadHistory,
  loadSettings,
  saveSettings,
} from './lib/storage';

interface ViewState extends QueryResult {
  sql: string;
  narrative?: string;
  attempts?: number;
  trace?: TraceStep[];
  source: 'gallery' | 'agent' | 'sql' | 'share';
}

function readHash(): { kind: 'ask' | 'settings' | 'share' | 'prefill'; value?: string; payload?: ReturnType<typeof decodeShare> } {
  const h = window.location.hash.replace(/^#\/?/, '');
  if (h === 'settings') return { kind: 'settings' };
  if (h.startsWith('q/')) return { kind: 'share', payload: decodeShare(h.slice(2)) };
  if (h.startsWith('ask/')) {
    try {
      return { kind: 'prefill', value: decodeURIComponent(h.slice(4)) };
    } catch {
      return { kind: 'ask' };
    }
  }
  return { kind: 'ask' };
}

function downloadCsv(columns: string[], rows: Record<string, unknown>[], question: string) {
  const blob = new Blob([toCsv(columns, rows)], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `octascope-${question.toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 48) || 'results'}.csv`;
  a.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function App() {
  const [question, setQuestion] = useState('');
  const [mode, setMode] = useState<AskMode>('explain');
  const [sql, setSql] = useState('');
  const [view, setView] = useState<ViewState | null>(null);
  const [trace, setTrace] = useState<TraceStep[]>([]);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState('');
  const [dbState, setDbState] = useState<InitResult | null>(null);
  const [settings, setSettings] = useState<ProviderSettings>(() => loadSettings());
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>(() => loadHistory());
  const [copiedSql, setCopiedSql] = useState(false);
  const controller = useRef<AbortController | null>(null);

  useEffect(() => {
    let alive = true;
    void initDb().then((r) => {
      if (alive) setDbState(r);
    });
    const route = readHash();
    if (route.kind === 'settings') setSettingsOpen(true);
    if (route.kind === 'prefill' && route.value) setQuestion(route.value);
    if (route.kind === 'share' && route.payload) {
      setQuestion(route.payload.q);
      setSql(route.payload.sql ?? '');
      if (route.payload.sql) {
        void runGuardedSql(route.payload.sql)
          .then((r) => showResult({ ...r, source: 'share' }, route.payload!.q))
          .catch((e) => setError(e instanceof Error ? e.message : String(e)));
      }
    }
    const onHash = () => {
      const r = readHash();
      if (r.kind === 'settings') setSettingsOpen(true);
      if (r.kind === 'prefill' && r.value) setQuestion(r.value);
      if (r.kind === 'share' && r.payload) {
        setQuestion(r.payload.q);
        setSql(r.payload.sql ?? '');
      }
    };
    window.addEventListener('hashchange', onHash);
    return () => {
      alive = false;
      window.removeEventListener('hashchange', onHash);
    };
  }, []);

  function showResult(r: QueryResult & { sql: string; source: ViewState['source'] }, q: string, extra: Partial<ViewState> = {}) {
    setView({ ...r, ...extra, source: r.source });
    setSql(r.sql);
    setQuestion(q);
    setHistory(addHistory({ question: q, sql: r.sql, ts: Date.now() }));
    setError('');
  }

  const withController = async (fn: (signal: AbortSignal) => Promise<void>) => {
    controller.current?.abort();
    const c = new AbortController();
    controller.current = c;
    setRunning(true);
    setError('');
    setTrace([]);
    try {
      await fn(c.signal);
    } catch (e) {
      if ((e as Error)?.name !== 'AbortError') {
        const msg = e instanceof Error ? e.message : String(e);
        setError(msg);
        setTrace((t) => [...t, { label: 'Failed', detail: msg, status: 'error' }]);
      }
    } finally {
      if (controller.current === c) controller.current = null;
      setRunning(false);
    }
  };

  const runGallery = useCallback((g: GalleryQuestion) => {
    void withController(async (signal) => {
      setQuestion(g.question);
      const result = await runGuardedSql(g.goldenSql, { signal });
      showResult({ ...result, source: 'gallery' }, g.question, {
        narrative: `What this shows: ${g.learn}`,
        trace: [
          { label: 'Gallery question selected', status: 'done', detail: 'Runs a verified SQL query locally — no API key needed.' },
          { label: `Executed in ${result.elapsedMs} ms`, status: 'done' },
        ],
      });
    });
  }, []);

  function askQuestion() {
    const q = question.trim();
    if (!q || running) return;
    const gallery = findGalleryQuestion(q);
    if (gallery) {
      runGallery(gallery);
      return;
    }
    if (!hasUsableKey(settings)) {
      setError('Add a provider API key in Settings first — or pick a gallery question, which needs no key.');
      setSettingsOpen(true);
      return;
    }
    void withController(async (signal) => {
      const result: AskResult = await ask({
        question: q,
        settings,
        signal,
        explain: mode === 'explain',
        onTrace: setTrace,
      });
      showResult({ ...result, source: 'agent' }, q, {
        narrative: result.narrative,
        attempts: result.attempts,
        trace: result.trace,
      });
    });
  }

  function runEditedSql() {
    void withController(async (signal) => {
      const result = await runGuardedSql(sql, { signal });
      showResult({ ...result, source: 'sql' }, question, {
        narrative: view?.source === 'agent' || view?.source === 'gallery' ? undefined : view?.narrative,
        trace: [{ label: 'Manual SQL executed', status: 'done', detail: `${formatMs(result.elapsedMs)} in DuckDB-WASM.` }],
      });
    });
  }

  function cancel() {
    controller.current?.abort();
    controller.current = null;
    resetDb();
    setRunning(false);
    setTrace((t) => [...t, { label: 'Cancelled', status: 'error' }]);
  }

  function openSettings() {
    window.location.hash = '#/settings';
    setSettingsOpen(true);
  }

  function closeSettings() {
    setSettingsOpen(false);
    if (window.location.hash === '#/settings') window.location.hash = '';
  }

  function copySql() {
    if (!sql) return;
    void navigator.clipboard.writeText(sql).then(
      () => {
        setCopiedSql(true);
        window.setTimeout(() => setCopiedSql(false), 2000);
      },
      () => setCopiedSql(false),
    );
  }

  const shareHash = view ? buildShareHash({ q: question, sql }) : '';
  const caveatList = sql ? caveatsForSql(sql) : [];

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href={`${import.meta.env.BASE_URL}#/`} aria-label="octascope home">
          <span className="brand-mark" aria-hidden="true">◉</span> octascope
          <span className="brand-sub">studio</span>
        </a>
        <nav className="topnav" aria-label="Main">
          <a href={`${import.meta.env.BASE_URL}#/gallery`} onClick={() => document.getElementById('gallery')?.scrollIntoView()}>Gallery</a>
          <button type="button" className="link-btn" onClick={() => setHistoryOpen(true)}>History ({history.length})</button>
          <button type="button" className="link-btn" onClick={openSettings}>Settings</button>
          <a href="https://github.com/RavaniRoshan/octascope" target="_blank" rel="noreferrer">GitHub</a>
          <a className="brand-back" href={import.meta.env.BASE_URL}>Marketing site</a>
        </nav>
      </header>

      <main className="main">
        <section className="hero">
          <h1>Ask GitHub anything.</h1>
          <p className="hero-sub">
            Plain English in. DuckDB SQL out. Queries run in your browser over OSSInsight’s released GitHub dataset.
          </p>
          <AskBar
            question={question}
            onQuestionChange={setQuestion}
            onSubmit={askQuestion}
            onCancel={cancel}
            running={running}
            mode={mode}
            onModeChange={setMode}
          />
          <div className="chips" aria-label="Example questions">
            {GALLERY_QUESTIONS.slice(0, 6).map((g) => (
              <button key={g.id} type="button" className="chip" onClick={() => runGallery(g)} disabled={running}>
                {g.question}
              </button>
            ))}
          </div>
          {dbState && !dbState.ok ? (
            <p className="warning" role="status">
              Seed data is incomplete: {dbState.missing.join(', ')}. Run <code>uv run python pipeline/build_seed.py</code> locally, or use the bundled gallery once the seed is deployed. {dbState.error ? ` (${dbState.error})` : ''}
            </p>
          ) : null}
          {dbState?.ok ? (
            <p className="data-note" role="status">
              Seed ready: {dbState.loaded.length} tables loaded in your browser. No server, no tracking.
            </p>
          ) : null}
        </section>

        {error ? <p className="error" role="alert">{error}</p> : null}

        {trace.length > 0 ? (
          <section className="trace" aria-label="Agent trace">
            <h2>Agent trace</h2>
            <ol>
              {trace.map((s, i) => (
                <li key={`${s.label}-${i}`} className={`trace-${s.status}`}>
                  <span className="trace-label">{s.label}</span>
                  {s.detail ? <span className="trace-detail">{s.detail}</span> : null}
                </li>
              ))}
            </ol>
          </section>
        ) : null}

        {view ? (
          <section className="result" aria-label="Query result">
            <div className="result-head">
              <h2>{question || 'Result'}</h2>
              <span className="hint">
                {formatNumber(view.rows.length)} rows · {formatMs(view.elapsedMs)} in DuckDB
                {view.truncated ? ' · first 1,000 shown' : ''}
                {view.attempts && view.attempts > 1 ? ` · repaired ${view.attempts - 1}×` : ''}
              </span>
            </div>
            <CaveatChip caveats={caveatList} />
            <ChartView columns={view.columns} rows={view.rows} />
            <ResultsTable columns={view.columns} rows={view.rows} />
            <Narrative text={view.narrative} />
            <div className="result-actions">
              <button type="button" className="btn btn-secondary btn-small" onClick={() => downloadCsv(view.columns, view.rows, question)}>
                Download CSV
              </button>
              <ShareBar question={question} sql={sql} onCopySql={copySql} />
            </div>
            {copiedSql ? <span className="hint" role="status">SQL copied.</span> : null}
            {shareHash ? <span className="sr-only">Share link: {shareHash}</span> : null}
          </section>
        ) : null}

        <section className="sql-section" aria-label="SQL">
          <div className="sql-editor-head">
            <span className="sql-editor-title">SQL (editable)</span>
            <button type="button" className="btn btn-primary btn-small" onClick={runEditedSql} disabled={running || !sql.trim()}>
              {running ? 'Running…' : 'Run SQL'}
            </button>
          </div>
          <SqlEditor value={sql} onChange={setSql} onRun={runEditedSql} running={running} />
        </section>

        <section className="gallery-section" id="gallery">
          <h2>Gallery — no key needed</h2>
          <p className="section-sub">Every card runs a verified SQL query against the bundled seed. Use these to explore the data, then ask your own question with a BYOK provider.</p>
          <Gallery onPick={runGallery} />
        </section>
      </main>

      <footer className="footer">
        <p>
          Data: <a href="https://huggingface.co/ossinsight/ossinsight-aggregates" target="_blank" rel="noreferrer">OSSInsight (PingCAP)</a>, ODC-BY 1.0. Pinned dataset revisions are in the README. Not affiliated with OSSInsight, PingCAP, or GitHub.
        </p>
        <p>Your API key never leaves your browser except to the provider you choose. Queries and results stay local.</p>
      </footer>

      <HistoryDrawer
        open={historyOpen}
        items={history}
        onClose={() => setHistoryOpen(false)}
        onSelect={(item) => {
          setQuestion(item.question);
          setSql(item.sql ?? '');
          setHistoryOpen(false);
          if (item.sql) {
            void runGuardedSql(item.sql)
              .then((r) => showResult({ ...r, source: 'sql' }, item.question))
              .catch((e) => setError(e instanceof Error ? e.message : String(e)));
          }
        }}
        onClear={() => setHistory(clearHistory())}
      />
      <SettingsDialog
        open={settingsOpen}
        settings={settings}
        onClose={closeSettings}
        onSave={(s) => {
          setSettings(s);
          saveSettings(s);
          closeSettings();
        }}
        onClearKey={() => {
          clearSavedSettings();
          setSettings((s) => ({ ...s, apiKey: '' }));
        }}
      />
    </div>
  );
}
