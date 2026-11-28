import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it } from 'vitest';
import { initialState } from '../state/session';
import { analyzedState, synthesizedState } from '../test/fixtures';
import { renderWithSession } from '../test/utils';
import { resumeRoute, Welcome } from './Welcome';

describe('resumeRoute', () => {
  it('picks the furthest step reached', () => {
    expect(resumeRoute(initialState)).toBeNull();
    expect(resumeRoute({ ...initialState, about: { gear: null, concepts: {} as never, skipped: true } })).toBe('/select');
    expect(resumeRoute(analyzedState())).toBe('/analyzing');
    expect(resumeRoute(synthesizedState())).toBe('/summary');
  });
});

describe('Welcome', () => {
  it('starts a new session at About you', async () => {
    renderWithSession(<Welcome />);
    await userEvent.click(screen.getByRole('button', { name: 'Start' }));
    expect(window.location.hash).toBe('#/about');
  });

  it('offers to continue an existing session', async () => {
    renderWithSession(<Welcome />, analyzedState());
    await userEvent.click(screen.getByRole('button', { name: /continue where you left off/i }));
    expect(window.location.hash).toBe('#/analyzing');
  });
});
