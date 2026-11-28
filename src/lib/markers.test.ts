import { describe, expect, it } from 'vitest';
import { placePins, spreadMarkers } from './markers';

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

describe('placePins', () => {
  const wide = { x0: 0.1, y0: 0.4, x1: 0.9, y1: 0.6 };
  const mk = (n: number) => Array.from({ length: n }, (_, i) => ({ n: i + 1, x: 0.5, y: 0.5, box: wide }));

  it('is deterministic for the same seed and can differ across seeds', () => {
    expect(placePins(mk(3), 'a')).toEqual(placePins(mk(3), 'a'));
    const outs = ['a', 'b', 'c', 'd', 'e'].map((s) => JSON.stringify(placePins(mk(3), s)));
    expect(new Set(outs).size).toBeGreaterThan(1);
  });

  it('keeps boxed pins inside their x-span with y unchanged, and does not mutate input', () => {
    const input = mk(4);
    const copy = JSON.parse(JSON.stringify(input));
    const out = placePins(input, 'seed');
    expect(input).toEqual(copy);
    for (const m of out) {
      expect(m.x).toBeGreaterThanOrEqual(wide.x0 + 0.03 - 1e-9);
      expect(m.x).toBeLessThanOrEqual(wide.x1 - 0.03 + 1e-9);
      expect(m.y).toBe(0.5);
    }
  });

  it('separates markers sharing a center when boxes are wide', () => {
    const out = placePins(mk(4), 'seed');
    for (let i = 0; i < out.length; i++) for (let j = i + 1; j < out.length; j++) expect(dist(out[i], out[j])).toBeGreaterThanOrEqual(0.12 - 1e-9);
  });

  it('falls back to nudging when the box has no room', () => {
    const narrow = { x0: 0.48, y0: 0.4, x1: 0.52, y1: 0.6 };
    const out = placePins([{ x: 0.5, y: 0.5, box: narrow }, { x: 0.5, y: 0.5, box: narrow }], 's');
    expect(dist(out[0], out[1])).toBeGreaterThanOrEqual(0.12 - 1e-9);
  });

  it('places legacy markers without a box via the nudge', () => {
    const out = placePins([{ x: 0.5, y: 0.5 }, { x: 0.5, y: 0.5 }], 's');
    expect(dist(out[0], out[1])).toBeGreaterThanOrEqual(0.07 - 1e-9);
  });

  it('keeps output within [0.04, 0.96]', () => {
    const out = placePins([{ x: 1, y: 1 }, { x: 0, y: 0, box: { x0: 0, y0: 0, x1: 0.02, y1: 0.02 } }], 's');
    for (const m of out) for (const v of [m.x, m.y]) { expect(v).toBeGreaterThanOrEqual(0.04); expect(v).toBeLessThanOrEqual(0.96); }
  });

  it('always jitters a lone wide-box pin off its original x, within the span', () => {
    const [m] = placePins([{ x: 0.5, y: 0.5, box: { x0: 0, y0: 0.4, x1: 1, y1: 0.6 } }], 'seed');
    expect(m.x).not.toBe(0.5);
    expect(m.x).toBeGreaterThanOrEqual(0.03);
    expect(m.x).toBeLessThanOrEqual(0.97);
    expect(m.y).toBe(0.5);
  });

  it('does not leave full-width-box pins all on the midline', () => {
    const box = (y: number) => ({ x0: 0, y0: y - 0.1, x1: 1, y1: y + 0.1 });
    const out = placePins([0.2, 0.5, 0.8].map((y) => ({ x: 0.5, y, box: box(y) })), 'photo-1');
    expect(out.some((m) => m.x !== 0.5)).toBe(true);
  });

  it('keeps same-y pins in a full-width box at least 0.12 apart in x', () => {
    const box = { x0: 0, y0: 0.4, x1: 1, y1: 0.6 };
    const out = placePins([{ x: 0.5, y: 0.5, box }, { x: 0.5, y: 0.5, box }], 'seed');
    expect(Math.abs(out[0].x - out[1].x)).toBeGreaterThanOrEqual(0.12 - 1e-9);
  });

  it('measures vertical distance in width units using the aspect ratio', () => {
    const narrow = { x0: 0.49, y0: 0, x1: 0.51, y1: 1 }; // no room to jitter
    const at = (dy: number) => placePins([{ x: 0.5, y: 0.5, box: narrow }, { x: 0.5, y: 0.5 + dy, box: narrow }], 's', { aspect: 0.75 });
    const clearOut = at(0.1);
    expect(clearOut[1].y).toBeCloseTo(0.6);
    expect(clearOut[1].x).toBeCloseTo(0.5);
    const near = at(0.08);
    expect(near[1].x !== 0.5 || near[1].y !== 0.58).toBe(true);
  });
});
