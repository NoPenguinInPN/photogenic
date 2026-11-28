import { screen } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { buildProfile } from '../lib/profile';
import { saveSettings } from '../lib/settings';
import { synthesisFixture, synthesizedState } from '../test/fixtures';
import { renderWithSession } from '../test/utils';
import { Saved } from './Saved';

vi.mock('qrcode', () => ({ default: { toDataURL: vi.fn(async () => 'data:image/png;base64,QR') } }));

const withProfile = () => {
  const profile = buildProfile({ name: 'Golden hills', about: null, synthesis: synthesisFixture, selectedThemeIds: ['rule-of-thirds'] });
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

it('explains how to get a QR code when no on-site URL is set', () => {
  renderWithSession(<Saved />, withProfile());
  expect(screen.getByText(/add the on-site app's address/i)).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Copy link' })).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Download .json' })).toBeInTheDocument();
});
