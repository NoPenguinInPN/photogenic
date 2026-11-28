import { describe, expect, it } from 'vitest';
import { formatShutter, mergeSettings, normalizeExif } from './exif';

describe('formatShutter', () => {
  it.each([
    [0.001, '1/1000s'],
    [1 / 3, '1/3s'],
    [2, '2s'],
    [1.5, '1.5s'],
    [0, ''],
  ])('%f → %s', (input, out) => expect(formatShutter(input)).toBe(out));
});

describe('normalizeExif', () => {
  it('maps camera tags to display strings', () => {
    expect(normalizeExif({
      ExposureTime: 0.001, FNumber: 2.8, ISO: 400, FocalLength: 50,
      LensModel: 'NIKKOR Z 50mm f/1.8 S', Make: 'NIKON CORPORATION', Model: 'NIKON Z 6_2',
    })).toEqual({
      shutter: '1/1000s', aperture: 'f/2.8', iso: '400', focal: '50mm',
      lens: 'NIKKOR Z 50mm f/1.8 S', camera: 'NIKON CORPORATION NIKON Z 6_2',
    });
  });

  it('prefers the 35mm-equivalent focal length, falling back to FocalLength', () => {
    expect(normalizeExif({ FNumber: 2, FocalLength: 6, FocalLengthIn35mmFormat: 26 })).toEqual({ aperture: 'f/2', focal: '26mm' });
    expect(normalizeExif({ FNumber: 2, FocalLength: 50 })).toEqual({ aperture: 'f/2', focal: '50mm' });
  });

  it('reads ISOSpeedRatings arrays', () => {
    expect(normalizeExif({ ISOSpeedRatings: [800] })).toEqual({ iso: '800' });
  });

  it('returns null without any exposure setting', () => {
    expect(normalizeExif({ Make: 'Apple' })).toBeNull();
    expect(normalizeExif(undefined)).toBeNull();
  });
});

describe('mergeSettings', () => {
  it('lets photo data override estimates field by field', () => {
    expect(mergeSettings(
      { shutter: { value: '1/500s', source: 'estimate' }, aperture: { value: 'f/4', source: 'estimate' } },
      { aperture: 'f/2.8', iso: '400' },
    )).toEqual({
      shutter: { value: '1/500s', source: 'estimate' },
      aperture: { value: 'f/2.8', source: 'exif' },
      iso: { value: '400', source: 'exif' },
    });
  });
});
