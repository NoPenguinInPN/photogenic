import { describe, expect, it } from 'vitest';
import { parseJSON, slugify, validateAnalysis, validateAnnotation, validateSynthesis, ValidationError } from './json';

describe('parseJSON', () => {
  it('parses plain JSON', () => expect(parseJSON('{"a":1}')).toEqual({ a: 1 }));
  it('strips ```json fences', () => expect(parseJSON('```json\n{"a":1}\n```')).toEqual({ a: 1 }));
  it('extracts an object surrounded by prose', () => expect(parseJSON('Sure! {"a":1} Hope it helps')).toEqual({ a: 1 }));
  it('throws ValidationError on garbage', () => expect(() => parseJSON('nope')).toThrow(ValidationError));
});

describe('slugify', () => {
  it('makes kebab ids', () => expect(slugify('Rule of Thirds!')).toBe('rule-of-thirds'));
  it('falls back to theme', () => expect(slugify('!!!')).toBe('theme'));
});

describe('validateAnalysis', () => {
  it('normalizes a good answer and marks settings as estimates', () => {
    const { data, discarded } = validateAnalysis({
      genre: 'Landscape',
      subject: 'sunset over hills',
      settingsEstimate: { shutter: '1/250s', aperture: 'f/8', reasoning: 'Everything is sharp.' },
      traits: [{ name: 'Sun on a third', description: 'The sun sits upper right.' }, { description: 'no name' }],
    });
    expect(data.genre).toBe('landscape');
    expect(data.settings).toEqual({
      shutter: { value: '1/250s', source: 'estimate' },
      aperture: { value: 'f/8', source: 'estimate' },
    });
    expect(data.reasoning).toBe('Everything is sharp.');
    expect(data.traits).toHaveLength(1);
    expect(discarded).toBe(1);
  });

  it('rejects an answer without a genre', () => {
    expect(() => validateAnalysis({ subject: 'x' })).toThrow(ValidationError);
  });
});

describe('validateSynthesis', () => {
  const good = {
    themes: [
      { id: 'thirds', name: 'Rule of thirds', summary: 'Subjects sit on a third.', howTo: 'Use the grid.', lookFor: 'Subject on a line', adjustments: ['Move left', ''], concepts: ['ruleOfThirds', 'bogus'], photoIds: ['p1', 'p9'] },
      { name: 'No summary' },
    ],
    genreSettings: [{ genre: 'Landscape', aperture: 'f/8', source: 'weird' }, { nope: true }],
  };

  it('keeps valid themes, drops bad ones, filters unknown ids, and counts discards', () => {
    const { data, discarded } = validateSynthesis(good, ['p1', 'p2']);
    expect(data.themes).toHaveLength(1);
    expect(data.themes[0]).toMatchObject({ id: 'thirds', adjustments: ['Move left'], concepts: ['ruleOfThirds'], photoIds: ['p1'] });
    expect(data.genreSettings).toEqual([{ genre: 'landscape', aperture: 'f/8', source: 'estimate' }]);
    expect(discarded).toBe(3); // bad theme, unknown photo id, bad genre setting
  });

  it('drops duplicate genre settings (case-insensitive) and counts them', () => {
    const raw = { themes: good.themes.slice(0, 1), genreSettings: [{ genre: 'Landscape', aperture: 'f/8' }, { genre: 'landscape', aperture: 'f/11' }] };
    const { data, discarded } = validateSynthesis(raw, ['p1', 'p9']);
    expect(data.genreSettings).toEqual([{ genre: 'landscape', aperture: 'f/8', source: 'estimate' }]);
    expect(discarded).toBe(1);
  });

  it('makes duplicate ids unique', () => {
    const { data } = validateSynthesis({ themes: [{ name: 'Light', summary: 'a' }, { name: 'Light', summary: 'b' }], genreSettings: [] }, []);
    expect(data.themes.map((t) => t.id)).toEqual(['light', 'light-2']);
  });

  it('throws when no usable theme remains', () => {
    expect(() => validateSynthesis({ themes: [], genreSettings: [] }, [])).toThrow(ValidationError);
  });
});

describe('validateAnnotation', () => {
  it('drops unknown themes and junk, clamps coordinates', () => {
    const { data, discarded } = validateAnnotation(
      { markers: [
        { themeId: 'thirds', x: 0.66, y: 0.33, note: 'Sun on the upper-right third.' },
        { themeId: 'thirds', x: 1.4, y: -0.2, note: 'Clamped.' },
        { themeId: 'unknown', x: 0.5, y: 0.5, note: 'x' },
        { themeId: 'thirds', x: 'left', y: 0.5, note: 'x' },
      ] },
      ['thirds'],
    );
    expect(data).toEqual([
      { themeId: 'thirds', x: 0.66, y: 0.33, note: 'Sun on the upper-right third.' },
      { themeId: 'thirds', x: 1, y: 0, note: 'Clamped.' },
    ]);
    expect(discarded).toBe(3);
  });
});
