import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it } from 'vitest';
import { BackButton } from './BackButton';

it('navigates to its target', async () => {
  window.location.hash = '#/here';
  render(<BackButton to="/there" />);
  await userEvent.click(screen.getByRole('button', { name: 'Back' }));
  expect(window.location.hash).toBe('#/there');
});

it('shows a custom label', () => {
  render(<BackButton to="/x" label="Home" />);
  expect(screen.getByRole('button', { name: /Home/ })).toHaveTextContent('← Home');
});
