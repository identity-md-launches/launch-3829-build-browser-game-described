// The barrel's rules: it listens, then it plays back what it heard, round and
// round, until it is stopped. No sound or drawing here: the recital in
// index.ts feeds it notes and asks it each frame which pinned notes start and
// stop, so the same voice and the same lights serve live and recorded notes.
import { BARREL_SECONDS } from './notes';

export type BarrelState = 'empty' | 'armed' | 'recording' | 'playing';

export interface Pin { key: number; midi: number; at: number; len: number }

/** What the barrel does this frame: pins that begin sounding and pins that stop. Indexes into `pins`. */
export interface BarrelStep { on: number[]; off: number[] }

export class Barrel {
  state: BarrelState = 'empty';
  pins: Pin[] = [];
  /** Length of one turn, in seconds, once playing. */
  loop = 0;
  /** Seconds into the current turn while playing, or into the recording while recording. */
  phase = 0;
  /** Whole turns played since the phrase was pinned. */
  turns = 0;
  /** Phrases pinned this recital. */
  phrases = 0;
  private open = new Map<number, number>();
  private sounding: boolean[] = [];
  private step: BarrelStep = { on: [], off: [] };

  reset(): void {
    this.state = 'empty';
    this.pins = [];
    this.loop = 0;
    this.phase = 0;
    this.turns = 0;
    this.phrases = 0;
    this.open.clear();
    this.sounding = [];
  }

  /** Ready to listen: recording starts with the next note. */
  arm(): void {
    this.state = 'armed';
    this.pins = [];
    this.phase = 0;
    this.open.clear();
    this.sounding = [];
  }

  /** A key went down. */
  noteOn(key: number, midi: number): void {
    if (this.state === 'armed') { this.state = 'recording'; this.phase = 0; }
    if (this.state !== 'recording') return;
    this.closeKey(key);
    this.open.set(key, this.pins.length);
    this.pins.push({ key, midi, at: this.phase, len: -1 });
  }

  /** A key let go. */
  noteOff(key: number): void {
    if (this.state === 'recording') this.closeKey(key);
  }

  private closeKey(key: number): void {
    const at = this.open.get(key);
    if (at === undefined) return;
    const pin = this.pins[at];
    pin.len = Math.max(0.15, this.phase - pin.at);
    this.open.delete(key);
  }

  /** Stop listening and start playing. False when nothing was recorded, and the barrel is empty again. */
  pin(): boolean {
    if (this.state !== 'recording' || this.pins.length === 0) { this.state = 'empty'; this.pins = []; this.open.clear(); return false; }
    this.loop = Math.max(1.5, this.phase + 0.25);
    for (const pin of this.pins) {
      if (pin.len < 0) pin.len = Math.max(0.15, this.phase - pin.at);
      pin.len = Math.min(pin.len, this.loop - pin.at - 0.05);
      pin.len = Math.max(0.1, pin.len);
    }
    this.open.clear();
    this.sounding = this.pins.map(() => false);
    this.state = 'playing';
    this.phase = 0;
    this.turns = 0;
    this.phrases += 1;
    return true;
  }

  /** Stop playing and forget the phrase. Returns the pins that were sounding, to silence. */
  clear(): number[] {
    const silence: number[] = [];
    this.sounding.forEach((on, i) => { if (on) silence.push(i); });
    this.state = 'empty';
    this.pins = [];
    this.sounding = [];
    this.open.clear();
    return silence;
  }

  /** Seconds left before a recording stops by itself. */
  get left(): number { return Math.max(0, BARREL_SECONDS - this.phase); }

  /** Is pin i sounding now? */
  playing(i: number): boolean { return this.sounding[i] === true; }

  /** Advance by dt. While recording this may pin the phrase itself, when the barrel is full. */
  update(dt: number): BarrelStep {
    const step = this.step;
    step.on.length = 0;
    step.off.length = 0;
    if (this.state === 'recording') {
      this.phase += dt;
      if (this.phase >= BARREL_SECONDS) this.pin();
      return step;
    }
    if (this.state !== 'playing') return step;
    this.phase += dt;
    if (this.phase >= this.loop) { this.phase -= this.loop; this.turns += 1; }
    for (let i = 0; i < this.pins.length; i += 1) {
      const pin = this.pins[i];
      const active = this.phase >= pin.at && this.phase < pin.at + pin.len;
      if (active && !this.sounding[i]) { this.sounding[i] = true; step.on.push(i); }
      else if (!active && this.sounding[i]) { this.sounding[i] = false; step.off.push(i); }
    }
    return step;
  }
}
