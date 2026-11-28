import { render } from '@testing-library/react';
import { expect, it } from 'vitest';
import { Redirect } from './Redirect';

it('redirects without adding a history entry', () => {
  window.location.hash = '#/start';
  const before = window.history.length;
  render(<Redirect to="/elsewhere" />);
  expect(window.location.hash).toBe('#/elsewhere');
  expect(window.history.length).toBe(before);
});
