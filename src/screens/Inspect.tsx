import { BackButton } from '../components/BackButton';
import { useEffect, useState } from 'react';
import { AiBlock } from '../components/AiBlock';
import { ErrorPanel } from '../components/ErrorPanel';
import { PhotoMarkers } from '../components/PhotoMarkers';
import { Redirect } from '../components/Redirect';
import { spreadMarkers } from '../lib/markers';
import { navigate } from '../lib/router';
import { usablePhotos, usePipeline } from '../state/pipeline';
import { useSession } from '../state/session';

export function Inspect({ index }: { index: number }) {
  const { state } = useSession();
  const { ensureAnnotation } = usePipeline();
  const [active, setActive] = useState<number | null>(null);

  const photos = usablePhotos(state).filter((p) => state.analyses[p.id]?.state === 'done');
  const i = Math.min(Math.max(index, 0), Math.max(photos.length - 1, 0));
  const photo = photos[i];
  const next = photos[i + 1];
  const themes = state.synthesis.status === 'done' ? state.synthesis.data.themes : [];

  useEffect(() => {
    setActive(null);
    if (photo) void ensureAnnotation(photo.id);
    if (next) void ensureAnnotation(next.id);
  }, [photo?.id, next?.id, ensureAnnotation]);

  if (!photo) return <Redirect to="/summary" />;

  const ann = state.annotations[photo.id];
  const numbered =
    ann?.status === 'done'
      ? ann.markers
          .map((m) => ({ ...m, n: themes.findIndex((t) => t.id === m.themeId) + 1 }))
          .filter((m) => m.n > 0)
          .sort((a, b) => a.n - b.n)
          .map((m, id) => ({ ...m, id }))
      : [];
  const pins = numbered.filter((m) => !m.whole);

  return (
    <div className="space-y-5">
      <BackButton to="/summary" />
      <header className="space-y-1">
        <p className="eyebrow">Inspect · photo {i + 1} of {photos.length}</p>
        <h1 className="text-2xl font-bold">Where your themes show up</h1>
      </header>

      <PhotoMarkers src={photo.full} alt={`Reference photo ${i + 1}`} markers={spreadMarkers(pins)} active={active} onSelect={setActive} />

      <nav className="flex items-center justify-between">
        <button type="button" aria-label="Previous photo" className="btn-secondary" disabled={i === 0} onClick={() => navigate(`/inspect/${i - 1}`)}>←</button>
        <span className="text-sm text-muted">{i + 1} / {photos.length}</span>
        <button type="button" aria-label="Next photo" className="btn-secondary" disabled={i >= photos.length - 1} onClick={() => navigate(`/inspect/${i + 1}`)}>→</button>
      </nav>

      {(!ann || ann.status === 'pending') && <p className="card text-sm" role="status">Marking where each theme appears…</p>}
      {ann?.status === 'error' && <ErrorPanel message={ann.message} kind={ann.kind} onRetry={() => void ensureAnnotation(photo.id)} />}
      {ann?.status === 'done' && (
        <AiBlock title="Where the themes appear" source="This photo" meta={ann.meta} discarded={ann.discarded}>
          {numbered.length === 0 ? (
            <p className="text-sm text-muted">None of your themes clearly show up in this photo.</p>
          ) : (
            <ul className="space-y-2">
              {numbered.map((m) => {
                const label = (
                  <span>
                    <span className="font-semibold">{themes[m.n - 1].name}: </span>
                    {m.note}
                  </span>
                );
                return (
                  <li key={m.id}>
                    {m.whole ? (
                      <div className="flex w-full gap-3 rounded-xl p-2 text-sm">
                        <span className="chip h-fit shrink-0">Whole photo</span>
                        {label}
                      </div>
                    ) : (
                      <button
                        type="button"
                        aria-pressed={active === m.id}
                        onClick={() => setActive(m.id)}
                        className={`flex w-full gap-3 rounded-xl p-2 text-left text-sm ${active === m.id ? 'bg-accent' : ''}`}
                      >
                        <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-accent-ink text-xs font-bold text-white">{m.n}</span>
                        {label}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </AiBlock>
      )}

      <button type="button" className="btn-primary w-full" onClick={() => navigate('/confirm')}>Confirm themes →</button>
    </div>
  );
}
