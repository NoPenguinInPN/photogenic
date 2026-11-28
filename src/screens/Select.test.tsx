import { screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { readExif } from '../lib/exif';
import { prepareImage } from '../lib/images';
import { renderWithSession } from '../test/utils';
import { Select } from './Select';

vi.mock('../lib/images', () => ({ prepareImage: vi.fn() }));
vi.mock('../lib/exif', () => ({ readExif: vi.fn() }));

beforeEach(() => {
  vi.mocked(prepareImage).mockImplementation(async (file) => ({
    full: `data:full-${(file as File).name}`,
    thumb: `data:thumb-${(file as File).name}`,
    width: 1024,
    height: 768,
  }));
  vi.mocked(readExif).mockImplementation(async (file) => ((file as File).name === 'a.jpg' ? { aperture: 'f/2.8' } : null));
});

const file = (name: string) => new File(['x'], name, { type: 'image/jpeg' });

it('adds photos, selects them, and needs at least two to analyze', async () => {
  const user = userEvent.setup();
  const { state } = renderWithSession(<Select />);
  const analyze = screen.getByRole('button', { name: 'Analyze' });
  expect(analyze).toBeDisabled();

  await user.upload(screen.getByLabelText(/add photos/i), [file('a.jpg'), file('b.jpg'), file('c.jpg')]);
  expect(await screen.findByRole('button', { name: 'Deselect a.jpg' })).toBeInTheDocument();
  expect(screen.getByText('Settings')).toBeInTheDocument(); // EXIF badge only on a.jpg

  await user.click(screen.getByRole('button', { name: 'Deselect c.jpg' }));
  expect(screen.getByRole('button', { name: 'Select c.jpg' })).toBeInTheDocument();
  await user.click(analyze);

  expect(state().photos.map((p) => p.name)).toEqual(['a.jpg', 'b.jpg']);
  expect(state().photos[0].exif).toEqual({ aperture: 'f/2.8' });
  expect(window.location.hash).toBe('#/summary');
});

it('reports files that cannot be opened', async () => {
  vi.mocked(prepareImage).mockRejectedValueOnce(new Error('bad'));
  renderWithSession(<Select />);
  await userEvent.upload(screen.getByLabelText(/add photos/i), [file('broken.heic')]);
  expect(await screen.findByRole('alert')).toHaveTextContent("1 file couldn't be opened");
});
