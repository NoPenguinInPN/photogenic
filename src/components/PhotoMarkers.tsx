export interface PhotoMarker {
  n: number;
  /** Pin position, or badge position for markers with a box (already spread). */
  x: number;
  y: number;
  box?: { x0: number; y0: number; x1: number; y1: number };
}

interface Props {
  src: string;
  alt: string;
  markers: PhotoMarker[];
  active: number | null;
  onSelect: (idx: number) => void;
}

/** Distance the badge sits inside its box corner. */
const BADGE_OFFSET = '14px';
const EDGE = 0.9;
const inset = (v: number) => `calc(${v * 100}% ${v > EDGE ? '-' : '+'} ${BADGE_OFFSET})`;

export function PhotoMarkers({ src, alt, markers, active, onSelect }: Props) {
  const dim = (idx: number) => (active !== null && active !== idx ? 'opacity-40' : '');
  return (
    <div className="relative overflow-hidden rounded-2xl bg-line">
      <img src={src} alt={alt} className="block w-full" />
      {markers.map((m, idx) =>
        m.box ? (
          <div
            key={`area-${idx}`}
            data-testid={`marker-area-${m.n}`}
            style={{
              left: `${m.box.x0 * 100}%`,
              top: `${m.box.y0 * 100}%`,
              width: `${(m.box.x1 - m.box.x0) * 100}%`,
              height: `${(m.box.y1 - m.box.y0) * 100}%`,
            }}
            className={`pointer-events-none absolute rounded-lg border-accent-ink transition ${
              active === idx ? 'border-[3px] bg-accent/35' : 'border-2 bg-accent/20'
            } ${dim(idx)}`}
          />
        ) : null,
      )}
      {markers.map((m, idx) => (
        <button
          key={idx}
          type="button"
          aria-label={`Marker ${m.n}`}
          aria-pressed={active === idx}
          onClick={() => onSelect(idx)}
          style={m.box ? { left: inset(m.x), top: inset(m.y) } : { left: `${m.x * 100}%`, top: `${m.y * 100}%` }}
          className={`absolute grid h-8 w-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full border-2 border-white text-sm font-bold shadow-md transition ${
            active === idx ? 'scale-125 bg-accent-ink text-white' : 'bg-accent text-accent-ink'
          } ${dim(idx)}`}
        >
          {m.n}
        </button>
      ))}
    </div>
  );
}
