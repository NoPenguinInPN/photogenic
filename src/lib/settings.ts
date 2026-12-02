export const DEFAULT_MODEL = 'google/gemini-3.1-flash-lite';
export const MODEL_OPTIONS = [DEFAULT_MODEL, 'google/gemini-3-flash-preview', 'openai/gpt-4.1-mini'] as const;
const RETIRED_MODEL = 'google/gemini-2.5-flash';

function currentModel(model: string): string {
  const id = model.trim();
  return !id || id === RETIRED_MODEL ? DEFAULT_MODEL : id;
}

export interface Settings {
  apiKey: string;
  model: string;
}

const KEY = 'photogenic.settings';
const DEFAULTS: Settings = { apiKey: '', model: DEFAULT_MODEL };

export function getSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      const settings = { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Settings>) };
      return { ...settings, model: currentModel(settings.model) };
    }
  } catch {
    // storage blocked or corrupted: use defaults
  }
  return { ...DEFAULTS };
}

export function saveSettings(patch: Partial<Settings>): Settings {
  const next = { ...getSettings(), ...patch };
  next.model = currentModel(next.model);
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    // storage blocked: settings last only for this page load
  }
  return next;
}
