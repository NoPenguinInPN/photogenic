export const DEFAULT_MODEL = 'google/gemini-2.5-flash';

export interface Settings {
  apiKey: string;
  model: string;
  onsiteUrl: string;
}

const KEY = 'photogenic.settings';
const DEFAULTS: Settings = { apiKey: '', model: DEFAULT_MODEL, onsiteUrl: '' };

export function getSettings(): Settings {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return { ...DEFAULTS, ...(JSON.parse(raw) as Partial<Settings>) };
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
