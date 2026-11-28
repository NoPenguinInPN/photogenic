import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { afterEach, expect, it, vi } from 'vitest';
import { chatJSON, getCostLog, resetCostLog } from '../lib/openrouter';
import { buildProfile } from '../lib/profile';
import { saveSettings } from '../lib/settings';
import { synthesisFixture, synthesizedState } from '../test/fixtures';
import { renderWithSession } from '../test/utils';
import { Saved } from './Saved';

vi.mock('qrcode', () => ({ default: { toDataURL: vi.fn(async () => 'data:image/png;base64,QR') } }));

const withProfile = () => {
  const profile = buildProfile({ name: 'Golden hills', about: null, synthesis: synthesisFixture, selectedThemeIds: ['rule-of-thirds'], selectedGenres: [] });
  return { ...synthesizedState(), profile };
};

it('shows a QR code, copy link, and download when the on-site URL is set', async () => {
  saveSettings({ onsiteUrl: 'https://onsite.example/' });
  renderWithSession(<Saved />, withProfile());
  expect(await screen.findByRole('img', { name: /QR code/i })).toHaveAttribute('src', 'data:image/png;base64,QR');
  expect(screen.getByRole('button', { name: 'Copy link' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Download .json' })).toBeInTheDocument();
  expect(screen.getByText('Golden hills')).toBeInTheDocument();
});

it('shows the goal in the profile card when the profile has one', () => {
  const profile = buildProfile({ name: 'Golden hills', about: null, synthesis: synthesisFixture, selectedThemeIds: ['rule-of-thirds'], selectedGenres: [], goal: 'Portraits at dusk' });
  renderWithSession(<Saved />, { ...synthesizedState(), profile });
  expect(screen.getByText('Your goal: “Portraits at dusk”')).toBeInTheDocument();
});

it('explains how to get a QR code when no on-site URL is set', () => {
  renderWithSession(<Saved />, withProfile());
  expect(screen.getByText(/on-site app isn't connected yet/i)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Copy link' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Download .json' })).toBeInTheDocument();
});

it('Start over clears the cost log so the next run starts at zero', async () => {
  resetCostLog();
  saveSettings({ apiKey: 'sk-test' });
  const body = { model: 'm', choices: [{ message: { content: '{}' } }], usage: { cost: 0.001 } };
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, status: 200, statusText: 'ok', json: async () => body } as unknown as Response));
  await chatJSON({ op: 'x', system: 's', user: 'u' }, (raw) => raw);
  expect(getCostLog()).toHaveLength(1);
  renderWithSession(<Saved />, withProfile());
  await userEvent.click(screen.getByRole('button', { name: 'Start over' }));
  expect(getCostLog()).toHaveLength(0);
});

it('revokes the download URL after a delay, not immediately', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const create = vi.fn(() => 'blob:x');
  const revoke = vi.fn();
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: create, revokeObjectURL: revoke }));
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
  renderWithSession(<Saved />, withProfile());
  await userEvent.click(screen.getByRole('button', { name: 'Download .json' }));
  expect(revoke).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1000);
  expect(revoke).toHaveBeenCalledWith('blob:x');
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

it('Back returns to /confirm', async () => {
  window.location.hash = '#/here';
  renderWithSession(<Saved />, withProfile());
  await userEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(window.location.hash).toBe('#/confirm');
});
