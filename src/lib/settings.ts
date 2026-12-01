export const DEFAULT_MODEL = 'google/gemini-3.1-flash-lite';

export interface Settings {
  apiKey: string;
  model: string;
}

// Models OpenRouter no longer serves. A saved one would fail every call, so it
// falls back to the default.
const RETIRED_MODELS = new Set(['google/gemini-2.5-flash']);

const KEY = 'photogenic.settings';
const DEFAULTS: Settings = { apiKey: '', model: DEFAULT_MODEL };

export function getSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const merged = { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Settings>) };
      if (RETIRED_MODELS.has(merged.model)) merged.model = DEFAULT_MODEL;
      return merged;
    }
  } catch {
    // storage blocked or corrupted: use defaults
  }
  return { ...DEFAULTS };
}

export function saveSettings(patch: Partial<Settings>): Settings {
  const next = { ...getSettings(), ...patch };
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage blocked: settings last only for this page load
  }
  return next;
}
