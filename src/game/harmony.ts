// Naming what is sounding: a set of pitch classes becomes "C major",
// "A minor seventh" or "G sus4" when it is one, and null when it is not.
import { NOTE_NAMES } from './notes';

const SHAPES: Array<{ steps: number[]; name: string }> = [
  { steps: [0, 2, 4, 7, 9], name: 'pentatonic cloud' },
  { steps: [0, 4, 7, 11], name: 'major seventh' },
  { steps: [0, 3, 7, 10], name: 'minor seventh' },
  { steps: [0, 4, 7, 10], name: 'seventh' },
  { steps: [0, 2, 4, 7], name: 'add nine' },
  { steps: [0, 2, 3, 7], name: 'minor add nine' },
  { steps: [0, 3, 6, 9], name: 'diminished seventh' },
  { steps: [0, 2, 5, 7], name: 'sus2 sus4' },
  { steps: [0, 4, 7], name: 'major' },
  { steps: [0, 3, 7], name: 'minor' },
  { steps: [0, 2, 7], name: 'sus2' },
  { steps: [0, 5, 7], name: 'sus4' },
  { steps: [0, 3, 6], name: 'diminished' },
  { steps: [0, 4, 8], name: 'augmented' },
  { steps: [0, 5, 10], name: 'quartal' },
];

/** The chord a set of pitches makes, or null when it is fewer than three notes or no chord with a name. */
export function chordName(midis: number[]): string | null {
  const pcs: number[] = [];
  for (const m of midis) {
    const pc = ((m % 12) + 12) % 12;
    if (pcs.indexOf(pc) < 0) pcs.push(pc);
  }
  if (pcs.length < 3) return null;
  pcs.sort((a, b) => a - b);
  // The lowest sounding note is preferred as the root when two names fit.
  const lowest = midis.length ? ((Math.min(...midis) % 12) + 12) % 12 : pcs[0];
  const roots = [lowest, ...pcs.filter((p) => p !== lowest)];
  for (const shape of SHAPES) {
    if (shape.steps.length !== pcs.length) continue;
    for (const root of roots) {
      const steps = pcs.map((p) => (p - root + 12) % 12).sort((a, b) => a - b);
      if (steps.every((s, i) => s === shape.steps[i])) return `${NOTE_NAMES[root]} ${shape.name}`;
    }
  }
  return null;
}
