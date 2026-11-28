import type { SettingKey } from '../types';

export function money(n: number | null): string {
  if (n == null) return '—';
  if (n === 0) return '$0.00';
  return `$${n.toFixed(n < 0.01 ? 5 : 4)}`;
}

export function secs(ms: number): string {
  return `${(ms / 1000).toFixed(1)}s`;
}

export function genreLabel(genre: string): string {
  return genre ? genre[0].toUpperCase() + genre.slice(1) : 'Other';
}

export const SETTING_LABELS: Record<SettingKey, string> = {
  shutter: 'Shutter',
  aperture: 'Aperture',
  iso: 'ISO',
  focal: 'Focal length',
};
