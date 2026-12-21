// The hall's own music bed: a soft, slow pad of open chords that drifts under
// everything, on the title screen and through the whole recital. It is made of
// plain sine and triangle tones through a dark filter into the stone reverb,
// so it reads as air moving in the case of a great organ rather than as a
// second instrument. It follows play: when the player sounds a note, the next
// chord of the bed is built on that note, so the bed always agrees with them.
// When the organ is loud the bed steps back.
import { midiFreq } from './notes';

export interface Bed {
  /** The pitch the player sounded last; the next chord of the bed is built on it. */
  focus(midi: number): void;
  /** level: how loud the organ is, 0 to 1. wind: how much wind is left, 0 to 1. */
  update(dt: number, level: number, wind: number): void;
}

interface PadNote { gain: GainNode; oscs: OscillatorNode[] }

/** Roots the bed wanders between when the player has played nothing lately. */
const IDLE_ROOTS = [0, 7, 2, 9, 5];
/** A chord of the bed above its root: an open fifth with the octave and the ninth. */
const SHAPE = [0, 7, 12, 14];
/** High glass notes over the bed (C pentatonic). */
const GLINTS = [72, 74, 76, 79, 81, 84];

export function createBed(ctx: AudioContext, dry: AudioNode, reverb: AudioNode): Bed {
  const bus = ctx.createGain();
  bus.gain.value = 0;
  const tone = ctx.createBiquadFilter();
  tone.type = 'lowpass';
  tone.frequency.value = 900;
  tone.Q.value = 0.3;
  const toDry = ctx.createGain();
  toDry.gain.value = 0.35;
  bus.connect(tone);
  tone.connect(toDry).connect(dry);
  tone.connect(reverb);
  // A slow breath on the filter, so the pad never sits still.
  const breath = ctx.createOscillator();
  breath.frequency.value = 0.07;
  const breathDepth = ctx.createGain();
  breathDepth.gain.value = 320;
  breath.connect(breathDepth).connect(tone.frequency);
  breath.start();

  let current: PadNote[] = [];
  let nextChord = 1.5;
  let nextGlint = 6;
  let idleStep = 0;
  let focusPc = -1;
  let sinceFocus = 99;
  let started = false;

  const release = (notes: PadNote[], seconds: number): void => {
    const now = ctx.currentTime;
    for (const n of notes) {
      n.gain.gain.cancelScheduledValues(now);
      n.gain.gain.setValueAtTime(n.gain.gain.value, now);
      n.gain.gain.setTargetAtTime(0, now, seconds / 3);
      for (const o of n.oscs) o.stop(now + seconds * 1.5);
    }
  };

  const chord = (root: number): void => {
    const now = ctx.currentTime;
    release(current, 6);
    current = SHAPE.map((step, i) => {
      const f = midiFreq(root + step);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(i === 0 ? 0.11 : 0.075, now + 4.5);
      g.connect(bus);
      const a = ctx.createOscillator();
      a.type = 'sine';
      a.frequency.value = f;
      const b = ctx.createOscillator();
      b.type = 'triangle';
      b.frequency.value = f * (1.002 + 0.001 * i);
      const bLevel = ctx.createGain();
      bLevel.gain.value = 0.35;
      a.connect(g);
      b.connect(bLevel).connect(g);
      a.start(now);
      b.start(now);
      return { gain: g, oscs: [a, b] };
    });
  };

  const glint = (): void => {
    const now = ctx.currentTime;
    const f = midiFreq(GLINTS[Math.floor(Math.random() * GLINTS.length)]);
    const o = ctx.createOscillator();
    o.type = 'sine';
    o.frequency.value = f;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.018, now + 0.6);
    g.gain.exponentialRampToValueAtTime(0.0004, now + 5);
    o.connect(g).connect(reverb);
    o.start(now);
    o.stop(now + 5.2);
  };

  return {
    focus(midi) {
      focusPc = ((midi % 12) + 12) % 12;
      sinceFocus = 0;
    },
    update(dt, level, wind) {
      const now = ctx.currentTime;
      if (!started) {
        started = true;
        bus.gain.setTargetAtTime(1, now, 2);
      }
      sinceFocus += dt;
      // Step back when the organ speaks, and thin out as the wind runs low.
      bus.gain.setTargetAtTime((1 - 0.55 * Math.min(1, level)) * (0.35 + 0.65 * wind), now, 0.6);
      nextChord -= dt;
      if (nextChord <= 0) {
        let pc: number;
        if (focusPc >= 0 && sinceFocus < 14) pc = focusPc;
        else { pc = IDLE_ROOTS[idleStep % IDLE_ROOTS.length]; idleStep += 1; }
        // Roots sit between F2 and E3, under the pedalboard's lowest notes.
        chord(41 + ((pc - 5 + 12) % 12));
        nextChord = 9 + Math.random() * 5;
      }
      nextGlint -= dt;
      if (nextGlint <= 0) {
        glint();
        nextGlint = 5 + Math.random() * 6;
      }
    },
  };
}
