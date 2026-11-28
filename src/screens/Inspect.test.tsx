import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { annotate } from '../ai/annotate';
import { metaFixture, synthesizedState } from '../test/fixtures';
import { renderWithSession } from '../test/utils';
import { Inspect } from './Inspect';

vi.mock('../ai/analyzePhoto', () => ({ analyzePhoto: vi.fn() }));
vi.mock('../ai/synthesize', () => ({ synthesize: vi.fn() }));
vi.mock('../ai/annotate', () => ({ annotate: vi.fn() }));

beforeEach(() => {
  vi.resetAllMocks();
  vi.mocked(annotate).mockResolvedValue({
    data: [{ themeId: 'rule-of-thirds', x: 0.66, y: 0.33, note: 'The sun sits on the upper-right third.' }],
    meta: metaFixture,
    discarded: 0,
  });
});

it('annotates the current photo, prefetches the next, and links markers to notes', async () => {
  const user = userEvent.setup();
  renderWithSession(<Inspect index={0} />, synthesizedState());

  expect(await screen.findByText('The sun sits on the upper-right third.')).toBeInTheDocument();
  await waitFor(() => expect(annotate).toHaveBeenCalledTimes(2));

  const marker = screen.getByRole('button', { name: 'Marker 1' });
  await user.click(marker);
  expect(marker).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByRole('button', { name: /Rule of thirds.*upper-right third/ })).toHaveAttribute('aria-pressed', 'true');

  await user.click(screen.getByRole('button', { name: 'Next photo' }));
  expect(window.location.hash).toBe('#/inspect/1');
});

it('offers a retry when annotation fails', async () => {
  vi.mocked(annotate).mockRejectedValue(new Error('timeout'));
  renderWithSession(<Inspect index={1} />, synthesizedState());
  expect(await screen.findByText('timeout')).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Retry' })).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Next photo' })).toBeDisabled();
});

it('does not show per-photo camera settings', () => {
  renderWithSession(<Inspect index={0} />, synthesizedState());
  expect(screen.queryByText('Camera settings')).not.toBeInTheDocument();
  expect(screen.queryByText(/How the AI estimated/)).not.toBeInTheDocument();
  expect(screen.getByRole('button', { name: /Confirm themes/ })).toBeInTheDocument();
});

it('Back returns to /summary', async () => {
  window.location.hash = '#/here';
  renderWithSession(<Inspect index={0} />, synthesizedState());
  await userEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(window.location.hash).toBe('#/summary');
});

it('shows whole-photo notes as a tag without a pin, and keeps located pins linked', async () => {
  const user = userEvent.setup();
  vi.mocked(annotate).mockResolvedValue({
    data: [
      { themeId: 'rule-of-thirds', x: 0.5, y: 0.5, note: 'The palette is warm overall.', whole: true },
      { themeId: 'rule-of-thirds', x: 0.66, y: 0.33, note: 'The sun sits on the upper-right third.' },
    ],
    meta: metaFixture,
    discarded: 0,
  });
  renderWithSession(<Inspect index={0} />, synthesizedState());

  expect(await screen.findByText('The palette is warm overall.')).toBeInTheDocument();
  expect(screen.getByText('Whole photo')).toBeInTheDocument();
  expect(screen.getAllByRole('button', { name: /Marker/ })).toHaveLength(1);

  await user.click(screen.getByRole('button', { name: 'Marker 1' }));
  expect(screen.getByRole('button', { name: /upper-right third/ })).toHaveAttribute('aria-pressed', 'true');
});
