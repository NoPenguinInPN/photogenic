import { validateSynthesis } from '../lib/json';
import { chatJSON } from '../lib/openrouter';
import type { AboutAnswers, AiResult, PhotoAnalysis, PhotoRecord, Synthesis } from '../types';
import { synthesizeSystem, synthesizeUser } from './prompts';

export const SYNTH_TIMEOUT_MS = 60_000;

export async function synthesize(
  photos: PhotoRecord[],
  analyses: Record<string, PhotoAnalysis>,
  about: AboutAnswers | null,
  goal = '',
): Promise<AiResult<Synthesis>> {
  const ids = photos.map((p) => p.id);
  const { value, meta } = await chatJSON(
    { op: 'synthesize', system: synthesizeSystem(about, goal), user: synthesizeUser(photos, analyses), timeoutMs: SYNTH_TIMEOUT_MS },
    (raw) => validateSynthesis(raw, ids),
  );
  return { data: value.data, meta, discarded: value.discarded };
}
