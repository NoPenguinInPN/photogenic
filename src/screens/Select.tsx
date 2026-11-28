import { useEffect, useRef, useState } from 'react';
import { readExif } from '../lib/exif';
import { prepareImage } from '../lib/images';
import { navigate } from '../lib/router';
import { useSession } from '../state/session';
import type { PhotoRecord } from '../types';

export const MIN_PICK = 2;
export const MAX_PICK = 12;
export const MAX_LIBRARY = 30;

export function Select() {
  const { state, dispatch } = useSession();
  const [library, setLibrary] = useState<PhotoRecord[]>(state.photos);
  const [selected, setSelected] = useState<string[]>(state.photos.map((p) => p.id));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirming, setConfirming] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (confirming) panelRef.current?.scrollIntoView?.({ block: 'center' });
  }, [confirming]);

  const onFiles = async (files: File[]) => {
    if (!files.length) return;
    setBusy(true);
    setError(null);
    setConfirming(false);
    const room = Math.max(0, MAX_LIBRARY - library.length);
    const batch = files.slice(0, room);
    const added: PhotoRecord[] = [];
    let failed = 0;
    for (const f of batch) {
      try {
        const [img, exif] = await Promise.all([prepareImage(f), readExif(f)]);
        added.push({ id: crypto.randomUUID(), name: f.name, exif, ...img });
      } catch {
        failed++;
      }
    }
    setLibrary((l) => [...l, ...added]);
    setSelected((sel) => [...sel, ...added.map((p) => p.id)].slice(0, MAX_PICK));
    const problems: string[] = [];
    if (failed) problems.push(`${failed} file${failed > 1 ? 's' : ''} couldn't be opened as an image.`);
    if (files.length > batch.length) problems.push(`You can add up to ${MAX_LIBRARY} photos here.`);
    setError(problems.length ? problems.join(' ') : null);
    setBusy(false);
  };

  const toggle = (id: string) => {
    setConfirming(false);
    setSelected((sel) => (sel.includes(id) ? sel.filter((x) => x !== id) : sel.length >= MAX_PICK ? sel : [...sel, id]));
  };

  const commit = (photos: PhotoRecord[]) => {
    dispatch({ type: 'setPhotos', photos });
    setConfirming(false);
    navigate('/analyzing');
  };

  const chosen = library.filter((p) => selected.includes(p.id));
  const changed = chosen.length !== state.photos.length || chosen.some((p) => !state.photos.some((q) => q.id === p.id));
  const hasWork = state.synthesis.status !== 'idle' || Object.values(state.analyses).some((a) => a.state === 'done');
  const newCount = chosen.filter((p) => state.analyses[p.id]?.state !== 'done').length;

  const analyze = () => {
    if (!changed) navigate('/analyzing');
    else if (hasWork) setConfirming(true);
    else commit(chosen);
  };

  const canAnalyze = selected.length >= MIN_PICK && selected.length <= MAX_PICK && !busy;

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="eyebrow">Select inspo</p>
        <h1 className="display">Pick the photos you keep coming back to.</h1>
        <p className="lead">Add screenshots or saved photos, then select {MIN_PICK}–{MAX_PICK} that feel like the style you want.</p>
      </header>

      <label className="btn-secondary w-full cursor-pointer">
        {busy ? 'Adding…' : 'Add photos'}
        <input
          type="file"
          accept="image/*"
          multiple
          className="sr-only"
          disabled={busy}
          onChange={(e) => {
            const files = Array.from(e.target.files ?? []);
            e.target.value = '';
            void onFiles(files);
          }}
        />
      </label>

      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      {confirming && (
        <div ref={panelRef} role="alertdialog" aria-label="Selection changed" className="card space-y-3">
          {newCount > 0 ? (
            <>
              <p className="text-sm">New photos will have to be processed and common themes must be re-identified.</p>
              <p className="text-sm font-semibold">{newCount} new photo(s) to process.</p>
            </>
          ) : (
            <p className="text-sm">Common themes must be re-identified for your new selection.</p>
          )}
          <div className="flex justify-end gap-2">
            <button type="button" className="btn-secondary" onClick={() => setConfirming(false)}>Cancel</button>
            <button type="button" className="btn-primary" onClick={() => commit(chosen)}>Continue</button>
          </div>
        </div>
      )}

      {library.length === 0 ? (
        <p className="card text-center text-sm text-muted">No photos yet. Your screenshots folder works great.</p>
      ) : (
        <ul className="grid grid-cols-3 gap-2">
          {library.map((p) => {
            const on = selected.includes(p.id);
            return (
              <li key={p.id}>
                <button
                  type="button"
                  aria-pressed={on}
                  aria-label={`${on ? 'Deselect' : 'Select'} ${p.name}`}
                  onClick={() => toggle(p.id)}
                  className={`relative block aspect-square w-full overflow-hidden rounded-xl ${on ? 'ring-4 ring-accent-ink' : 'opacity-70'}`}
                >
                  <img src={p.thumb} alt="" className="h-full w-full object-cover" />
                  {on && <span className="absolute right-1 top-1 grid h-6 w-6 place-items-center rounded-full bg-accent-ink text-xs font-bold text-white">✓</span>}
                  {p.exif && <span className="absolute bottom-1 left-1 rounded bg-black/60 px-1.5 py-0.5 text-[10px] font-semibold text-white">Settings</span>}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      <p className="hint">Photos marked “Settings” include camera settings we can read exactly. Most screenshots don't.</p>

      <div className="fixed inset-x-0 bottom-0 border-t border-line bg-bg/95 backdrop-blur">
        <div className="mx-auto flex max-w-xl items-center gap-3 px-4 py-3">
          <p className="flex-1 text-sm">
            {selected.length} selected <span className="text-muted">· pick {MIN_PICK}–{MAX_PICK}</span>
          </p>
          <button type="button" className="btn-primary" disabled={!canAnalyze} onClick={analyze}>
            Analyze
          </button>
        </div>
      </div>
    </div>
  );
}
