import { screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { annotate } from '../ai/annotate';
import { analysisFixture, metaFixture, synthesizedState } from '../test/fixtures';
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

  expect(screen.getByText('From photo data')).toBeInTheDocument();
  expect(screen.getByText('AI estimate')).toBeInTheDocument();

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

it('explains only the AI-estimated camera settings', () => {
  renderWithSession(<Inspect index={0} />, synthesizedState());
  expect(screen.getByText('Camera settings')).toBeInTheDocument();
  expect(screen.getByText(/How the AI estimated aperture: Everything from the grass/)).toBeInTheDocument();
});

it('omits the estimate explanation when every setting came from the file', () => {
  const start = synthesizedState();
  start.analyses.p1 = {
    state: 'done',
    meta: metaFixture,
    analysis: { ...analysisFixture, settings: { shutter: { value: '1/250s', source: 'exif' } } },
  };
  renderWithSession(<Inspect index={0} />, start);
  expect(screen.queryByText(/How the AI estimated/)).not.toBeInTheDocument();
});

it('says so when no camera settings are available', () => {
  const start = synthesizedState();
  start.analyses.p1 = { state: 'done', meta: metaFixture, analysis: { ...analysisFixture, settings: {} } };
  renderWithSession(<Inspect index={0} />, start);
  expect(screen.getByText('No camera settings could be read or estimated.')).toBeInTheDocument();
});
