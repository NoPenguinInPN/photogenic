export interface PhotoMarker {
  n: number;
  /** Pin position (already placed). */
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

export function PhotoMarkers({ src, alt, markers, active, onSelect }: Props) {
  const dim = (idx: number) => (active !== null && active !== idx ? 'opacity-40' : '');
  return (
    <div className="relative overflow-hidden rounded-2xl bg-line">
      <img src={src} alt={alt} className="block w-full" />
      {markers.map((m, idx) => (
        <button
          key={idx}
          type="button"
          aria-label={`Marker ${m.n}`}
          aria-pressed={active === idx}
          onClick={() => onSelect(idx)}
          style={{ left: `${m.x * 100}%`, top: `${m.y * 100}%` }}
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
