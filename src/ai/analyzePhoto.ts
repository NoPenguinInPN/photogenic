import { mergeSettings } from '../lib/exif';
import { validateAnalysis } from '../lib/json';
import { chatJSON } from '../lib/openrouter';
import type { Gear } from '../shared/style-profile';
import type { AiResult, PhotoAnalysis, PhotoRecord } from '../types';
import { ANALYZE_SYSTEM, analyzeUser } from './prompts';

export async function analyzePhoto(photo: PhotoRecord, gear: Gear | null): Promise<AiResult<PhotoAnalysis>> {
  const { value, meta } = await chatJSON(
    {
      op: 'analyze',
      system: ANALYZE_SYSTEM,
      user: [
        { type: 'text', text: analyzeUser(gear) },
        { type: 'image_url', image_url: { url: photo.full } },
      ],
    },
    validateAnalysis,
  );
  return {
    data: { ...value.data, settings: mergeSettings(value.data.settings, photo.exif) },
    meta,
    discarded: value.discarded,
  };
}
