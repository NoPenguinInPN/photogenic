// The on-site coach, ported from PhotoGENicImport web/v2/main.jsx. One photo in, one suggested
// move out. The style comes from the saved session; calls go through src/lib/openrouter.ts.
import { useEffect, useRef, useState } from 'react';
import { AiTag } from '../components/AiTag';
import { BackButton } from '../components/BackButton';
import { CostBadge } from '../components/CostBadge';
import { openSettings } from '../lib/events';
import { money, secs } from '../lib/format';
import { ApiError } from '../lib/openrouter';
import { navigate } from '../lib/router';
import { coachPhoto, hashFile, PhotoOpenError } from '../shoot/coach';
import { readCameraSettings, settingsSummary, type CameraSettings } from '../shoot/exif';
import { TITLES, type Guidance } from '../shoot/guidance';
import { Glyph, Instruction, PhotoButton, photoLabel, Sheet, SubjectTip, Visual } from '../shoot/parts';
import '../shoot/shoot.css';
import { useSession } from '../state/session';
import type { CallMeta } from '../types';

const VIEW_KEY = 'photogenic-shoot-view';
const AUTO_KEY = 'photogenic-shoot-auto';
const TRY_AGAIN = 'Try again (may cost another request)';

interface Shot { id: string; file: File; url: string; settings: CameraSettings }
type Record_ = { status: 'done'; guidance: Guidance; meta: CallMeta } | { status: 'uncertain' };
interface Problem { title: string; text: string; action: 'settings' | 'credit' | 'retry' | 'retry-cost' | null }

// Memory-only: survives leaving and re-entering the screen, never persisted.
const coached = new Map<string, Record_>();
export const resetCoachedForTests = () => coached.clear();

const read = (key: string) => { try { return localStorage.getItem(key); } catch { return null; } };
const write = (key: string, value: string) => { try { localStorage.setItem(key, value); } catch { /* optional preference */ } };

function problemFor(err: unknown): { problem: Problem; uncertain: boolean } {
  if (err instanceof PhotoOpenError) return { problem: { title: 'Couldn’t use this photo.', text: err.message, action: null }, uncertain: false };
  if (err instanceof ApiError) {
    if (err.kind === 'nokey' || err.kind === 'auth') return { problem: { title: 'Your OpenRouter key needs attention.', text: err.message, action: 'settings' }, uncertain: false };
    if (err.kind === 'credit') return { problem: { title: 'Out of credit.', text: err.message, action: 'credit' }, uncertain: false };
    if (err.kind === 'rate') return { problem: { title: 'Too many requests.', text: err.message, action: 'retry' }, uncertain: false };
    if (err.kind === 'parse') {
      console.warn('Coach reply could not be read:', err.raw);
      return { problem: { title: 'Couldn’t read the coach’s answer.', text: 'The AI replied in an unexpected format.', action: 'retry' }, uncertain: false };
    }
    if (err.kind === 'server') return { problem: { title: 'The coach couldn’t answer.', text: err.message, action: 'retry' }, uncertain: false };
    return { problem: { title: 'Couldn’t confirm the suggestion.', text: `${err.message} It wasn’t retried automatically, because it may already have cost a request.`, action: 'retry-cost' }, uncertain: true };
  }
  return { problem: { title: 'Couldn’t get a suggestion.', text: err instanceof Error ? err.message : String(err), action: 'retry' }, uncertain: false };
}

export function Shoot() {
  const { state } = useSession();
  const profile = state.profile;
  const gear = state.about?.gear ?? null;
  const [shot, setShot] = useState<Shot | null>(null);
  const [result, setResult] = useState<{ guidance: Guidance; meta: CallMeta } | null>(null);
  const [problem, setProblem] = useState<Problem | null>(null);
  const [busy, setBusy] = useState(false);
  const [sheet, setSheet] = useState<null | 'shot' | 'settings'>(null);
  const [rotateDismissed, setRotateDismissed] = useState(false);
  const [view, setView] = useState<'map' | 'easy'>(() => (read(VIEW_KEY) === 'easy' ? 'easy' : 'map'));
  const [auto, setAuto] = useState(() => read(AUTO_KEY) !== 'off');
  const busyRef = useRef(false);
  const holding = useRef(false);
  const currentId = useRef<string | null>(null);

  useEffect(() => write(VIEW_KEY, view), [view]);
  useEffect(() => write(AUTO_KEY, auto ? 'on' : 'off'), [auto]);
  useEffect(() => () => { if (shot) URL.revokeObjectURL(shot.url); }, [shot]);

  if (!profile) return null;

  async function coach(next: Shot) {
    if (!profile) return;
    if (busyRef.current && !holding.current) return;
    busyRef.current = true;
    setBusy(true);
    setProblem(null);
    setResult(null);
    try {
      const done = await coachPhoto(next.file, next.settings, profile);
      coached.set(next.id, { status: 'done', ...done });
      if (next.id === currentId.current) setResult(done);
    } catch (err) {
      const { problem: p, uncertain } = problemFor(err);
      if (uncertain) coached.set(next.id, { status: 'uncertain' });
      else coached.delete(next.id);
      if (next.id === currentId.current) setProblem(p);
    } finally {
      if (!holding.current) {
        busyRef.current = false;
        setBusy(false);
      }
    }
  }

  async function addShot(file: File) {
    if (busyRef.current) return;
    busyRef.current = true;
    setBusy(true);
    setSheet(null);
    try {
      let next: Shot;
      try {
        const [id, settings] = await Promise.all([hashFile(file), readCameraSettings(file)]);
        next = { id, file, url: URL.createObjectURL(file), settings };
      } catch (err) {
        // Keep the previous photo on screen (spec 5); no Retry, it would coach the old shot.
        setResult(null);
        setProblem({ ...problemFor(err).problem, action: null });
        return;
      }
      currentId.current = next.id;
      setShot(next);
      setResult(null);
      setProblem(null);
      const known = coached.get(next.id);
      if (known?.status === 'done') setResult({ guidance: known.guidance, meta: known.meta });
      else if (known?.status === 'uncertain') setProblem({ title: 'This shot’s last suggestion wasn’t confirmed.', text: 'It wasn’t sent again automatically.', action: 'retry-cost' });
      else if (auto) {
        holding.current = true;
        try { await coach(next); } finally { holding.current = false; }
      }
    } finally {
      busyRef.current = false;
      setBusy(false);
    }
  }

  const label = photoLabel(gear);
  let stage;
  if (result && !busy) {
    stage = (
      <div className="stage-grid">
        <Instruction
          eyebrow={<span className="flex items-center gap-2"><AiTag /> <span>{result.meta.model.split('/').pop()} · {secs(result.meta.ms)} · {money(result.meta.cost)}</span></span>}
          title={TITLES[result.guidance.direction]}
          text={result.guidance.reason}
          extra={<><SubjectTip guidance={result.guidance} /><p className="mt-3 text-xs text-muted">Written by AI. It can be wrong.</p></>}
        />
        <Visual guidance={result.guidance} view={view} />
      </div>
    );
  } else if (shot) {
    let instruction;
    if (problem) {
      instruction = (
        <Instruction tone="alert" title={problem.title} text={problem.text}>
          {problem.action === 'settings' && <button type="button" className="button secondary" onClick={openSettings}>Open settings</button>}
          {(problem.action === 'settings' || problem.action === 'credit') && <button type="button" className="button prominent" onClick={() => void coach(shot)}>Get Guidance</button>}
          {problem.action === 'retry' && <button type="button" className="button secondary" onClick={() => void coach(shot)}>Try again</button>}
          {problem.action === 'retry-cost' && <button type="button" className="button secondary" onClick={() => void coach(shot)}>{TRY_AGAIN}</button>}
        </Instruction>
      );
    } else if (busy) {
      instruction = <Instruction title="Looking at your shot…" text="Checking composition and light against your style." />;
    } else {
      instruction = (
        <Instruction title="Shot added." text="Get one move for the next shot.">
          <button type="button" className="button prominent" onClick={() => void coach(shot)}>Get Guidance</button>
        </Instruction>
      );
    }
    stage = (
      <div className="stage-grid">
        {instruction}
        <figure className={`visual shot${busy ? ' is-busy' : ''}`}><img src={shot.url} alt="Your last shot" /></figure>
      </div>
    );
  } else {
    stage = (
      <div className="empty-state" aria-live="polite">
        <Glyph name="camera" />
        <h1>Take your first shot.</h1>
        <p>Then add it here. The coach suggests one move for the next shot.</p>
        {problem && <p role="alert" className="reason"><strong>{problem.title}</strong> {problem.text}</p>}
        <p className="style-note">Coaching toward <strong>{profile.name}</strong>.</p>
        <PhotoButton label={label} gear={gear} onFile={(f) => void addShot(f)} disabled={busy} />
      </div>
    );
  }

  return (
    <div className="shoot">
      <div className="shoot-head">
        <BackButton to="/saved" />
        <span className="text-sm font-semibold">PhotoGENic</span>
      </div>
      {/* The stage is a size container, so it needs a sized parent: this grid cell. */}
      <div className="shoot-body">
        {!rotateDismissed && (
          <p className="rotate-note">
            <span>Turn your phone sideways for the best view.</span>
            <button type="button" className="font-semibold" onClick={() => setRotateDismissed(true)}>Dismiss</button>
          </p>
        )}
        <section className="stage" aria-label="Next-shot coaching">{stage}</section>
      </div>
      <nav className="toolbar" aria-label="Controls">
        <button type="button" className="tool" onClick={() => setSheet('shot')}><Glyph name="photo" /><span>Last Shot</span></button>
        {result && !busy ? (
          <div className="segmented" role="group" aria-label="Guidance view">
            {(['map', 'easy'] as const).map((v) => (
              <button type="button" key={v} aria-pressed={view === v} onClick={() => setView(v)}>{v === 'map' ? 'Map' : 'Easy'}</button>
            ))}
          </div>
        ) : <span />}
        <div className="tool-group">
          {shot && <PhotoButton label="Next Shot" gear={gear} variant="tool" onFile={(f) => void addShot(f)} disabled={busy} />}
          <CostBadge placement="above" />
          <button type="button" className="tool round" aria-label="Shoot settings" onClick={() => setSheet('settings')}><Glyph name="settings" /></button>
        </div>
      </nav>

      {sheet === 'shot' && (
        <Sheet title="Last Shot" onClose={() => setSheet(null)}>
          {shot ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <img src={shot.url} alt="Your last shot" className="w-full rounded-xl" />
              <div className="space-y-2 text-sm">
                <p className="eyebrow">{result ? <AiTag /> : busy ? 'Looking at it…' : 'Not coached yet'}</p>
                <h3 className="text-lg font-bold">{result ? TITLES[result.guidance.direction] : 'No suggestion yet.'}</h3>
                {result && <p>{result.guidance.reason}</p>}
                {settingsSummary(shot.settings) && <p className="text-muted">{settingsSummary(shot.settings)}{shot.settings.Lens || shot.settings.Camera ? ` · ${shot.settings.Lens || shot.settings.Camera}` : ''}</p>}
                {!result && !busy && (!problem || problem.action === 'settings' || problem.action === 'credit') && (
                  <button type="button" className="button prominent" onClick={() => { setSheet(null); void coach(shot); }}>Get Guidance</button>
                )}
                <p className="hint">The original stays on this phone. Coaching sends a smaller copy and its camera settings, never its location.</p>
              </div>
            </div>
          ) : (
            <p className="text-sm text-muted">No shots yet. Add the photo you just took.</p>
          )}
        </Sheet>
      )}

      {sheet === 'settings' && (
        <Sheet title="Shoot settings" onClose={() => setSheet(null)}>
          <label className="flex items-center justify-between gap-3 py-2 text-sm font-semibold">
            Coach After Every Shot
            <input type="checkbox" role="switch" className="h-5 w-5 accent-accent-ink" checked={auto} onChange={(e) => setAuto(e.target.checked)} />
          </label>
          <p className="hint">{auto ? 'Each new shot is sent for one suggestion. Each one is a paid request.' : 'Tap Get Guidance when you want a suggestion.'}</p>
          <h3 className="mt-4 text-sm font-semibold">Your style: {profile.name}</h3>
          <ul className="mt-1 list-inside list-disc text-sm">{profile.themes.map((t) => <li key={t.id}>{t.name}</li>)}</ul>
          {profile.goal && <p className="hint">Your goal: “{profile.goal}”</p>}
          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="btn-secondary" onClick={() => navigate('/confirm')}>Edit style</button>
            <button type="button" className="btn-secondary" onClick={() => { setSheet(null); openSettings(); }}>Key &amp; model</button>
          </div>
        </Sheet>
      )}
    </div>
  );
}
