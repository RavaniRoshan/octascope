import type { ProviderSettings } from '../agent/provider';
import { presetById } from '../agent/provider';

export const SETTINGS_KEY = 'octascope.settings.v1';
export const HISTORY_KEY = 'octascope.history.v1';
const MAX_HISTORY = 25;

export const DEFAULT_SETTINGS: ProviderSettings = {
  provider: 'openai',
  baseUrl: 'https://api.openai.com/v1',
  apiKey: '',
  model: 'gpt-4o-mini',
  remember: false,
};

function safeParseSettings(raw: string | null): ProviderSettings | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as Partial<ProviderSettings>;
    const preset = presetById(parsed.provider ?? '');
    return {
      provider: parsed.provider ?? preset?.id ?? 'openai',
      baseUrl: parsed.baseUrl ?? preset?.baseUrl ?? DEFAULT_SETTINGS.baseUrl,
      apiKey: parsed.apiKey ?? '',
      model: parsed.model ?? preset?.model ?? DEFAULT_SETTINGS.model,
      remember: Boolean(parsed.remember),
    };
  } catch {
    return null;
  }
}

export function loadSettings(): ProviderSettings {
  try {
    return (
      safeParseSettings(localStorage.getItem(SETTINGS_KEY)) ??
      safeParseSettings(sessionStorage.getItem(SETTINGS_KEY)) ??
      { ...DEFAULT_SETTINGS }
    );
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

/**
 * Remember = localStorage (persistent on this device).
 * Not remembered = sessionStorage only (gone when the tab closes).
 * The key is only ever stored in one place at a time.
 */
export function saveSettings(settings: ProviderSettings): void {
  const payload = JSON.stringify(settings);
  try {
    if (settings.remember) {
      localStorage.setItem(SETTINGS_KEY, payload);
      sessionStorage.removeItem(SETTINGS_KEY);
    } else {
      sessionStorage.setItem(SETTINGS_KEY, payload);
      localStorage.removeItem(SETTINGS_KEY);
    }
  } catch {
    /* storage unavailable (private mode etc.) — settings live in memory only */
  }
}

export function clearSavedSettings(): void {
  try {
    localStorage.removeItem(SETTINGS_KEY);
    sessionStorage.removeItem(SETTINGS_KEY);
  } catch {
    /* ignore */
  }
}

export interface HistoryItem {
  question: string;
  sql?: string;
  ts: number;
}

export function loadHistory(): HistoryItem[] {
  try {
    const raw = localStorage.getItem(HISTORY_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as HistoryItem[];
    return Array.isArray(parsed) ? parsed.filter((h) => h && typeof h.question === 'string') : [];
  } catch {
    return [];
  }
}

export function addHistory(item: HistoryItem): HistoryItem[] {
  const rest = loadHistory().filter((h) => h.question !== item.question);
  const next = [item, ...rest].slice(0, MAX_HISTORY);
  try {
    localStorage.setItem(HISTORY_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
  return next;
}

export function clearHistory(): HistoryItem[] {
  try {
    localStorage.removeItem(HISTORY_KEY);
  } catch {
    /* ignore */
  }
  return [];
}
