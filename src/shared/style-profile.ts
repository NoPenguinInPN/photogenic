// CONTRACT between the PhotoGENic pre-planning app and the on-site app.
// Copy this file verbatim into the on-site repo. Bump STYLE_PROFILE_VERSION on any breaking change.
// No imports allowed in this file.

export const STYLE_PROFILE_VERSION = 1 as const;

export const CONCEPT_IDS = [
  'ruleOfThirds',
  'leadingLines',
  'subframing',
  'apertureDof',
  'shutterMotion',
  'iso',
] as const;

export type ConceptId = (typeof CONCEPT_IDS)[number];
export type Level = 'beginner' | 'intermediate' | 'advanced';
export type Familiarity = 'know' | 'heard' | 'new';
export type SettingSource = 'exif' | 'estimate' | 'mixed';
export type Lens = 'kitZoom' | 'prime' | 'telephoto' | 'wide';

export interface Gear {
  kind: 'phone' | 'camera';
  model?: string;
  lenses: Lens[];
}

export interface ProfileTheme {
  id: string;
  name: string;
  summary: string;
  lookFor: string;
  adjustments: string[];
}

export interface GenreSetting {
  genre: string;
  shutter?: string;
  aperture?: string;
  iso?: string;
  focal?: string;
  source: SettingSource;
}

export interface StyleProfile {
  version: typeof STYLE_PROFILE_VERSION;
  id: string;
  name: string;
  createdAt: string;
  user: {
    level: Level;
    concepts: Record<ConceptId, Familiarity>;
    gear: Gear | null;
  };
  /** Optional one-sentence shoot goal typed by the user (max 200 chars). */
  goal?: string;
  themes: ProfileTheme[];
  genreSettings: GenreSetting[];
  promptInjection: string;
}
