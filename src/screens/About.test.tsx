import { screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { renderWithSession } from '../test/utils';
import { About } from './About';

it('Skip stores beginner defaults and moves on', async () => {
  const { state } = renderWithSession(<About />);
  await userEvent.click(screen.getByRole('button', { name: 'Skip' }));
  expect(state().about).toMatchObject({ gear: null, skipped: true });
  expect(Object.values(state().about!.concepts).every((v) => v === 'new')).toBe(true);
  expect(window.location.hash).toBe('#/select');
});

it('Continue stores gear and concept answers', async () => {
  const user = userEvent.setup();
  const { state } = renderWithSession(<About />);
  await user.click(screen.getByRole('button', { name: 'Dedicated camera' }));
  await user.type(screen.getByLabelText(/camera model/i), 'Nikon Z6II');
  await user.click(screen.getByLabelText('Prime'));
  await user.click(within(screen.getByRole('group', { name: 'Rule of thirds' })).getByLabelText('Know it'));
  await user.click(screen.getByRole('button', { name: 'Continue' }));
  expect(state().about).toEqual({
    gear: { kind: 'camera', model: 'Nikon Z6II', lenses: ['prime'] },
    concepts: expect.objectContaining({ ruleOfThirds: 'know', iso: 'new' }),
    skipped: false,
  });
});

it('Back returns to /', async () => {
  window.location.hash = '#/here';
  renderWithSession(<About />);
  await userEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(window.location.hash).toBe('#/');
});
