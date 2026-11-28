const MIN = 0.04;
const MAX = 0.96;
const clamp = (v: number) => Math.min(MAX, Math.max(MIN, v));

/** Nudges markers apart so numbered pins never overlap. Pure and deterministic. */
export function spreadMarkers<T extends { x: number; y: number }>(markers: T[], minDist = 0.07): T[] {
  const placed: T[] = [];
  for (const m of markers) {
    let cur: T = { ...m, x: clamp(m.x), y: clamp(m.y) };
    const tooClose = (p: T) => placed.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < minDist);
    for (let attempt = 0; attempt < 6 && tooClose(cur); attempt++) {
      const angle = Math.PI / 4 + (attempt * Math.PI) / 3; // starts down-right (y grows downward)
      cur = { ...cur, x: clamp(cur.x + minDist * Math.cos(angle)), y: clamp(cur.y + minDist * Math.sin(angle)) };
    }
    placed.push(cur);
  }
  return placed;
}
