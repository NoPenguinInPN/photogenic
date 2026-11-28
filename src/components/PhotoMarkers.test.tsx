import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { PhotoMarkers } from './PhotoMarkers';

it('offsets the badge inward when the box corner is near the right/bottom edge', () => {
  render(
    <PhotoMarkers
      src="x.jpg"
      alt="p"
      active={null}
      onSelect={() => {}}
      markers={[
        { n: 1, x: 0.95, y: 0.95, box: { x0: 0.95, y0: 0.95, x1: 1, y1: 1 } },
        { n: 2, x: 0.1, y: 0.1, box: { x0: 0.1, y0: 0.1, x1: 0.3, y1: 0.3 } },
      ]}
    />,
  );
  const edge = screen.getByRole('button', { name: 'Marker 1' });
  expect(edge.style.left).toContain('- ');
  expect(edge.style.top).toContain('- ');
  const normal = screen.getByRole('button', { name: 'Marker 2' });
  expect(normal.style.left).toContain('+ ');
  expect(normal.style.top).toContain('+ ');
});
