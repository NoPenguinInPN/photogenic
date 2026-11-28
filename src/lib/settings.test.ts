import { expect, it } from 'vitest';
import { DEFAULT_MODEL, getSettings, saveSettings } from './settings';

it('returns defaults when nothing is stored', () => {
  expect(getSettings()).toEqual({ apiKey: '', model: DEFAULT_MODEL, onsiteUrl: '' });
});

it('merges and persists patches', () => {
  saveSettings({ apiKey: 'sk-1' });
  saveSettings({ onsiteUrl: 'https://onsite.example/' });
  expect(getSettings()).toEqual({ apiKey: 'sk-1', model: DEFAULT_MODEL, onsiteUrl: 'https://onsite.example/' });
});

it('survives corrupted storage', () => {
  localStorage.setItem('photogenic.settings', '{not json');
  expect(getSettings().model).toBe(DEFAULT_MODEL);
});
