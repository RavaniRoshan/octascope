import { useEffect, useRef, useState } from 'react';
import { PROVIDER_PRESETS, presetById, fetchOllamaModels, type ProviderSettings } from '../agent/provider';

interface Props {
  open: boolean;
  settings: ProviderSettings;
  onClose: () => void;
  onSave: (s: ProviderSettings) => void;
  onClearKey: () => void;
}

export default function SettingsDialog({ open, settings, onClose, onSave, onClearKey }: Props) {
  const [draft, setDraft] = useState<ProviderSettings>(settings);
  const [ollamaModels, setOllamaModels] = useState<string[]>([]);
  const firstRef = useRef<HTMLSelectElement>(null);

  useEffect(() => {
    if (open) {
      setDraft(settings);
      window.setTimeout(() => firstRef.current?.focus(), 0);
    }
  }, [open, settings]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, onClose]);

  if (!open) return null;
  const preset = presetById(draft.provider);

  const onPreset = (id: string) => {
    const p = presetById(id);
    setDraft((d) => ({
      ...d,
      provider: id,
      baseUrl: p?.baseUrl ?? d.baseUrl,
      model: p?.model ?? d.model,
    }));
  };

  const loadOllama = async () => {
    setOllamaModels(await fetchOllamaModels(draft.baseUrl));
  };

  return (
    <div className="dialog-overlay" onClick={onClose}>
      <div
        className="dialog"
        role="dialog"
        aria-modal="true"
        aria-label="Settings"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="drawer-head">
          <h2>Settings</h2>
          <button type="button" className="btn btn-secondary btn-small" onClick={onClose}>Close</button>
        </div>

        <label className="field">
          <span>Provider</span>
          <select ref={firstRef} value={draft.provider} onChange={(e) => onPreset(e.target.value)}>
            {PROVIDER_PRESETS.map((p) => (
              <option key={p.id} value={p.id}>{p.label}</option>
            ))}
          </select>
        </label>
        {preset ? <p className="hint">{preset.hint}</p> : null}

        <label className="field">
          <span>Base URL</span>
          <input value={draft.baseUrl} onChange={(e) => setDraft((d) => ({ ...d, baseUrl: e.target.value }))} />
        </label>

        <label className="field">
          <span>Model</span>
          <input
            value={draft.model}
            list="ollama-models"
            onChange={(e) => setDraft((d) => ({ ...d, model: e.target.value }))}
            placeholder={preset?.model}
          />
          <datalist id="ollama-models">
            {ollamaModels.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </label>
        {draft.provider === 'ollama' ? (
          <button type="button" className="btn btn-secondary btn-small" onClick={() => void loadOllama()}>
            Load Ollama models
          </button>
        ) : null}

        <label className="field">
          <span>API key</span>
          <input
            type="password"
            autoComplete="off"
            value={draft.apiKey}
            onChange={(e) => setDraft((d) => ({ ...d, apiKey: e.target.value }))}
            placeholder={draft.provider === 'ollama' ? 'Not needed for Ollama' : 'sk-…'}
          />
        </label>

        <label className="check-field">
          <input
            type="checkbox"
            checked={Boolean(draft.remember)}
            onChange={(e) => setDraft((d) => ({ ...d, remember: e.target.checked }))}
          />
          <span>
            Remember on this device <span className="hint">(stored in localStorage; otherwise it is kept only for this tab session)</span>
          </span>
        </label>

        <label className="check-field check-disabled">
          <input type="checkbox" checked={false} disabled readOnly />
          <span>
            Include full remote tables{' '}
            <span className="hint">— off in v1; the bundled seed is the only data source</span>
          </span>
        </label>

        <p className="hint">
          Your key stays in this browser. It is sent only to the provider you choose above — never to octascope
          (there is no octascope server), and never into share links.
        </p>
        <p className="hint">
          Data: OSSInsight (PingCAP), ODC-BY 1.0, pinned Hugging Face revisions (see plan.md §2.1). Not affiliated
          with OSSInsight, PingCAP, or GitHub.
        </p>

        <div className="dialog-actions">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              onClearKey();
              setDraft((d) => ({ ...d, apiKey: '' }));
            }}
          >
            Clear key
          </button>
          <button type="button" className="btn btn-primary" onClick={() => onSave(draft)}>Save settings</button>
        </div>
      </div>
    </div>
  );
}
