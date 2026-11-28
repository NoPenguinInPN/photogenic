import { expect, it } from 'vitest';
import { fitWithin } from './images';

it.each([
  [4000, 3000, 1024, { width: 1024, height: 768 }],
  [3000, 4000, 256, { width: 192, height: 256 }],
  [800, 600, 1024, { width: 800, height: 600 }],
])('fitWithin(%i, %i, %i)', (w, h, max, out) => {
  expect(fitWithin(w, h, max)).toEqual(out);
});
