import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { EasyGuidance } from './EasyGuidance';
import { GuidanceMap } from './GuidanceMap';
import { readGuidance } from './guidance';

it('Easy view names the move and the estimated amount', () => {
  render(<EasyGuidance direction="left" amount="≈ 1 m" />);
  expect(screen.getByRole('img', { name: 'Move a little left. About 1 m.' })).toBeInTheDocument();
});

it('Map view describes the view, the subject step, and that positions are estimates', () => {
  const g = readGuidance({ direction: 'raise', reason: 'More sky.', subject: { step: 'closer' } });
  render(<GuidanceMap guidance={g} />);
  expect(screen.getByRole('img', { name: /^Side view: Raise the camera\. The subject steps toward you\. Positions and distances are estimates/ })).toBeInTheDocument();
});
