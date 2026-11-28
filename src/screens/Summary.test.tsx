import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { synthesize } from '../ai/synthesize';
import { synthesisFixture, metaFixture, synthesizedState } from '../test/fixtures';
import { renderWithSession } from '../test/utils';
import { Summary } from './Summary';

vi.mock('../ai/analyzePhoto', () => ({ analyzePhoto: vi.fn() }));
vi.mock('../ai/synthesize', () => ({ synthesize: vi.fn() }));
vi.mock('../ai/annotate', () => ({ annotate: vi.fn() }));

beforeEach(() => vi.resetAllMocks());

it('shows labeled themes and a notice', () => {
  const start = synthesizedState();
  if (start.synthesis.status === 'done') start.synthesis = { ...start.synthesis, notice: 'Heads up notice' };
  renderWithSession(<Summary />, start);
  expect(screen.getByRole('heading', { name: 'Here’s what these photos have in common.' })).toBeInTheDocument();
  expect(screen.getByText('Rule of thirds')).toBeInTheDocument();
  expect(screen.getByText('Heads up notice')).toBeInTheDocument();
  expect(screen.queryByText('Settings by genre')).not.toBeInTheDocument();
  expect(screen.getAllByText('AI-generated')).toHaveLength(1);
  expect(screen.getByText('Seen in 2 of 2 photos')).toBeInTheDocument();
});

it('allows exactly one regeneration and returns to the spinner screen', async () => {
  vi.mocked(synthesize).mockResolvedValue({ data: synthesisFixture, meta: metaFixture, discarded: 0 });
  window.location.hash = '#/summary';
  const { state } = renderWithSession(<Summary />, synthesizedState());
  await userEvent.click(screen.getByRole('button', { name: /regenerate/i }));
  await waitFor(() => expect(synthesize).toHaveBeenCalledTimes(1));
  expect(state().regenerated).toBe(true);
  expect(screen.queryByRole('button', { name: /regenerate/i })).not.toBeInTheDocument();
  expect(window.location.hash).toBe('#/analyzing');
});

it('counts only usable photos that were analyzed', () => {
  const start = { ...synthesizedState(), excluded: ['p2'] };
  renderWithSession(<Summary />, start);
  expect(screen.getAllByText(/of 1 photos/)).toHaveLength(2);
  expect(screen.getByText(/1 reference photos/)).toBeInTheDocument();
});

it('Back returns to /select', async () => {
  window.location.hash = '#/here';
  renderWithSession(<Summary />, synthesizedState());
  await userEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(window.location.hash).toBe('#/select');
});

it('Change photos goes back to photo selection', async () => {
  window.location.hash = '#/summary';
  renderWithSession(<Summary />, synthesizedState());
  await userEvent.click(screen.getByRole('button', { name: 'Change photos' }));
  expect(window.location.hash).toBe('#/select');
});

it('shows the goal under the heading only when set', () => {
  const { unmount } = renderWithSession(<Summary />, { ...synthesizedState(), goal: 'Portraits at dusk' });
  expect(screen.getByText('Your goal: “Portraits at dusk”')).toBeInTheDocument();
  unmount();
  renderWithSession(<Summary />, synthesizedState());
  expect(screen.queryByText(/Your goal/)).not.toBeInTheDocument();
});
