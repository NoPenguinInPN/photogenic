import exifr from 'exifr';
import { SETTING_KEYS, type ExifSettings, type PhotoSettings } from '../types';

const TAGS = ['ExposureTime', 'FNumber', 'ISO', 'ISOSpeedRatings', 'FocalLength', 'FocalLengthIn35mmFormat', 'LensModel', 'Make', 'Model'];

function num(v: unknown): number | undefined {
  return typeof v === 'number' && Number.isFinite(v) && v > 0 ? v : undefined;
}

export function formatShutter(seconds: number): string {
  if (!(seconds > 0)) return '';
  if (seconds >= 1) return `${Number(seconds.toFixed(1))}s`;
  return `1/${Math.round(1 / seconds)}s`;
}

export function normalizeExif(raw: Record<string, unknown> | null | undefined): ExifSettings | null {
  if (!raw) return null;
  const out: ExifSettings = {};
  const exposure = num(raw.ExposureTime);
  if (exposure) out.shutter = formatShutter(exposure);
  const f = num(raw.FNumber);
  if (f) out.aperture = `f/${Number(f.toFixed(1))}`;
  const iso = num(raw.ISO) ?? (Array.isArray(raw.ISOSpeedRatings) ? num(raw.ISOSpeedRatings[0]) : num(raw.ISOSpeedRatings));
  if (iso) out.iso = String(Math.round(iso));
  const focal = num(raw.FocalLengthIn35mmFormat) ?? num(raw.FocalLength);
  if (focal) out.focal = `${Math.round(focal)}mm`;
  if (typeof raw.LensModel === 'string' && raw.LensModel.trim()) out.lens = raw.LensModel.trim();
  const camera = [raw.Make, raw.Model]
    .filter((s): s is string => typeof s === 'string' && s.trim() !== '')
    .map((s) => s.trim())
    .join(' ');
  if (camera) out.camera = camera;
  return out.shutter || out.aperture || out.iso || out.focal ? out : null;
}

export async function readExif(file: Blob): Promise<ExifSettings | null> {
  try {
    return normalizeExif(await exifr.parse(file, TAGS));
  } catch {
    return null;
  }
}

export function mergeSettings(estimate: PhotoSettings, exif: ExifSettings | null): PhotoSettings {
  const out: PhotoSettings = { ...estimate };
  if (exif) {
    for (const key of SETTING_KEYS) {
      const value = exif[key];
      if (value) out[key] = { value, source: 'exif' };
    }
  }
  return out;
}
