import { expect, it } from 'vitest';
import { genreLabel, money, secs } from './format';

it('formats money', () => {
  expect(money(null)).toBe('—');
  expect(money(0)).toBe('$0.00');
  expect(money(0.00042)).toBe('$0.00042');
  expect(money(0.0123)).toBe('$0.0123');
});
it('formats seconds', () => expect(secs(1234)).toBe('1.2s'));
it('labels genres', () => expect(genreLabel('landscape')).toBe('Landscape'));
