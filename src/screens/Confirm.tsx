import { AiBlock } from '../components/AiBlock';
import { buildProfile } from '../lib/profile';
import { navigate } from '../lib/router';
import { useSession } from '../state/session';

export function Confirm() {
  const { state, dispatch } = useSession();
  const synthesis = state.synthesis;
  if (synthesis.status !== 'done') return null;
  const chosen = state.selectedThemeIds;

  const confirm = () => {
    const profile = buildProfile({ name: state.profileName, about: state.about, synthesis: synthesis.data, selectedThemeIds: chosen });
    dispatch({ type: 'confirmed', profile });
    navigate('/saved');
  };

  return (
    <div className="space-y-6">
      <header className="space-y-2">
        <p className="eyebrow">Confirm themes</p>
        <h1 className="display">Which of these do you want to pursue?</h1>
        <p className="lead">Your on-site coach will focus on the themes you keep. Uncheck anything that doesn't feel like you.</p>
      </header>

      <AiBlock title="Themes" source={`${synthesis.meta.model} synthesis`} meta={synthesis.meta} discarded={synthesis.discarded}>
        <fieldset className="space-y-2">
          <legend className="sr-only">Themes</legend>
          {synthesis.data.themes.map((t, n) => {
            const on = chosen.includes(t.id);
            return (
              <label key={t.id} className={`card flex cursor-pointer gap-3 ${on ? 'border-accent-ink' : ''}`}>
                <input type="checkbox" className="mt-1 h-5 w-5 accent-accent-ink" checked={on} onChange={() => dispatch({ type: 'toggleTheme', id: t.id })} />
                <span>
                  <span className="font-semibold">{n + 1}. {t.name}</span>
                  <span className="block text-sm text-muted">{t.summary}</span>
                </span>
              </label>
            );
          })}
        </fieldset>
      </AiBlock>

      <label className="field">
        Name this style (optional)
        <input value={state.profileName} onChange={(e) => dispatch({ type: 'setProfileName', name: e.target.value })} placeholder="My style" />
      </label>

      {chosen.length === 0 && <p role="alert" className="text-sm text-danger">Pick at least one theme.</p>}
      <button type="button" className="btn-primary w-full" disabled={chosen.length === 0} onClick={confirm}>Confirm</button>
    </div>
  );
}
