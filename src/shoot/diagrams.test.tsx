import { act, render, screen, within } from '@testing-library/react';
import { expect, it, vi } from 'vitest';
import { EasyGuidance } from './EasyGuidance';
import { GuidanceMap } from './GuidanceMap';
import { readGuidance } from './guidance';
import { Visual } from './parts';

it('Easy view names the move and the estimated amount', () => {
  render(<EasyGuidance direction="left" amount="≈ 1 m" />);
  expect(screen.getByRole('img', { name: 'Move a little left. About 1 m.' })).toBeInTheDocument();
});

it('Map view describes the view, the subject step, and that positions are estimates', () => {
  const g = readGuidance({ direction: 'raise', reason: 'More sky.', subject: { step: 'closer' } });
  render(<GuidanceMap guidance={g} />);
  expect(screen.getByRole('img', { name: /^Side view: Raise the camera\. The subject steps toward you\. Positions and distances are estimates/ })).toBeInTheDocument();
});

it('keeps the distance in the scene estimates when the map is too short for the ruler', () => {
  let onResize: ResizeObserverCallback;
  vi.stubGlobal('ResizeObserver', class {
    constructor(callback: ResizeObserverCallback) { onResize = callback; }
    observe() {}
    disconnect() {}
  });
  const guidance = readGuidance({ direction: 'back', reason: 'Include more of the room.', scene: { subject_distance_m: 3.5 } });
  render(<Visual guidance={guidance} view="map" />);
  const resizeMap = (height: number) => {
    act(() => onResize(
      [{ contentRect: new DOMRect(0, 0, 360, height) } as ResizeObserverEntry],
      {} as ResizeObserver,
    ));
  };

  const map = screen.getByRole('img');
  const facts = screen.getByRole('list', { name: 'Scene, estimated from your last shot' });
  resizeMap(132);
  expect(within(map).queryByText('≈ 3.5 m')).toBeNull();
  expect(within(facts).getByText(/3\.5 m away/)).toBeInTheDocument();

  resizeMap(192);
  expect(within(map).getByText('≈ 3.5 m')).toBeInTheDocument();
});
