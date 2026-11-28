import { BackButton } from '../components/BackButton';
import QRCode from 'qrcode';
import { useEffect, useState } from 'react';
import { ONSITE_APP_URL } from '../config';
import { money } from '../lib/format';
import { resetCostLog, sessionTotal } from '../lib/openrouter';
import { fitsInQr, handoffLink, profileFileName } from '../lib/profile';
import { navigate } from '../lib/router';
import { getSettings } from '../lib/settings';
import { useSession } from '../state/session';

export function Saved() {
  const { state, dispatch } = useSession();
  const profile = state.profile;
  const onsiteUrl = getSettings().onsiteUrl.trim() || ONSITE_APP_URL;
  const link = profile && onsiteUrl ? handoffLink(onsiteUrl, profile) : null;
  const qrOk = link !== null && fitsInQr(link);
  const [qr, setQr] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let alive = true;
    setQr(null);
    if (link && qrOk) {
      QRCode.toDataURL(link, { margin: 1, width: 280, errorCorrectionLevel: 'L' })
        .then((url) => alive && setQr(url))
        .catch(() => alive && setQr(null));
    }
    return () => {
      alive = false;
    };
  }, [link, qrOk]);

  if (!profile) return null;

  const copy = async () => {
    if (!link) return;
    try {
      await navigator.clipboard.writeText(link);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  const download = () => {
    const blob = new Blob([JSON.stringify(profile, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = profileFileName(profile);
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <div className="space-y-6 text-center">
      <BackButton to="/confirm" />
      <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-accent text-3xl text-accent-ink" aria-hidden="true">✓</div>
      <header className="space-y-2">
        <p className="eyebrow">Saved</p>
        <h1 className="display">Ready to assist your photoshoot.</h1>
      </header>

      <section className="card text-left">
        <p className="text-lg font-bold">{profile.name}</p>
        <p className="hint">Level: {profile.user.level} · {profile.themes.length} theme{profile.themes.length > 1 ? 's' : ''}</p>
        {profile.goal && <p className="mt-1 text-sm text-muted">Your goal: “{profile.goal}”</p>}
        <ul className="mt-2 list-inside list-disc text-sm">
          {profile.themes.map((t) => <li key={t.id}>{t.name}</li>)}
        </ul>
      </section>

      {!onsiteUrl && <p className="card text-sm">The on-site app isn't connected yet. Download your style as a .json for now.</p>}
      {link && !qrOk && <p className="card text-sm">This profile is too large for a QR code. Copy the link or download the file instead.</p>}
      {qr && (
        <figure className="space-y-2">
          <img src={qr} alt="QR code for the on-site app" className="mx-auto h-64 w-64 rounded-xl bg-white p-2" />
          <figcaption className="text-sm text-muted">Scan with your phone to load this style into the on-site app.</figcaption>
        </figure>
      )}

      <div className="flex flex-col gap-3">
        {link && (
          <button type="button" className="btn-primary" onClick={() => void copy()}>
            {copied ? 'Link copied' : 'Copy link'}
          </button>
        )}
        <button type="button" className="btn-secondary" onClick={download}>Download .json</button>
        <button
          type="button"
          className="text-sm font-semibold text-accent-ink underline"
          onClick={() => {
            dispatch({ type: 'reset' });
            resetCostLog();
            navigate('/');
          }}
        >
          Start over
        </button>
      </div>
      <p className="hint">AI calls for this session cost {money(sessionTotal())}.</p>
    </div>
  );
}
