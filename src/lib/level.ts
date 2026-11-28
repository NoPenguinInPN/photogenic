import { CONCEPT_IDS, type ConceptId, type Familiarity, type Level } from '../shared/style-profile';

export const CONCEPTS: Array<{ id: ConceptId; label: string; blurb: string }> = [
  { id: 'ruleOfThirds', label: 'Rule of thirds', blurb: 'Placing the subject along lines that split the frame into thirds.' },
  { id: 'leadingLines', label: 'Leading lines', blurb: 'Lines in the scene, like roads or rails, that guide the eye to the subject.' },
  { id: 'subframing', label: 'Subframing', blurb: 'Framing the subject inside something in the scene, like a doorway or branches.' },
  { id: 'apertureDof', label: 'Aperture & depth of field', blurb: 'How the lens opening controls how much of the scene is sharp or blurred.' },
  { id: 'shutterMotion', label: 'Shutter speed & motion', blurb: 'How long the shutter stays open, which freezes or blurs movement.' },
  { id: 'iso', label: 'ISO', blurb: "The camera's sensitivity to light, traded against grain." },
];

const SCORE: Record<Familiarity, number> = { know: 2, heard: 1, new: 0 };

export function defaultConcepts(): Record<ConceptId, Familiarity> {
  return Object.fromEntries(CONCEPT_IDS.map((id) => [id, 'new'])) as Record<ConceptId, Familiarity>;
}

export function computeLevel(concepts: Record<ConceptId, Familiarity>): Level {
  const total = CONCEPT_IDS.reduce((sum, id) => sum + SCORE[concepts[id] ?? 'new'], 0);
  if (total <= 4) return 'beginner';
  if (total <= 8) return 'intermediate';
  return 'advanced';
}
