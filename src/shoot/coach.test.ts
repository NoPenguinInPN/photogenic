import { beforeEach, expect, it, vi } from 'vitest';
import { prepareImage } from '../lib/images';
import { chatJSON } from '../lib/openrouter';
import type { StyleProfile } from '../shared/style-profile';
import { defaultConcepts } from '../lib/level';
import { COACH_TIMEOUT_MS, coachPhoto, hashFile, PhotoOpenError } from './coach';
import { readGuidance } from './guidance';

vi.mock('../lib/images', () => ({ prepareImage: vi.fn() }));
vi.mock('../lib/openrouter', async (importOriginal) => ({ ...(await importOriginal<typeof import('../lib/openrouter')>()), chatJSON: vi.fn() }));

const profile = {
  version: 1, id: 'p', name: 'S', createdAt: 'now',
  user: { level: 'beginner', concepts: defaultConcepts(), gear: null },
  themes: [{ id: 'a', name: 'Leading Lines', summary: 'Lines.', lookFor: 'Paths.', adjustments: [] }],
  genreSettings: [],
} as unknown as StyleProfile;

beforeEach(() => vi.resetAllMocks());

it('hashes the original bytes as lowercase hex SHA-256', async () => {
  expect(await hashFile(new Blob(['abc']))).toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad');
});

it('sends one coach call with the resized photo, settings and the style prompt', async () => {
  vi.mocked(prepareImage).mockResolvedValue({ full: 'data:image/jpeg;base64,FULL', thumb: 't', width: 10, height: 10 });
  const meta = { model: 'm', ms: 5, cost: 0.001 };
  vi.mocked(chatJSON).mockResolvedValue({ value: readGuidance({ direction: 'hold', reason: 'Keep it.' }), meta });
  const result = await coachPhoto(new Blob(['x']), { ISO: '400' }, profile);
  expect(result.guidance.direction).toBe('hold');
  expect(result.meta).toBe(meta);
  const [req, validate] = vi.mocked(chatJSON).mock.calls[0];
  expect(req.op).toBe('coach');
  expect(req.timeoutMs).toBe(COACH_TIMEOUT_MS);
  expect(req.system).toContain('Leading Lines');
  expect(JSON.stringify(req.user)).toContain('data:image/jpeg;base64,FULL');
  expect(JSON.stringify(req.user)).toContain('\\"ISO\\":\\"400\\"');
  expect(validate).toBe(readGuidance);
});

it('throws PhotoOpenError and makes no call when the photo cannot be decoded', async () => {
  vi.mocked(prepareImage).mockRejectedValue(new Error('Could not open this image.'));
  await expect(coachPhoto(new Blob(['x']), {}, profile)).rejects.toBeInstanceOf(PhotoOpenError);
  expect(chatJSON).not.toHaveBeenCalled();
});
