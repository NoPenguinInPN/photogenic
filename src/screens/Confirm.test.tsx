import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { synthesizedState } from '../test/fixtures';
import { renderWithSession } from '../test/utils';
import { Confirm } from './Confirm';

it('builds a profile from the checked themes and the chosen name', async () => {
  const user = userEvent.setup();
  const { state } = renderWithSession(<Confirm />, synthesizedState());
  await user.click(screen.getByRole('checkbox', { name: /deep focus/i }));
  await user.type(screen.getByLabelText(/name this style/i), 'Golden hills');
  await user.click(screen.getByRole('button', { name: 'Confirm' }));
  const profile = state().profile!;
  expect(profile.name).toBe('Golden hills');
  expect(profile.themes.map((t) => t.id)).toEqual(['rule-of-thirds']);
  expect(window.location.hash).toBe('#/saved');
});

it('requires at least one theme', async () => {
  const user = userEvent.setup();
  renderWithSession(<Confirm />, synthesizedState());
  await user.click(screen.getByRole('checkbox', { name: /rule of thirds/i }));
  await user.click(screen.getByRole('checkbox', { name: /deep focus/i }));
  expect(screen.getByRole('button', { name: 'Confirm' })).toBeDisabled();
  expect(screen.getByRole('alert')).toHaveTextContent('Pick at least one theme');
});
