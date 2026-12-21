// The organ's fixed facts: the pedalboard the player walks on, the stops on
// the jambs, the wind valves, the tunings and how well two notes agree.
// Everything else (the hall, the sound, the rules) reads from here.

/** Twenty-five keys, C3 to C5, laid out like a real pedalboard scaled up to a floor. */
export const KEY_COUNT = 25;
export const FIRST_MIDI = 48;
/** Width of one white key, in metres. The player is about 1.7 m tall. */
export const WHITE_W = 3;
export const WHITE_COUNT = 15;
export const BOARD_LEFT = -(WHITE_W * WHITE_COUNT) / 2;
/** The white keys run from the back (z = BOARD_BACK) to the front (z = BOARD_FRONT). */
export const BOARD_BACK = -7;
export const BOARD_FRONT = 6;
/** The black keys only cover the back part of the board. */
export const BLACK_FRONT = -1;
export const BLACK_W = 1.8;
/** Height of the top of a white key, and of a black key, when nothing is on it. */
export const WHITE_TOP = 0.4;
export const BLACK_TOP = 1.0;
/** How far a key sinks under the player. */
export const KEY_TRAVEL = 0.22;

const BLACK_PCS = [1, 3, 6, 8, 10];

export interface KeyInfo {
  index: number;
  midi: number;
  pc: number;
  black: boolean;
  /** Centre x and the key's width. */
  x: number;
  width: number;
  /** Back and front edges (z). */
  back: number;
  front: number;
  top: number;
}

export const KEYS: KeyInfo[] = (() => {
  const keys: KeyInfo[] = [];
  let white = 0;
  for (let i = 0; i < KEY_COUNT; i += 1) {
    const midi = FIRST_MIDI + i;
    const pc = midi % 12;
    const black = BLACK_PCS.indexOf(pc) >= 0;
    if (black) {
      keys.push({ index: i, midi, pc, black, x: BOARD_LEFT + WHITE_W * white, width: BLACK_W, back: BOARD_BACK, front: BLACK_FRONT, top: BLACK_TOP });
    } else {
      keys.push({ index: i, midi, pc, black, x: BOARD_LEFT + WHITE_W * (white + 0.5), width: WHITE_W - 0.1, back: BOARD_BACK, front: BOARD_FRONT, top: WHITE_TOP });
      white += 1;
    }
  }
  return keys;
})();

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export type Tuning = 'pentatonic' | 'chromatic';

const PENTATONIC = [0, 2, 4, 7, 9];

/** The pitch a key sounds in a tuning. In the pentatonic tuning every key lands on C, D, E, G or A. */
export function keyMidi(key: number, tuning: Tuning): number {
  const midi = FIRST_MIDI + key;
  if (tuning === 'chromatic') return midi;
  const pc = midi % 12;
  let best = 0;
  let bestDistance = 99;
  for (const p of [...PENTATONIC, 12]) {
    const d = Math.abs(p - pc);
    if (d < bestDistance) { bestDistance = d; best = p; }
  }
  return midi - pc + best;
}

export function midiFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/** How well two pitches agree, 0 (a grinding second) to 1 (unison or octave). */
const AGREEMENT = [1, 0.1, 0.4, 0.75, 0.8, 0.85, 0.15, 0.95, 0.7, 0.8, 0.4, 0.1];
export function agreement(a: number, b: number): number {
  return AGREEMENT[(((a - b) % 12) + 12) % 12];
}

export type StopId = 'principal' | 'flute' | 'bourdon' | 'trumpet' | 'mixture' | 'celeste' | 'tremulant' | 'zimbel';

export interface StopInfo {
  id: StopId;
  name: string;
  /** The pitch marking on the knob, as on a real organ. */
  foot: string;
  /** What the stop does, said once when it is first drawn. */
  hint: string;
  color: string;
  /** Tonal stops add a rank of pipes to every note; the other two change how the whole organ moves. */
  tonal: boolean;
}

export const STOPS: StopInfo[] = [
  { id: 'principal', name: 'Principal', foot: "8'", hint: 'Principal: the plain singing voice of the organ.', color: '#e8c77a', tonal: true },
  { id: 'flute', name: 'Flute', foot: "4'", hint: 'Flute: a soft breathy voice an octave up.', color: '#9fd8c8', tonal: true },
  { id: 'bourdon', name: 'Bourdon', foot: "16'", hint: 'Bourdon: a deep hum an octave below everything.', color: '#8fa3e6', tonal: true },
  { id: 'trumpet', name: 'Trumpet', foot: "8'", hint: 'Trumpet: a bright brassy reed. Loud.', color: '#f08a5d', tonal: true },
  { id: 'mixture', name: 'Mixture', foot: 'IV', hint: 'Mixture: high fifths and octaves that make it ring.', color: '#f3e9ff', tonal: true },
  { id: 'celeste', name: 'Vox Celeste', foot: "8'", hint: 'Vox Celeste: two pipes a hair apart that shimmer.', color: '#d79ad8', tonal: true },
  { id: 'tremulant', name: 'Tremulant', foot: '', hint: 'Tremulant: the whole wind supply wavers.', color: '#c9e07a', tonal: false },
  { id: 'zimbel', name: 'Zimbelstern', foot: '', hint: 'Zimbelstern: the star above the pipes turns and rings its bells.', color: '#ffd36b', tonal: false },
];

export interface ValveInfo { name: string; /** The name inside a sentence. */ call: string; midi: number[]; x: number; color: string }

/** Three valves behind the pedalboard. Each opens the wind to a drone that holds until it is closed. */
export const VALVES: ValveInfo[] = [
  { name: 'Ground drone (low C)', call: 'ground drone, low C', midi: [36, 24], x: -15, color: '#8fa3e6' },
  { name: 'Fifth drone (G)', call: 'fifth drone, G', midi: [43], x: 0, color: '#e8c77a' },
  { name: 'Choir drone (C and E high)', call: 'choir drone, high C and E', midi: [72, 76], x: 15, color: '#d79ad8' },
];

/** Hue (0 to 1) for a pitch class, so each note has its own light. */
export function noteHue(midi: number): number {
  return ((midi % 12) * 7 % 12) / 12;
}

/** How sweet a set of pitches is together, 0 to 1: the mean agreement of every pair of distinct pitches. null for fewer than two. */
export function harmonyOf(midis: number[]): number | null {
  const unique: number[] = [];
  for (const m of midis) if (unique.indexOf(m) < 0) unique.push(m);
  if (unique.length < 2) return null;
  let sum = 0;
  let count = 0;
  for (let i = 0; i < unique.length; i += 1) {
    for (let j = i + 1; j < unique.length; j += 1) { sum += agreement(Math.max(unique[i], unique[j]), Math.min(unique[i], unique[j])); count += 1; }
  }
  return sum / count;
}

export interface PistonInfo {
  name: string;
  /** What it sets, said when it is stepped on. */
  hint: string;
  /** Indexes into STOPS that this piston draws; every other stop is pushed in. */
  stops: number[];
  color: string;
  x: number;
}

/** The toe pistons: brass studs in the floor just in front of the keys, three each side. Step on one to set a whole registration at once. */
export const PISTON_Z = 7.7;
export const PISTON_R = 0.62;
export const PISTONS: PistonInfo[] = [
  { name: 'Soft', hint: 'Soft: Flute, Vox Celeste and Tremulant.', stops: [1, 5, 6], color: '#9fd8c8', x: -19 },
  { name: 'Choir', hint: 'Choir: Principal, Flute and Vox Celeste.', stops: [0, 1, 5], color: '#d79ad8', x: -15 },
  { name: 'Deep', hint: 'Deep: Bourdon and Principal with the Tremulant.', stops: [2, 0, 6], color: '#8fa3e6', x: -11 },
  { name: 'Bright', hint: 'Bright: Principal, Flute, Mixture and the Zimbelstern.', stops: [0, 1, 4, 7], color: '#ffd36b', x: 11 },
  { name: 'Reed', hint: 'Reed: Trumpet over the Bourdon.', stops: [3, 2], color: '#f08a5d', x: 15 },
  { name: 'Full', hint: 'Full organ: every speaking stop at once.', stops: [0, 1, 2, 3, 4, 5], color: '#e8c77a', x: 19 },
];

/** The pinned barrel that records a phrase and plays it back round and round. */
export const BARREL = { x: -14, z: 12.6, length: 3.2, radius: 0.85 };
/** The longest phrase the barrel holds, in seconds. */
export const BARREL_SECONDS = 20;
