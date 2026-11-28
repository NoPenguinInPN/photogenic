const MIN = 0.04;
const MAX = 0.96;
const clamp = (v: number) => Math.min(MAX, Math.max(MIN, v));

type Pt = { x: number; y: number };

function nudge<T extends Pt>(m: T, placed: Pt[], minDist: number): T {
  let cur: T = { ...m, x: clamp(m.x), y: clamp(m.y) };
  const tooClose = (p: Pt) => placed.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < minDist);
  for (let attempt = 0; attempt < 6 && tooClose(cur); attempt++) {
    const angle = Math.PI / 4 + (attempt * Math.PI) / 3; // starts down-right (y grows downward)
    cur = { ...cur, x: clamp(cur.x + minDist * Math.cos(angle)), y: clamp(cur.y + minDist * Math.sin(angle)) };
  }
  return cur;
}

/** Nudges markers apart so numbered pins never overlap. Pure and deterministic. */
export function spreadMarkers<T extends Pt>(markers: T[], minDist = 0.07): T[] {
  const placed: T[] = [];
  for (const m of markers) placed.push(nudge(m, placed, minDist));
  return placed;
}

function hashString(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  return h >>> 0;
}

function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const SPAN_MARGIN = 0.03;
const TRIES = 24;

/**
 * Moves each pin to a random x inside its
 * theme's box, keeping the first spot that clears the pins already placed (original spot, then nudge, as fallback). Seeded, so stable across renders.
 */
export function placePins<T extends Pt & { box?: { x0: number; y0: number; x1: number; y1: number } }>(
  markers: T[],
  seed: string,
  minDist = 0.08,
): T[] {
  const placed: T[] = [];
  markers.forEach((m, i) => {
    const clear = (p: Pt) => placed.every((q) => Math.hypot(p.x - q.x, p.y - q.y) >= minDist);
    let result: T | null = null;
    if (m.box) {
      const rand = mulberry32(hashString(`${seed}${i}`));
      const lo = m.box.x0 + SPAN_MARGIN;
      const hi = m.box.x1 - SPAN_MARGIN;
      const y = clamp(m.y);
      const candidates: number[] = [];
      if (hi > lo) for (let k = 0; k < TRIES; k++) candidates.push(lo + rand() * (hi - lo));
      candidates.push(m.x);
      for (const cx of candidates) {
        const p = { x: clamp(cx), y };
        if (clear(p)) {
          result = { ...m, ...p };
          break;
        }
      }
    }
    placed.push(result ?? nudge(m, placed, minDist));
  });
  return placed;
}
