import { describe, expect, it } from 'vitest';
import { spreadMarkers } from './markers';

const dist = (a: { x: number; y: number }, b: { x: number; y: number }) => Math.hypot(a.x - b.x, a.y - b.y);

describe('spreadMarkers', () => {
  it('separates identical points by at least minDist', () => {
    const out = spreadMarkers([{ x: 0.5, y: 0.5 }, { x: 0.5, y: 0.5 }, { x: 0.5, y: 0.5 }]);
    expect(dist(out[0], out[1])).toBeGreaterThanOrEqual(0.07 - 1e-9);
    expect(dist(out[0], out[2])).toBeGreaterThanOrEqual(0.07 - 1e-9);
    expect(dist(out[1], out[2])).toBeGreaterThanOrEqual(0.07 - 1e-9);
  });

  it('leaves far-apart points unchanged and returns new objects', () => {
    const input = [{ x: 0.1, y: 0.1, n: 1 }, { x: 0.9, y: 0.9, n: 2 }];
    const out = spreadMarkers(input);
    expect(out).toEqual(input);
    expect(out[0]).not.toBe(input[0]);
  });

  it('keeps points within bounds, even in a corner', () => {
    const out = spreadMarkers(Array.from({ length: 4 }, () => ({ x: 1, y: 1 })));
    for (const m of out) {
      expect(m.x).toBeGreaterThanOrEqual(0.04);
      expect(m.x).toBeLessThanOrEqual(0.96);
      expect(m.y).toBeGreaterThanOrEqual(0.04);
      expect(m.y).toBeLessThanOrEqual(0.96);
    }
  });

  it('is deterministic', () => {
    const input = [{ x: 0.5, y: 0.5 }, { x: 0.52, y: 0.5 }];
    expect(spreadMarkers(input)).toEqual(spreadMarkers(input));
  });
});
