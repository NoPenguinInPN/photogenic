import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import App from './App';
import { openSettings } from './lib/events';
import { getSettings, saveSettings } from './lib/settings';

it('opens settings when there is no key, and saving a key closes it', async () => {
  vi.stubEnv('VITE_OPENROUTER_KEY', '');
  const user = userEvent.setup();
  render(<App />);
  const dialog = await screen.findByRole('dialog', { name: 'Settings' });
  expect(within(dialog).getByText(/needs an OpenRouter key/i)).toBeInTheDocument();
  await user.type(within(dialog).getByLabelText(/OpenRouter API key/i), 'sk-or-abc');
  await user.click(within(dialog).getByRole('button', { name: 'Save' }));
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  expect(getSettings().apiKey).toBe('sk-or-abc');
});

it('shows the wordmark and cost, and redirects unknown routes home', async () => {
  saveSettings({ apiKey: 'sk-test' });
  window.location.hash = '#/nowhere';
  render(<App />);
  expect(await screen.findByText('PhotoGENic')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: /spent \$0\.00/i })).toBeInTheDocument();
  await waitFor(() => expect(window.location.hash).toBe('#/'));
});

it('opens settings when the open-settings event fires', async () => {
  saveSettings({ apiKey: 'sk-test' });
  render(<App />);
  expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  act(() => openSettings());
  expect(await screen.findByRole('dialog', { name: 'Settings' })).toBeInTheDocument();
});
