import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { AiBlock } from './AiBlock';

it('always labels content as AI-generated with model, time, cost, and discards', () => {
  render(
    <AiBlock title="Common themes" source="3 reference photos" meta={{ model: 'google/gemini-2.5-flash', ms: 2100, cost: 0.0012 }} discarded={2}>
      <p>Body</p>
    </AiBlock>,
  );
  expect(screen.getByText('AI-generated')).toBeInTheDocument();
  expect(screen.getByText('From: 3 reference photos')).toBeInTheDocument();
  expect(screen.getByText(/google\/gemini-2.5-flash/)).toBeInTheDocument();
  expect(screen.getByText(/2.1s · \$0.0012/)).toBeInTheDocument();
  expect(screen.getByText(/were adjusted or discarded \(2\)/)).toBeInTheDocument();
});
