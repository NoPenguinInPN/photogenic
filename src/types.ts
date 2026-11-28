import type { ConceptId, Familiarity, Gear, GenreSetting } from './shared/style-profile';

export type { GenreSetting };

export const SETTING_KEYS = ['shutter', 'aperture', 'iso', 'focal'] as const;
export type SettingKey = (typeof SETTING_KEYS)[number];

export interface SettingValue {
  value: string;
  source: 'exif' | 'estimate';
}
export type PhotoSettings = Partial<Record<SettingKey, SettingValue>>;

export interface ExifSettings {
  shutter?: string;
  aperture?: string;
  iso?: string;
  focal?: string;
  lens?: string;
  camera?: string;
}

export interface PhotoRecord {
  id: string;
  name: string;
  full: string;   // data URL, ≤1024px JPEG
  thumb: string;  // data URL, ≤256px JPEG
  width: number;
  height: number;
  exif: ExifSettings | null;
}

export interface AboutAnswers {
  gear: Gear | null;
  concepts: Record<ConceptId, Familiarity>;
  skipped: boolean;
}

export interface Trait {
  name: string;
  description: string;
}

export interface PhotoAnalysis {
  genre: string;
  subject: string;
  settings: PhotoSettings;
  reasoning: string;
  traits: Trait[];
}

export interface Theme {
  id: string;
  name: string;
  summary: string;
  howTo: string;
  lookFor: string;
  adjustments: string[];
  concepts: ConceptId[];
  photoIds: string[];
}

export interface Synthesis {
  themes: Theme[];
  genreSettings: GenreSetting[];
}

export interface Marker {
  themeId: string;
  x: number;
  y: number;
  note: string;
  /** The box covered (nearly) the whole frame, so there is no single spot to pin. */
  whole?: boolean;
}

export interface CallMeta {
  model: string;
  ms: number;
  cost: number | null;
}

export interface AiResult<T> {
  data: T;
  meta: CallMeta;
  discarded: number;
}
