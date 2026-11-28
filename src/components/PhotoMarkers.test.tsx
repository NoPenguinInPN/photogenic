import { render, screen } from '@testing-library/react';
import { expect, it } from 'vitest';
import { PhotoMarkers } from './PhotoMarkers';

it('renders circular pins centered on x,y with no area elements', () => {
  render(
    <PhotoMarkers
      src="x.jpg"
      alt="p"
      active={null}
      onSelect={() => {}}
      markers={[
        { n: 1, x: 0.95, y: 0.95, box: { x0: 0.9, y0: 0.9, x1: 1, y1: 1 } },
        { n: 2, x: 0.1, y: 0.2 },
      ]}
    />,
  );
  const a = screen.getByRole('button', { name: 'Marker 1' });
  expect(a).toHaveStyle({ left: '95%', top: '95%' });
  expect(a).toHaveClass('rounded-full', '-translate-x-1/2', '-translate-y-1/2');
  expect(screen.getByRole('button', { name: 'Marker 2' })).toHaveStyle({ left: '10%', top: '20%' });
  expect(screen.queryByTestId('marker-area-1')).not.toBeInTheDocument();
});
