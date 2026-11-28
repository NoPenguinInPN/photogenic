import { BackButton } from '../components/BackButton';
import { useEffect, useState } from 'react';
import { CameraFill } from '../components/CameraFill';
import { ErrorPanel } from '../components/ErrorPanel';
import { redirect, navigate } from '../lib/router';
import { usablePhotos, usePipeline } from '../state/pipeline';
import { useSession, type PhotoStatus } from '../state/session';

export function Analyzing() {
  const { state, dispatch } = useSession();
  const { analyzeAll, analyzeOne, runSynthesis } = usePipeline();
  const photos = usablePhotos(state);
  const statusOf = (id: string): PhotoStatus => state.analyses[id] ?? { state: 'idle' };
  const counts = { idle: 0, pending: 0, done: 0, error: 0 };
  photos.forEach((p) => {
    counts[statusOf(p.id).state]++;
  });
  const settled = counts.idle === 0 && counts.pending === 0;
  const processed = counts.done + counts.error;
  const synthesis = state.synthesis;
  const failed = photos.filter((p) => statusOf(p.id).state === 'error');
  const keyFailure = settled
    ? photos.map((p) => statusOf(p.id)).find((s) => s.state === 'error' && (s.kind === 'auth' || s.kind === 'nokey'))
    : undefined;

  useEffect(() => {
    if (counts.idle > 0) void analyzeAll();
  }, [counts.idle, analyzeAll]);

  useEffect(() => {
    if (settled && counts.done >= 2 && synthesis.status === 'idle') void runSynthesis();
  }, [settled, counts.done, synthesis.status, runSynthesis]);

  useEffect(() => {
    if (synthesis.status === 'done') redirect('/summary');
  }, [synthesis.status]);

  const pending = synthesis.status === 'pending';
  const [exiting, setExiting] = useState(false);
  const [showCamera, setShowCamera] = useState(pending);
  useEffect(() => {
    if (!pending) {
      setExiting(false);
      setShowCamera(false);
      return;
    }
    if (showCamera) return;
    setExiting(true);
    const t = setTimeout(() => {
      setExiting(false);
      setShowCamera(true);
    }, 300);
    return () => clearTimeout(t);
  }, [pending]); // eslint-disable-line react-hooks/exhaustive-deps

  const phase = !settled ? 'Processing the photos…' : synthesis.status === 'pending' ? 'Finding common themes…' : null;
  const working = !settled || synthesis.status === 'pending';

  return (
    <div className="space-y-6">
      <BackButton to="/select" />
      <header className="space-y-2">
        <p className="eyebrow">Style summary</p>
        <h1 className="display">Looking at the photos you picked…</h1>
      </header>

      <div
        role="status"
        aria-label={pending ? 'Finding common themes' : `Processed ${processed} of ${photos.length} photos`}
        className="flex flex-col items-center gap-3 py-6"
      >
        {showCamera ? (
          <div className="pg-slide-in grid h-40 w-40 place-items-center">
            <CameraFill />
          </div>
        ) : (
          <div className={`relative grid h-40 w-40 place-items-center ${exiting ? 'pg-slide-out' : ''}`}>
            <svg viewBox="0 0 100 100" className={`absolute inset-0 h-full w-full ${working ? 'animate-spin' : ''}`} aria-hidden="true">
              <circle cx="50" cy="50" r="44" fill="none" strokeWidth="8" className="stroke-line" />
              <circle cx="50" cy="50" r="44" fill="none" strokeWidth="8" strokeLinecap="round" strokeDasharray="70 207" className="stroke-accent-ink" />
            </svg>
            <span className="text-3xl font-bold" aria-hidden="true">{processed}/{photos.length}</span>
          </div>
        )}
        {phase && <p className="text-sm text-muted">{phase}</p>}
      </div>

      {failed.length > 0 && (
        <ul className="card space-y-2">
          {failed.map((p) => {
            const s = statusOf(p.id);
            return (
              <li key={p.id} className="flex items-center gap-3 text-sm">
                <img src={p.thumb} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" />
                <span className="min-w-0 flex-1 truncate">{s.state === 'error' ? `Failed: ${s.message}` : ''}</span>
                <button type="button" className="chip" onClick={() => void analyzeOne(p)}>Retry</button>
                <button type="button" className="chip" onClick={() => dispatch({ type: 'excludePhoto', id: p.id })}>Exclude</button>
              </li>
            );
          })}
        </ul>
      )}

      {keyFailure?.state === 'error' && (
        <ErrorPanel
          title="Your OpenRouter key isn't working"
          message={keyFailure.message}
          kind={keyFailure.kind}
          onRetry={() => failed.forEach((p) => void analyzeOne(p))}
        />
      )}

      {settled && counts.done < 2 && !keyFailure && (
        <ErrorPanel title="Not enough photos analyzed" message="PhotoGENic needs at least 2 analyzed photos to find shared themes. Retry the failed ones or pick different photos.">
          <button type="button" className="btn-secondary" onClick={() => navigate('/select')}>Pick photos</button>
        </ErrorPanel>
      )}

      {synthesis.status === 'error' && <ErrorPanel message={synthesis.message} raw={synthesis.raw} kind={synthesis.kind} onRetry={() => void runSynthesis()} />}
    </div>
  );
}
