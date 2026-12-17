import type { KeyboardEvent } from 'react';

export type AskMode = 'explain' | 'sql-only';

interface Props {
  question: string;
  onQuestionChange: (q: string) => void;
  onSubmit: () => void;
  onCancel?: () => void;
  running?: boolean;
  mode: AskMode;
  onModeChange: (m: AskMode) => void;
}

export default function AskBar({ question, onQuestionChange, onSubmit, onCancel, running, mode, onModeChange }: Props) {
  const onKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
      e.preventDefault();
      onSubmit();
    }
  };
  return (
    <div className="askbar">
      <label className="sr-only" htmlFor="ask-question">Ask about GitHub repos and events</label>
      <textarea
        id="ask-question"
        className="askbar-input"
        rows={3}
        placeholder="Ask about GitHub repos, trending, collections, or event volume…"
        value={question}
        onChange={(e) => onQuestionChange(e.target.value)}
        onKeyDown={onKeyDown}
      />
      <div className="askbar-row">
        <div className="mode-toggle" role="group" aria-label="Answer mode">
          <button type="button" className={mode === 'explain' ? 'chip chip-active' : 'chip'} onClick={() => onModeChange('explain')}>
            Explain
          </button>
          <button type="button" className={mode === 'sql-only' ? 'chip chip-active' : 'chip'} onClick={() => onModeChange('sql-only')}>
            SQL only
          </button>
        </div>
        <span className="hint">Ctrl/Cmd + Enter to ask</span>
        {running ? (
          <button type="button" className="btn btn-secondary" onClick={onCancel}>Cancel</button>
        ) : (
          <button type="button" className="btn btn-primary" onClick={onSubmit} disabled={!question.trim()}>
            Ask
          </button>
        )}
      </div>
    </div>
  );
}
