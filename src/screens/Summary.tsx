import { AiBlock } from '../components/AiBlock';
import { SourceTag } from '../components/SourceTag';
import { genreLabel, SETTING_LABELS } from '../lib/format';
import { navigate } from '../lib/router';
import { usablePhotos, usePipeline } from '../state/pipeline';
import { useSession } from '../state/session';
import { SETTING_KEYS } from '../types';

export function Summary() {
  const { state, dispatch } = useSession();
  const { runSynthesis } = usePipeline();
  const synthesis = state.synthesis;
  const doneCount = usablePhotos(state).filter((p) => state.analyses[p.id]?.state === 'done').length;
  if (synthesis.status !== 'done') return null;

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="eyebrow">Style summary</p>
        <h1 className="display">Here’s what your photos share.</h1>
      </header>

      <>
          {synthesis.notice && <p role="status" className="card text-sm">{synthesis.notice}</p>}
          <AiBlock title="Common themes" source={`${doneCount} reference photos`} meta={synthesis.meta} discarded={synthesis.discarded}>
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
                    <p className="mt-1 text-xs text-muted">Seen in {t.photoIds.length} of {doneCount} photos</p>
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
                  navigate('/analyzing');
                }}
              >
                Not right? Regenerate the summary (once)
              </button>
            )}
          </div>
      </>
    </div>
  );
}
