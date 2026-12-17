/** OpenAI-compatible streaming provider + Anthropic native adapter (plan §3.2). */

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface ProviderSettings {
  provider: string;
  baseUrl: string;
  apiKey: string;
  model: string;
  remember?: boolean;
}

export interface ProviderPreset {
  id: string;
  label: string;
  baseUrl: string;
  model: string;
  needsKey: boolean;
  hint: string;
}

export const PROVIDER_PRESETS: ProviderPreset[] = [
  {
    id: 'openai',
    label: 'OpenAI',
    baseUrl: 'https://api.openai.com/v1',
    model: 'gpt-4o-mini',
    needsKey: true,
    hint: 'OpenAI API key.',
  },
  {
    id: 'openrouter',
    label: 'OpenRouter',
    baseUrl: 'https://openrouter.ai/api/v1',
    model: 'openai/gpt-4o-mini',
    needsKey: true,
    hint: 'Any model on OpenRouter.',
  },
  {
    id: 'groq',
    label: 'Groq',
    baseUrl: 'https://api.groq.com/openai/v1',
    model: 'llama-3.3-70b-versatile',
    needsKey: true,
    hint: 'Groq API key.',
  },
  {
    id: 'anthropic',
    label: 'Anthropic',
    baseUrl: 'https://api.anthropic.com/v1',
    model: 'claude-sonnet-4-5',
    needsKey: true,
    hint: 'Anthropic API key (native /messages adapter).',
  },
  {
    id: 'ollama',
    label: 'Ollama (local)',
    baseUrl: 'http://localhost:11434/v1',
    model: 'llama3.1',
    needsKey: false,
    hint: 'Local Ollama server. No key needed; leave the key blank.',
  },
];

export function presetById(id: string): ProviderPreset | undefined {
  return PROVIDER_PRESETS.find((p) => p.id === id);
}

export interface StreamOptions {
  onToken?: (token: string) => void;
  signal?: AbortSignal;
  temperature?: number;
  settings?: ProviderSettings;
  // Convenience fields so streamChat(messages, {onToken}) style calls also work.
  provider?: string;
  baseUrl?: string;
  apiKey?: string;
  model?: string;
}

function resolveSettings(opts: StreamOptions): ProviderSettings {
  const s = opts.settings;
  const preset = presetById(opts.provider ?? s?.provider ?? 'openai');
  return {
    provider: opts.provider ?? s?.provider ?? preset?.id ?? 'openai',
    baseUrl: (opts.baseUrl ?? s?.baseUrl ?? preset?.baseUrl ?? 'https://api.openai.com/v1').replace(/\/+$/, ''),
    apiKey: opts.apiKey ?? s?.apiKey ?? '',
    model: opts.model ?? s?.model ?? preset?.model ?? '',
  };
}

export function hasUsableKey(settings: ProviderSettings | null | undefined): boolean {
  if (!settings) return false;
  if (settings.provider === 'ollama') return true;
  return Boolean(settings.apiKey && settings.model);
}

async function readSse(
  res: Response,
  onToken: ((t: string) => void) | undefined,
  parseLine: (data: string) => string,
): Promise<string> {
  if (!res.body) {
    const json = (await res.json().catch(() => null)) as any;
    return json?.choices?.[0]?.message?.content ?? json?.content?.[0]?.text ?? '';
  }
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let full = '';
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    let nl: number;
    while ((nl = buffer.indexOf('\n')) >= 0) {
      const line = buffer.slice(0, nl).trim();
      buffer = buffer.slice(nl + 1);
      if (!line.startsWith('data:')) continue;
      const data = line.slice(5).trim();
      if (data === '[DONE]') continue;
      const token = parseLine(data);
      if (token) {
        full += token;
        onToken?.(token);
      }
    }
  }
  return full;
}

async function errorFromResponse(res: Response): Promise<Error> {
  let detail = '';
  try {
    detail = (await res.text()).slice(0, 500);
  } catch {
    /* ignore */
  }
  return new Error(`Provider request failed (${res.status} ${res.statusText})${detail ? `: ${detail}` : ''}`);
}

/** Stream a chat completion; resolves with the full text. */
export async function streamChat(messages: ChatMessage[], opts: StreamOptions = {}): Promise<string> {
  const settings = resolveSettings(opts);
  if (!settings.model) throw new Error('No model configured. Open Settings and pick a model.');
  const temperature = opts.temperature ?? 0.1;
  const isAnthropic =
    settings.provider === 'anthropic' || settings.baseUrl.includes('api.anthropic.com');

  if (isAnthropic) {
    if (!settings.apiKey) throw new Error('No Anthropic API key configured. Open Settings to add one.');
    const system = messages.filter((m) => m.role === 'system').map((m) => m.content).join('\n\n');
    const rest = messages
      .filter((m) => m.role !== 'system')
      .map((m) => ({ role: m.role, content: m.content }));
    const res = await fetch(`${settings.baseUrl}/messages`, {
      method: 'POST',
      signal: opts.signal,
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': settings.apiKey,
        'anthropic-version': '2023-06-01',
        'anthropic-dangerous-direct-browser-access': 'true',
      },
      body: JSON.stringify({ model: settings.model, max_tokens: 2048, temperature, stream: true, system, messages: rest }),
    });
    if (!res.ok) throw await errorFromResponse(res);
    return readSse(res, opts.onToken, (data) => {
      try {
        const j = JSON.parse(data);
        if (j.type === 'content_block_delta') return j.delta?.text ?? '';
        return j.delta?.text ?? '';
      } catch {
        return '';
      }
    });
  }

  const apiKey = settings.apiKey || (settings.provider === 'ollama' ? 'ollama' : '');
  const res = await fetch(`${settings.baseUrl}/chat/completions`, {
    method: 'POST',
    signal: opts.signal,
    headers: {
      'Content-Type': 'application/json',
      ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
    },
    body: JSON.stringify({ model: settings.model, messages, temperature, stream: true }),
  });
  if (!res.ok) throw await errorFromResponse(res);
  return readSse(res, opts.onToken, (data) => {
    try {
      const j = JSON.parse(data);
      return j.choices?.[0]?.delta?.content ?? '';
    } catch {
      return '';
    }
  });
}

/** Best-effort Ollama model list via /api/tags. Returns [] when unreachable. */
export async function fetchOllamaModels(baseUrl: string): Promise<string[]> {
  try {
    const origin = baseUrl.replace(/\/v1\/?$/, '').replace(/\/+$/, '');
    const res = await fetch(`${origin}/api/tags`);
    if (!res.ok) return [];
    const json = (await res.json()) as { models?: { name: string }[] };
    return (json.models ?? []).map((m) => m.name).filter(Boolean);
  } catch {
    return [];
  }
}
