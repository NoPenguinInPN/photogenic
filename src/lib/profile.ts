import {
  STYLE_PROFILE_VERSION,
  type Gear,
  type Lens,
  type Level,
  type StyleProfile,
} from '../shared/style-profile';
import type { AboutAnswers, GenreSetting, Synthesis } from '../types';
import { computeLevel, defaultConcepts } from './level';

export const LENS_LABELS: Record<Lens, string> = {
  kitZoom: 'kit zoom',
  prime: 'prime',
  telephoto: 'telephoto',
  wide: 'wide-angle',
};

export function gearLabel(gear: Gear | null): string {
  if (!gear) return 'unknown';
  const model = gear.model ? ` (${gear.model})` : '';
  if (gear.kind === 'phone') return `a phone camera${model}`;
  const lenses = gear.lenses.length
    ? ` with ${gear.lenses.map((l) => LENS_LABELS[l]).join(', ')} lens${gear.lenses.length > 1 ? 'es' : ''}`
    : '';
  return `a dedicated camera${model}${lenses}`;
}

export const LEVEL_RULES: Record<Level, string> = {
  beginner:
    'The photographer is a beginner. Use plain, everyday words and no jargon. Describe physical actions ("step left", "get lower", "wait for them to look up"). Do not give exact camera numbers.',
  intermediate:
    'The photographer is intermediate. Use the concept names they know (listed below) and explain any other technical term in a few words. Give camera changes as simple directions ("use a faster shutter").',
  advanced: 'The photographer is advanced. Technical terms and exact settings (for example 1/1000s or f/2.8) are fine.',
};

export function gearRule(gear: Gear | null): string {
  if (!gear) return 'Gear: unknown. Give settings as ranges and do not assume specific lenses.';
  if (gear.kind === 'phone') {
    return `Gear: ${gearLabel(gear)}. Favor framing, position, timing and light; avoid manual aperture or shutter advice.`;
  }
  return `Gear: ${gearLabel(gear)}. Only suggest what this gear can do.`;
}

export function settingLine(g: GenreSetting): string {
  const parts = [
    g.shutter && `shutter ${g.shutter}`,
    g.aperture && `aperture ${g.aperture}`,
    g.iso && `ISO ${g.iso}`,
    g.focal && `focal length ${g.focal}`,
  ].filter(Boolean);
  const source =
    g.source === 'exif' ? "from the reference photos' data" : g.source === 'mixed' ? 'partly from photo data, partly estimated' : 'estimated';
  return `- ${g.genre}: ${parts.length ? parts.join(', ') : 'no specific settings'} (${source})`;
}

/** Makes a user goal safe to embed on one quoted prompt line. */
export function quoteGoal(goal: string): string {
  return goal.replace(/\s+/g, ' ').replace(/["\u201C\u201D]/g, "'").trim().slice(0, 200);
}

export interface BuildProfileArgs {
  name: string;
  about: AboutAnswers | null;
  synthesis: Synthesis;
  selectedThemeIds: string[];
  selectedGenres: string[];
  goal?: string;
  id?: string;
  now?: Date;
}

export function buildProfile(a: BuildProfileArgs): StyleProfile {
  const concepts = a.about?.concepts ?? defaultConcepts();
  const level = computeLevel(concepts);
  const gear = a.about?.gear ?? null;
  const themes = a.synthesis.themes.filter((t) => a.selectedThemeIds.includes(t.id));
  const genreSettings = a.synthesis.genreSettings.filter((g) => a.selectedGenres.includes(g.genre)).map((g) => ({ ...g }));
  const goal = (a.goal ?? '').trim();
  return {
    version: STYLE_PROFILE_VERSION,
    id: a.id ?? crypto.randomUUID(),
    name: a.name.trim() || 'My style',
    createdAt: (a.now ?? new Date()).toISOString(),
    user: { level, concepts, gear },
    ...(goal ? { goal } : {}),
    themes: themes.map((t) => ({ id: t.id, name: t.name, summary: t.summary, lookFor: t.lookFor, adjustments: t.adjustments })),
    genreSettings,
  };
}
