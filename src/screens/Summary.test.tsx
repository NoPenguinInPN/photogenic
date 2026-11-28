import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { analyzePhoto } from '../ai/analyzePhoto';
import { synthesize } from '../ai/synthesize';
import { ApiError } from '../lib/openrouter';
import { initialState } from '../state/session';
import { analysisFixture, makePhoto, metaFixture, synthesisFixture, synthesizedState } from '../test/fixtures';
import { renderWithSession } from '../test/utils';
import { Summary } from './Summary';

vi.mock('../ai/analyzePhoto', () => ({ analyzePhoto: vi.fn() }));
vi.mock('../ai/synthesize', () => ({ synthesize: vi.fn() }));
vi.mock('../ai/annotate', () => ({ annotate: vi.fn() }));

beforeEach(() => vi.resetAllMocks());

const twoPhotos = () => ({ ...initialState, photos: [makePhoto('p1'), makePhoto('p2')] });

it('analyzes every photo, then shows labeled themes and genre settings', async () => {
  vi.mocked(analyzePhoto).mockResolvedValue({ data: analysisFixture, meta: metaFixture, discarded: 0 });
  vi.mocked(synthesize).mockResolvedValue({ data: synthesisFixture, meta: metaFixture, discarded: 0 });
  const { state } = renderWithSession(<Summary />, twoPhotos());

  expect(await screen.findByText('Rule of thirds')).toBeInTheDocument();
  expect(analyzePhoto).toHaveBeenCalledTimes(2);
  expect(synthesize).toHaveBeenCalledTimes(1);
  expect(state().selectedThemeIds).toEqual(['rule-of-thirds', 'deep-focus']);
  expect(screen.getAllByText('AI-generated').length).toBeGreaterThanOrEqual(2);
  expect(screen.getByText('Photo data + AI estimate')).toBeInTheDocument();
  expect(screen.getByText('Analyzed 2/2')).toBeInTheDocument();
});

it('lets the user retry or exclude a failed photo and waits for two successes', async () => {
  vi.mocked(analyzePhoto).mockImplementation(async (photo) => {
    if (photo.id === 'p2') throw new Error('boom');
    return { data: analysisFixture, meta: metaFixture, discarded: 0 };
  });
  renderWithSession(<Summary />, twoPhotos());
  expect(await screen.findByText('Failed: boom')).toBeInTheDocument();
  expect(screen.getByText(/needs at least 2 analyzed photos/i)).toBeInTheDocument();
  expect(synthesize).not.toHaveBeenCalled();

  vi.mocked(analyzePhoto).mockResolvedValue({ data: analysisFixture, meta: metaFixture, discarded: 0 });
  vi.mocked(synthesize).mockResolvedValue({ data: synthesisFixture, meta: metaFixture, discarded: 0 });
  await userEvent.click(screen.getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('Rule of thirds')).toBeInTheDocument();
});

it('shows the raw answer and a retry when synthesis cannot be read', async () => {
  vi.mocked(analyzePhoto).mockResolvedValue({ data: analysisFixture, meta: metaFixture, discarded: 0 });
  vi.mocked(synthesize).mockRejectedValue(new ApiError("Couldn't read the AI's answer.", 'parse', 'garbled text'));
  renderWithSession(<Summary />, twoPhotos());
  expect(await screen.findByText("Couldn't read the AI's answer.")).toBeInTheDocument();
  expect(screen.getByText('garbled text')).toBeInTheDocument();
});

it('allows exactly one regeneration', async () => {
  vi.mocked(synthesize).mockResolvedValue({ data: synthesisFixture, meta: metaFixture, discarded: 0 });
  const { state } = renderWithSession(<Summary />, synthesizedState());
  await userEvent.click(screen.getByRole('button', { name: /regenerate/i }));
  await waitFor(() => expect(synthesize).toHaveBeenCalledTimes(1));
  expect(state().regenerated).toBe(true);
  expect(screen.queryByRole('button', { name: /regenerate/i })).not.toBeInTheDocument();
});

it('keeps the existing summary and explains when regenerating fails', async () => {
  vi.mocked(synthesize).mockRejectedValue(new Error('boom'));
  renderWithSession(<Summary />, synthesizedState());
  await userEvent.click(screen.getByRole('button', { name: /regenerate/i }));
  expect(await screen.findByText(/Regenerating didn't work \(boom\)/)).toBeInTheDocument();
  expect(screen.getByText('Rule of thirds')).toBeInTheDocument();
});

it('shows one key panel, not "not enough photos", when every photo fails with a rejected key', async () => {
  vi.mocked(analyzePhoto).mockRejectedValue(new ApiError('OpenRouter rejected the key (nope).', 'auth'));
  renderWithSession(<Summary />, twoPhotos());
  expect(await screen.findByText("Your OpenRouter key isn't working")).toBeInTheDocument();
  expect(screen.getByRole('button', { name: 'Open settings' })).toBeInTheDocument();
  expect(screen.queryByText('Not enough photos analyzed')).not.toBeInTheDocument();

  vi.mocked(analyzePhoto).mockResolvedValue({ data: analysisFixture, meta: metaFixture, discarded: 0 });
  vi.mocked(synthesize).mockResolvedValue({ data: synthesisFixture, meta: metaFixture, discarded: 0 });
  const panel = screen.getByText("Your OpenRouter key isn't working").closest('[role="alert"]') as HTMLElement;
  await userEvent.click(within(panel).getByRole('button', { name: 'Retry' }));
  expect(await screen.findByText('Rule of thirds')).toBeInTheDocument();
});
