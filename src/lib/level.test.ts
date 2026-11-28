import { describe, expect, it } from 'vitest';
import { CONCEPT_IDS, type ConceptId, type Familiarity } from '../shared/style-profile';
import { CONCEPTS, computeLevel, defaultConcepts } from './level';

function answers(know: number, heard = 0): Record<ConceptId, Familiarity> {
  const out = defaultConcepts();
  CONCEPT_IDS.forEach((id, i) => {
    out[id] = i < know ? 'know' : i < know + heard ? 'heard' : 'new';
  });
  return out;
}

describe('level', () => {
  it('defaults every concept to new', () => {
    expect(Object.values(defaultConcepts())).toEqual(CONCEPT_IDS.map(() => 'new'));
  });

  it('describes every concept id exactly once', () => {
    expect(CONCEPTS.map((c) => c.id)).toEqual([...CONCEPT_IDS]);
  });

  it.each([
    [0, 0, 'beginner'],
    [2, 0, 'beginner'],      // 4
    [2, 1, 'intermediate'],  // 5
    [4, 0, 'intermediate'],  // 8
    [4, 1, 'advanced'],      // 9
    [6, 0, 'advanced'],      // 12
  ])('know=%i heard=%i → %s', (know, heard, level) => {
    expect(computeLevel(answers(know, heard))).toBe(level);
  });
});
