import { CONCEPT_IDS, type ConceptId, type GenreSetting, type SettingSource } from '../shared/style-profile';
import { SETTING_KEYS, type Marker, type PhotoAnalysis, type PhotoSettings, type Synthesis, type Theme } from '../types';

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ValidationError';
  }
}

export interface Validated<T> {
  data: T;
  discarded: number;
}

export const MAX_THEMES = 6;

export function parseJSON(text: string): unknown {
  const cleaned = text.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return JSON.parse(cleaned);
  } catch {
    // fall through
  }
  const start = cleaned.indexOf('{');
  const end = cleaned.lastIndexOf('}');
  if (start >= 0 && end > start) {
    try {
      return JSON.parse(cleaned.slice(start, end + 1));
    } catch {
      // fall through
    }
  }
  throw new ValidationError('The model did not return valid JSON.');
}

function isObj(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function str(v: unknown): string {
  if (typeof v === 'string') return v.trim();
  if (typeof v === 'number' && Number.isFinite(v)) return String(v);
  return '';
}

function list(v: unknown): unknown[] {
  return Array.isArray(v) ? v : [];
}

export function slugify(s: string): string {
  return s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'theme';
}

export function validateAnalysis(raw: unknown): Validated<PhotoAnalysis> {
  if (!isObj(raw)) throw new ValidationError('The photo analysis was not an object.');
  const genre = str(raw.genre).toLowerCase();
  if (!genre) throw new ValidationError('The photo analysis had no genre.');
  const estimate = isObj(raw.settingsEstimate) ? raw.settingsEstimate : {};
  const settings: PhotoSettings = {};
  for (const key of SETTING_KEYS) {
    const value = str(estimate[key]);
    if (value) settings[key] = { value, source: 'estimate' };
  }
  const rawTraits = list(raw.traits);
  const traits = rawTraits
    .filter(isObj)
    .map((t) => ({ name: str(t.name), description: str(t.description) }))
    .filter((t) => t.name);
  return {
    data: { genre, subject: str(raw.subject), settings, reasoning: str(estimate.reasoning), traits },
    discarded: rawTraits.length - traits.length,
  };
}

const SOURCES: SettingSource[] = ['exif', 'estimate', 'mixed'];

export function validateSynthesis(raw: unknown, photoIds: string[]): Validated<Synthesis> {
  if (!isObj(raw)) throw new ValidationError('The style summary was not an object.');
  let discarded = 0;
  const seen = new Set<string>();
  const themes: Theme[] = [];

  for (const t of list(raw.themes)) {
    if (!isObj(t) || !str(t.name) || !str(t.summary)) {
      discarded++;
      continue;
    }
    const name = str(t.name);
    let id = slugify(str(t.id) || name);
    let n = 2;
    while (seen.has(id)) id = `${slugify(str(t.id) || name)}-${n++}`;
    seen.add(id);

    const rawPhotoIds = list(t.photoIds).map(str);
    const keptPhotoIds = rawPhotoIds.filter((p) => photoIds.includes(p));
    discarded += rawPhotoIds.length - keptPhotoIds.length;

    const concepts = list(t.concepts)
      .map(str)
      .filter((c): c is ConceptId => (CONCEPT_IDS as readonly string[]).includes(c));

    themes.push({
      id,
      name,
      summary: str(t.summary),
      howTo: str(t.howTo),
      lookFor: str(t.lookFor),
      adjustments: list(t.adjustments).map(str).filter(Boolean).slice(0, 4),
      concepts,
      photoIds: keptPhotoIds,
    });
  }

  if (themes.length === 0) throw new ValidationError('The style summary had no usable themes.');
  if (themes.length > MAX_THEMES) {
    discarded += themes.length - MAX_THEMES;
    themes.length = MAX_THEMES;
  }

  const genreSettings: GenreSetting[] = [];
  for (const g of list(raw.genreSettings)) {
    if (!isObj(g) || !str(g.genre)) {
      discarded++;
      continue;
    }
    const source = str(g.source) as SettingSource;
    const entry: GenreSetting = { genre: str(g.genre).toLowerCase(), source: SOURCES.includes(source) ? source : 'estimate' };
    for (const key of SETTING_KEYS) {
      const value = str(g[key]);
      if (value) entry[key] = value;
    }
    if (genreSettings.some((e) => e.genre === entry.genre)) {
      discarded++;
      continue;
    }
    genreSettings.push(entry);
  }

  return { data: { themes, genreSettings }, discarded };
}

export function validateAnnotation(raw: unknown, themeIds: string[]): Validated<Marker[]> {
  if (!isObj(raw)) throw new ValidationError('The annotation was not an object.');
  let discarded = 0;
  const markers: Marker[] = [];
  for (const m of list(raw.markers)) {
    if (!isObj(m)) {
      discarded++;
      continue;
    }
    const themeId = str(m.themeId);
    const note = str(m.note);
    let x = typeof m.x === 'number' ? m.x : Number.NaN;
    let y = typeof m.y === 'number' ? m.y : Number.NaN;
    let whole = false;
    if (m.box_2d !== undefined) {
      const box = Array.isArray(m.box_2d) && m.box_2d.length === 4 && m.box_2d.every((n) => typeof n === 'number' && Number.isFinite(n)) ? (m.box_2d as number[]) : null;
      if (!box) {
        discarded++;
        continue;
      }
      const [a, b, c, d] = box.map((n) => Math.min(1000, Math.max(0, n)));
      x = (Math.min(b, d) + Math.max(b, d)) / 2000;
      y = (Math.min(a, c) + Math.max(a, c)) / 2000;
      whole = Math.abs(d - b) >= 900 && Math.abs(c - a) >= 500;
    }
    if (!themeIds.includes(themeId) || !Number.isFinite(x) || !Number.isFinite(y) || !note) {
      discarded++;
      continue;
    }
    const cx = Math.min(1, Math.max(0, x));
    const cy = Math.min(1, Math.max(0, y));
    if (cx !== x || cy !== y) discarded++;
    markers.push(whole ? { themeId, x: cx, y: cy, note, whole: true } : { themeId, x: cx, y: cy, note });
  }
  const located = markers.filter((m) => !m.whole);
  if (located.length >= 2 && located.every((m) => Math.abs(m.x - 0.5) <= 0.08 && Math.abs(m.y - 0.5) <= 0.08)) {
    throw new ValidationError('All markers landed at the center of the photo.');
  }
  return { data: markers, discarded };
}
