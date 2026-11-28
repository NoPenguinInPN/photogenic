import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import App from './App';

it('renders the PhotoGENic wordmark', () => {
  render(<App />);
  expect(screen.getByText('PhotoGENic')).toBeInTheDocument();
});
