import { beforeEach, describe, expect, it, vi } from 'vitest';
import { chatJSON, type ChatRequest } from '../lib/openrouter';
import type { PhotoRecord, Theme } from '../types';
import { analyzePhoto } from './analyzePhoto';
import { annotate } from './annotate';
import { synthesize } from './synthesize';

vi.mock('../lib/openrouter', () => ({ chatJSON: vi.fn() }));

const meta = { model: 'google/gemini-2.5-flash', ms: 900, cost: 0.0003 };
let lastReq: ChatRequest | null = null;

function respondWith(raw: unknown) {
  vi.mocked(chatJSON).mockImplementation((async (req: ChatRequest, validate: (r: unknown) => unknown) => {
    lastReq = req;
    return { value: validate(raw), meta };
  }) as unknown as typeof chatJSON);
}

const photo = (id: string, exif: PhotoRecord['exif'] = null): PhotoRecord => ({
  id, name: `${id}.jpg`, full: `data:image/jpeg;base64,FULL${id}`, thumb: `data:image/jpeg;base64,THUMB${id}`, width: 1024, height: 768, exif,
});

beforeEach(() => {
  vi.resetAllMocks();
  lastReq = null;
});

describe('analyzePhoto', () => {
  it('sends the full image and lets EXIF override estimates', async () => {
    respondWith({ genre: 'Action', subject: 'cyclist', settingsEstimate: { shutter: '1/500s', aperture: 'f/4', reasoning: 'Frozen wheels.' }, traits: [{ name: 'Frozen motion', description: 'Wheels are sharp.' }] });
    const res = await analyzePhoto(photo('p1', { shutter: '1/1000s' }), null);
    expect(res.data.genre).toBe('action');
    expect(res.data.settings.shutter).toEqual({ value: '1/1000s', source: 'exif' });
    expect(res.data.settings.aperture).toEqual({ value: 'f/4', source: 'estimate' });
    expect(res.meta).toEqual(meta);
    expect(lastReq?.op).toBe('analyze');
    expect(JSON.stringify(lastReq?.user)).toContain('FULLp1');
    expect(lastReq?.system).toContain('did NOT take');
  });
});

describe('synthesize', () => {
  it('sends thumbnails and drops unknown photo ids', async () => {
    respondWith({
      themes: [{ id: 'thirds', name: 'Rule of thirds', summary: 'On a third.', photoIds: ['p1', 'zzz'] }],
      genreSettings: [{ genre: 'action', shutter: '1/1000s', source: 'exif' }],
    });
    const analyses = { p1: { genre: 'action', subject: 'a', settings: {}, reasoning: '', traits: [] }, p2: { genre: 'action', subject: 'b', settings: {}, reasoning: '', traits: [] } };
    const res = await synthesize([photo('p1'), photo('p2')], analyses, null);
    expect(res.data.themes[0].photoIds).toEqual(['p1']);
    expect(res.discarded).toBe(1);
    expect(lastReq?.op).toBe('synthesize');
    expect(lastReq?.timeoutMs).toBe(60_000);
    const user = JSON.stringify(lastReq?.user);
    expect(user).toContain('THUMBp1');
    expect(user).toContain('THUMBp2');
    expect(lastReq?.system).toContain('beginner');
    expect(lastReq?.system).toContain('did NOT take');
    expect(lastReq?.system).not.toContain("this user's photos");
    expect(lastReq?.system).not.toContain('The user wants to shoot');
  });

  it('includes the goal as quoted context when set, swapping inner quotes', async () => {
    respondWith({ themes: [{ id: 't', name: 'T', summary: 's', photoIds: [] }], genreSettings: [] });
    await synthesize([photo('p1')], { p1: { genre: 'action', subject: 'a', settings: {}, reasoning: '', traits: [] } }, null, 'Portraits of "friends" at dusk');
    expect(lastReq?.system).toContain(`The user wants to shoot: "Portraits of 'friends' at dusk".`);
    expect(lastReq?.system).toContain('never invent a theme to match the goal');
  });
});

describe('annotate', () => {
  it('keeps markers only for known themes', async () => {
    respondWith({ markers: [
      { themeId: 'thirds', x: 0.7, y: 0.3, note: 'Sun on the upper-right third.' },
      { themeId: 'other', x: 0.5, y: 0.5, note: 'Unknown theme.' },
    ] });
    const themes: Theme[] = [{ id: 'thirds', name: 'Rule of thirds', summary: 's', howTo: '', lookFor: '', adjustments: [], concepts: [], photoIds: [] }];
    const res = await annotate(photo('p1'), themes, null);
    expect(res.data).toEqual([{ themeId: 'thirds', x: 0.7, y: 0.3, note: 'Sun on the upper-right third.' }]);
    expect(res.discarded).toBe(1);
    expect(lastReq?.op).toBe('annotate');
    expect(JSON.stringify(lastReq?.user)).toContain('FULLp1');
    expect(lastReq?.system).toContain('did NOT take');
  });

  it('asks for box_2d boxes and warns against centering', async () => {
    respondWith({ markers: [] });
    await annotate(photo('p1'), [], null);
    expect(lastReq?.system).toContain('box_2d');
    expect(lastReq?.system).toContain('[ymin, xmin, ymax, xmax]');
    expect(lastReq?.system).toContain('do not place markers at the center');
    expect(lastReq?.system).toContain('Box the single concrete object or detail that best demonstrates the theme');
    expect(lastReq?.system).toContain('use [0, 0, 1000, 1000]');
  });
});
