import { initialState, type SessionState } from '../state/session';
import type { CallMeta, ExifSettings, PhotoAnalysis, PhotoRecord, Synthesis } from '../types';

export function makePhoto(id: string, exif: ExifSettings | null = null): PhotoRecord {
  return { id, name: `${id}.jpg`, full: `data:image/jpeg;base64,FULL${id}`, thumb: `data:image/jpeg;base64,THUMB${id}`, width: 1024, height: 768, exif };
}

export const metaFixture: CallMeta = { model: 'google/gemini-3.1-flash-lite', ms: 1200, cost: 0.0004 };

export const analysisFixture: PhotoAnalysis = {
  genre: 'landscape',
  subject: 'sunset over hills',
  settings: { aperture: { value: 'f/8', source: 'estimate' }, shutter: { value: '1/250s', source: 'exif' } },
  reasoning: 'Everything from the grass to the hills is sharp.',
  traits: [{ name: 'Sun on a third', description: 'The sun sits upper right.' }],
};

export const synthesisFixture: Synthesis = {
  themes: [
    { id: 'rule-of-thirds', name: 'Rule of thirds', summary: 'Subjects sit on a third of the frame.', howTo: 'Place the subject on a grid line.', lookFor: 'Subject on a grid line', adjustments: ['Move the subject off center'], concepts: ['ruleOfThirds'], photoIds: ['p1', 'p2'] },
    { id: 'deep-focus', name: 'Deep focus', summary: 'Everything is sharp.', howTo: 'Use f/8 or narrower.', lookFor: 'Sharp foreground and background', adjustments: ['Narrow the aperture'], concepts: ['apertureDof'], photoIds: ['p1'] },
  ],
  genreSettings: [{ genre: 'landscape', aperture: 'f/8', shutter: '1/250s', source: 'mixed' }],
};

export function analyzedState(): SessionState {
  return {
    ...initialState,
    photos: [makePhoto('p1'), makePhoto('p2')],
    analyses: {
      p1: { state: 'done', analysis: analysisFixture, meta: metaFixture },
      p2: { state: 'done', analysis: { ...analysisFixture, subject: 'ridge line' }, meta: metaFixture },
    },
  };
}

export function synthesizedState(): SessionState {
  return {
    ...analyzedState(),
    synthesis: { status: 'done', data: synthesisFixture, meta: metaFixture, discarded: 0 },
    selectedThemeIds: synthesisFixture.themes.map((t) => t.id),
    selectedGenres: synthesisFixture.genreSettings.map((g) => g.genre),
  };
}
