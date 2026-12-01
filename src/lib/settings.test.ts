import { expect, it } from 'vitest';
import { DEFAULT_MODEL, getSettings, saveSettings } from './settings';

it('returns defaults when nothing is stored', () => {
  expect(getSettings()).toEqual({ apiKey: '', model: DEFAULT_MODEL });
});

it('merges and persists patches', () => {
  saveSettings({ apiKey: 'sk-1' });
  saveSettings({ model: 'openai/gpt-4o-mini' });
  expect(getSettings()).toEqual({ apiKey: 'sk-1', model: 'openai/gpt-4o-mini' });
});

it('survives corrupted storage', () => {
  localStorage.setItem('photogenic.settings', '{not json');
  expect(getSettings().model).toBe(DEFAULT_MODEL);
});
