const MIN = 0.04;
const MAX = 0.96;
const clamp = (v: number) => Math.min(MAX, Math.max(MIN, v));

type Pt = { x: number; y: number };

/** Distance in units of image width: dy is scaled by height/width (aspect = width/height). */
const dist = (p: Pt, q: Pt, aspect: number) => Math.hypot(p.x - q.x, (p.y - q.y) / aspect);

function nudge<T extends Pt>(m: T, placed: Pt[], minDist: number, aspect = 1): T {
  let cur: T = { ...m, x: clamp(m.x), y: clamp(m.y) };
  const tooClose = (p: Pt) => placed.some((q) => dist(p, q, aspect) < minDist);
  for (let attempt = 0; attempt < 6 && tooClose(cur); attempt++) {
    const angle = Math.PI / 4 + (attempt * Math.PI) / 3; // starts down-right (y grows downward)
    cur = {
      ...cur,
      x: clamp(cur.x + minDist * Math.cos(angle)),
      y: clamp(cur.y + minDist * Math.sin(angle) * aspect),
    };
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
 * Places pins so they never touch. Each boxed pin tries seeded random x values inside its
 * box's x-span (shrunk by a margin, y unchanged), then its original spot, then the nudge
 * fallback; the first spot clear of already-placed pins wins. Distances are measured in
 * image-width units (dy scaled by height/width via `aspect` = width/height), so minDist
 * is a consistent on-screen size. Seeded, so positions are stable across renders.
 */
export function placePins<T extends Pt & { box?: { x0: number; y0: number; x1: number; y1: number } }>(
  markers: T[],
  seed: string,
  { aspect = 1, minDist = 0.12 }: { aspect?: number; minDist?: number } = {},
): T[] {
  const placed: T[] = [];
  markers.forEach((m, i) => {
    const clear = (p: Pt) => placed.every((q) => dist(p, q, aspect) >= minDist);
    let result: T | null = null;
    if (m.box) {
      const rand = mulberry32(hashString(`${seed}:${i}`));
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
    placed.push(result ?? nudge(m, placed, minDist, aspect));
  });
  return placed;
}
