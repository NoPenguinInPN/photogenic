import { useEffect } from 'react';
import { AiBlock } from '../components/AiBlock';
import { ErrorPanel } from '../components/ErrorPanel';
import { SourceTag } from '../components/SourceTag';
import { genreLabel, SETTING_LABELS } from '../lib/format';
import { navigate } from '../lib/router';
import { usablePhotos, usePipeline } from '../state/pipeline';
import { useSession, type PhotoStatus } from '../state/session';
import { SETTING_KEYS } from '../types';

export function Summary() {
  const { state, dispatch } = useSession();
  const { analyzeAll, analyzeOne, runSynthesis } = usePipeline();
  const photos = usablePhotos(state);
  const statusOf = (id: string): PhotoStatus => state.analyses[id] ?? { state: 'idle' };
  const counts = { idle: 0, pending: 0, done: 0, error: 0 };
  photos.forEach((p) => {
    counts[statusOf(p.id).state]++;
  });
  const settled = counts.idle === 0 && counts.pending === 0;
  const synthesis = state.synthesis;
  const keyFailure = settled
    ? photos.map((p) => statusOf(p.id)).find((s) => s.state === 'error' && (s.kind === 'auth' || s.kind === 'nokey'))
    : undefined;

  useEffect(() => {
    if (counts.idle > 0) void analyzeAll();
  }, [counts.idle, analyzeAll]);

  useEffect(() => {
    if (settled && counts.done >= 2 && synthesis.status === 'idle') void runSynthesis();
  }, [settled, counts.done, synthesis.status, runSynthesis]);

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="eyebrow">Style summary</p>
        <h1 className="display">{synthesis.status === 'done' ? 'Here’s what your photos share.' : 'Looking at your photos…'}</h1>
      </header>

      <section aria-label="Photo analysis progress" className="card">
        <p className="text-sm font-semibold">Analyzed {counts.done}/{photos.length}</p>
        <p className="hint">Genres and subjects below are AI-generated.</p>
        <ul className="mt-3 space-y-2">
          {photos.map((p) => {
            const s = statusOf(p.id);
            return (
              <li key={p.id} className="flex items-center gap-3 text-sm">
                <img src={p.thumb} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" />
                <span className="min-w-0 flex-1 truncate">
                  {s.state === 'done' ? `${genreLabel(s.analysis.genre)} · ${s.analysis.subject}` : s.state === 'error' ? `Failed: ${s.message}` : 'Analyzing…'}
                </span>
                {s.state === 'error' && (
                  <>
                    <button type="button" className="chip" onClick={() => void analyzeOne(p)}>Retry</button>
                    <button type="button" className="chip" onClick={() => dispatch({ type: 'excludePhoto', id: p.id })}>Exclude</button>
                  </>
                )}
              </li>
            );
          })}
        </ul>
      </section>

      {keyFailure?.state === 'error' && (
        <ErrorPanel
          title="Your OpenRouter key isn't working"
          message={keyFailure.message}
          kind={keyFailure.kind}
          onRetry={() => photos.filter((p) => statusOf(p.id).state === 'error').forEach((p) => void analyzeOne(p))}
        />
      )}

      {settled && counts.done < 2 && !keyFailure && (
        <ErrorPanel title="Not enough photos analyzed" message="PhotoGENic needs at least 2 analyzed photos to find shared themes. Retry the failed ones or pick different photos.">
          <button type="button" className="btn-secondary" onClick={() => navigate('/select')}>Pick photos</button>
        </ErrorPanel>
      )}

      {synthesis.status === 'pending' && (
        <p className="card text-sm" role="status">Finding what your photos have in common… this can take up to a minute.</p>
      )}

      {synthesis.status === 'error' && <ErrorPanel message={synthesis.message} raw={synthesis.raw} kind={synthesis.kind} onRetry={() => void runSynthesis()} />}

      {synthesis.status === 'done' && (
        <>
          {synthesis.notice && <p role="status" className="card text-sm">{synthesis.notice}</p>}
          <AiBlock title="Common themes" source={`${counts.done} reference photos`} meta={synthesis.meta} discarded={synthesis.discarded}>
            <ol className="space-y-4">
              {synthesis.data.themes.map((t, n) => (
                <li key={t.id} className="flex gap-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-accent text-sm font-bold text-accent-ink">{n + 1}</span>
                  <div>
                    <p className="font-semibold">{t.name}</p>
                    <p className="text-sm">{t.summary}</p>
                    {t.howTo && (
                      <p className="mt-1 text-sm text-muted">
                        <span className="font-semibold text-ink">How to get it: </span>
                        {t.howTo}
                      </p>
                    )}
                    <p className="mt-1 text-xs text-muted">Seen in {t.photoIds.length} of {counts.done} photos</p>
                  </div>
                </li>
              ))}
            </ol>
          </AiBlock>

          {synthesis.data.genreSettings.length > 0 && (
            <AiBlock title="Settings by genre" source="Photo data and AI estimates" meta={synthesis.meta}>
              <ul className="space-y-3">
                {synthesis.data.genreSettings.map((g) => (
                  <li key={g.genre}>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold">{genreLabel(g.genre)}</span>
                      <SourceTag source={g.source} />
                    </div>
                    <p className="text-sm text-muted">
                      {SETTING_KEYS.filter((k) => g[k]).map((k) => `${SETTING_LABELS[k]} ${g[k]}`).join(' · ') || 'No specific settings'}
                    </p>
                  </li>
                ))}
              </ul>
            </AiBlock>
          )}

          <div className="flex flex-col gap-3">
            <button type="button" className="btn-primary" onClick={() => navigate('/inspect/0')}>Inspect each photo</button>
            <button type="button" className="btn-secondary" onClick={() => navigate('/confirm')}>Skip to confirming themes</button>
            {!state.regenerated && (
              <button
                type="button"
                className="text-sm font-semibold text-accent-ink underline"
                onClick={() => {
                  dispatch({ type: 'markRegenerated' });
                  void runSynthesis();
                }}
              >
                Not right? Regenerate the summary (once)
              </button>
            )}
          </div>
        </>
      )}
    </div>
  );
}
