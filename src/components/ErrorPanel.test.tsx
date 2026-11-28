import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { expect, it, vi } from 'vitest';
import { OPEN_SETTINGS_EVENT } from '../lib/events';
import { ErrorPanel } from './ErrorPanel';

it.each(['auth', 'nokey'] as const)('offers Open settings for %s errors and fires the event', async (kind) => {
  const handler = vi.fn();
  window.addEventListener(OPEN_SETTINGS_EVENT, handler);
  render(<ErrorPanel message="bad key" kind={kind} />);
  await userEvent.click(screen.getByRole('button', { name: 'Open settings' }));
  expect(handler).toHaveBeenCalledTimes(1);
  window.removeEventListener(OPEN_SETTINGS_EVENT, handler);
});

it.each([undefined, 'rate', 'parse'] as const)('does not offer Open settings for %s', (kind) => {
  render(<ErrorPanel message="oops" kind={kind} />);
  expect(screen.queryByRole('button', { name: 'Open settings' })).not.toBeInTheDocument();
});
