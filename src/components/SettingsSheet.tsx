import { useState, type FormEvent } from 'react';
import { hasKey } from '../lib/openrouter';
import { DEFAULT_MODEL, getSettings, saveSettings } from '../lib/settings';

interface Props {
  reason: 'manual' | 'nokey';
  onClose: () => void;
}

export function SettingsSheet({ reason, onClose }: Props) {
  const initial = getSettings();
  const [apiKey, setApiKey] = useState(initial.apiKey);
  const [model, setModel] = useState(initial.model);
  const [onsiteUrl, setOnsiteUrl] = useState(initial.onsiteUrl);
  const usingDevKey = !initial.apiKey && hasKey();

  const save = (e: FormEvent) => {
    e.preventDefault();
    saveSettings({ apiKey: apiKey.trim(), model: model.trim() || DEFAULT_MODEL, onsiteUrl: onsiteUrl.trim() });
    onClose();
  };

  return (
    <div role="dialog" aria-modal="true" aria-label="Settings" className="fixed inset-0 z-20 flex items-end justify-center bg-black/30 sm:items-center" onClick={onClose}>
      <form onSubmit={save} onClick={(e) => e.stopPropagation()} className="max-h-[90dvh] w-full max-w-md overflow-auto rounded-t-3xl bg-surface p-5 sm:rounded-3xl">
        <h2 className="text-xl font-bold">Settings</h2>
        {reason === 'nokey' && (
          <p className="mt-2 rounded-xl bg-warn-soft p-3 text-sm">PhotoGENic needs an OpenRouter key to analyze photos. Paste yours below.</p>
        )}
        <label className="field">
          OpenRouter API key
          <input type="password" autoComplete="off" value={apiKey} onChange={(e) => setApiKey(e.target.value)} placeholder={usingDevKey ? 'Using the development key' : 'sk-or-…'} />
        </label>
        <p className="hint">Saved only in this browser and sent only to OpenRouter.</p>
        <label className="field">
          Model
          <input value={model} onChange={(e) => setModel(e.target.value)} />
        </label>
        <p className="hint">Must accept images. Default: {DEFAULT_MODEL}.</p>
        <details className="mt-4">
          <summary className="cursor-pointer text-sm font-semibold">Developer</summary>
          <label className="field">
            On-site app URL (override)
            <input type="url" value={onsiteUrl} onChange={(e) => setOnsiteUrl(e.target.value)} placeholder="https://…" />
          </label>
          <p className="hint">Leave empty to use the built-in address.</p>
        </details>
        <div className="mt-5 flex justify-end gap-2">
          <button type="button" className="btn-secondary" onClick={onClose}>Cancel</button>
          <button type="submit" className="btn-primary">Save</button>
        </div>
      </form>
    </div>
  );
}
