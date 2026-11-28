import { BackButton } from '../components/BackButton';
import { useState } from 'react';
import { ConceptIcon } from '../components/ConceptIcon';
import { CONCEPTS, defaultConcepts } from '../lib/level';
import { navigate } from '../lib/router';
import type { ConceptId, Familiarity, Gear, Lens } from '../shared/style-profile';
import { useSession } from '../state/session';
import type { AboutAnswers } from '../types';

const LENSES: Array<[Lens, string]> = [
  ['kitZoom', 'Kit zoom'],
  ['prime', 'Prime'],
  ['telephoto', 'Telephoto'],
  ['wide', 'Wide-angle'],
];
const CHOICES: Array<[Familiarity, string]> = [
  ['know', 'Know it'],
  ['heard', 'Heard of it'],
  ['new', 'New to me'],
];

export function About() {
  const { state, dispatch } = useSession();
  const prev = state.about;
  const [kind, setKind] = useState<Gear['kind'] | null>(prev?.gear?.kind ?? null);
  const [model, setModel] = useState(prev?.gear?.model ?? '');
  const [lenses, setLenses] = useState<Lens[]>(prev?.gear?.lenses ?? []);
  const [concepts, setConcepts] = useState<Record<ConceptId, Familiarity>>(prev?.concepts ?? defaultConcepts());

  const finish = (about: AboutAnswers) => {
    dispatch({ type: 'setAbout', about });
    navigate('/select');
  };
  const toggleLens = (lens: Lens) => setLenses((ls) => (ls.includes(lens) ? ls.filter((l) => l !== lens) : [...ls, lens]));
  const gear: Gear | null = kind
    ? { kind, ...(model.trim() ? { model: model.trim() } : {}), lenses: kind === 'camera' ? lenses : [] }
    : null;

  return (
    <div className="space-y-8">
      <BackButton to="/" />
      <header className="space-y-2">
        <p className="eyebrow">About you · optional</p>
        <h1 className="display">Tell us how you shoot.</h1>
        <p className="lead">This helps PhotoGENic explain things at the right level and only suggest what your gear can do.</p>
      </header>

      <section className="space-y-3" aria-labelledby="gear-heading">
        <h2 id="gear-heading" className="text-lg font-bold">Your gear</h2>
        <div className="grid grid-cols-2 gap-2">
          {(['phone', 'camera'] as const).map((k) => (
            <button
              key={k}
              type="button"
              aria-pressed={kind === k}
              onClick={() => setKind(kind === k ? null : k)}
              className={`card text-left font-semibold ${kind === k ? 'border-accent-ink ring-2 ring-accent' : ''}`}
            >
              {k === 'phone' ? 'Phone' : 'Dedicated camera'}
            </button>
          ))}
        </div>
        {kind && (
          <label className="field">
            {kind === 'phone' ? 'Phone model (optional)' : 'Camera model (optional)'}
            <input value={model} onChange={(e) => setModel(e.target.value)} placeholder={kind === 'phone' ? 'iPhone 13 mini' : 'Nikon Z6II'} />
          </label>
        )}
        {kind === 'camera' && (
          <fieldset>
            <legend className="text-sm font-semibold">Lenses you have</legend>
            <div className="mt-2 flex flex-wrap gap-2">
              {LENSES.map(([id, label]) => (
                <label key={id} className={`chip cursor-pointer ${lenses.includes(id) ? 'border-accent-ink bg-accent font-semibold' : ''}`}>
                  <input type="checkbox" className="sr-only" checked={lenses.includes(id)} onChange={() => toggleLens(id)} />
                  {label}
                </label>
              ))}
            </div>
          </fieldset>
        )}
      </section>

      <section className="space-y-3" aria-labelledby="concepts-heading">
        <h2 id="concepts-heading" className="text-lg font-bold">Photo concepts</h2>
        <p className="hint">How familiar are these? There are no wrong answers.</p>
        {CONCEPTS.map((c) => (
          <div key={c.id} className="card">
            <fieldset>
              <legend className="font-semibold">{c.label}</legend>
              <div className="mt-2 flex gap-3">
                <ConceptIcon id={c.id} />
                <p className="text-sm text-muted">{c.blurb}</p>
              </div>
              <div className="mt-3 grid grid-cols-3 gap-2">
                {CHOICES.map(([value, label]) => (
                  <label key={value} className={`chip cursor-pointer text-center ${concepts[c.id] === value ? 'border-accent-ink bg-accent font-semibold' : ''}`}>
                    <input
                      type="radio"
                      className="sr-only"
                      name={c.id}
                      value={value}
                      checked={concepts[c.id] === value}
                      onChange={() => setConcepts((cur) => ({ ...cur, [c.id]: value }))}
                    />
                    {label}
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
        ))}
      </section>

      <div className="sticky bottom-0 -mx-4 flex gap-3 border-t border-line bg-bg/95 px-4 py-3 backdrop-blur">
        <button type="button" className="btn-secondary flex-1" onClick={() => finish({ gear: null, concepts: defaultConcepts(), skipped: true })}>
          Skip
        </button>
        <button type="button" className="btn-primary flex-1" onClick={() => finish({ gear, concepts, skipped: false })}>
          Continue
        </button>
      </div>
    </div>
  );
}
