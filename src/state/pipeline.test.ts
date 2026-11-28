import { expect, it } from 'vitest';
import { analyzedState } from '../test/fixtures';
import { runLimited, usablePhotos } from './pipeline';

it('runLimited never exceeds the limit and processes every item', async () => {
  let active = 0;
  let peak = 0;
  const seen: number[] = [];
  await runLimited([1, 2, 3, 4, 5, 6, 7], 3, async (n) => {
    active++;
    peak = Math.max(peak, active);
    await new Promise((r) => setTimeout(r, 5));
    seen.push(n);
    active--;
  });
  expect(peak).toBeLessThanOrEqual(3);
  expect(seen.sort()).toEqual([1, 2, 3, 4, 5, 6, 7]);
});

it('usablePhotos skips excluded photos', () => {
  const s = { ...analyzedState(), excluded: ['p1'] };
  expect(usablePhotos(s).map((p) => p.id)).toEqual(['p2']);
});
