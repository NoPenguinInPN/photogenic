import { validateAnnotation } from '../lib/json';
import { chatJSON } from '../lib/openrouter';
import type { AboutAnswers, AiResult, Marker, PhotoRecord, Theme } from '../types';
import { annotateSystem, annotateUser } from './prompts';

export async function annotate(photo: PhotoRecord, themes: Theme[], about: AboutAnswers | null): Promise<AiResult<Marker[]>> {
  const ids = themes.map((t) => t.id);
  const { value, meta } = await chatJSON(
    { op: 'annotate', system: annotateSystem(about), user: annotateUser(photo, themes) },
    (raw) => validateAnnotation(raw, ids),
  );
  return { data: value.data, meta, discarded: value.discarded };
}
