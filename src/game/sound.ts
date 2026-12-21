// The organ's voice. Every pipe is a set of oscillators shaped by periodic
// waves; every stop is a gain inside each sounding note, so drawing a stop
// while a key is held adds that rank at once, as on a real organ. The swell
// box is a filter and a gain, the tremulant a slow wobble of the wind, the
// hall a long generated reverb. Everything goes to the kit's output.
import type { Kit } from '../platform/kit/types';
import { createBed } from './bed';
import { STOPS, VALVES, midiFreq } from './notes';

export type Effect = 'stop-in' | 'stop-out' | 'valve' | 'step-stone' | 'step-key' | 'land' | 'blower' | 'chord' | 'piston' | 'latch' | 'barrel-arm' | 'barrel-pin' | 'barrel-stop' | 'jump' | 'wake' | 'discover' | 'new-key';

export interface OrganSound {
  /** Sound a key. accent 0 to 1 (a jump landing is loud). */
  noteOn(key: number, midi: number, accent: number): void;
  noteOff(key: number): void;
  /** Release every note at once. */
  allOff(): void;
  setStop(index: number, drawn: boolean): void;
  setValve(index: number, open: boolean): void;
  /** 0 closed to 1 fully open. */
  setSwell(amount: number): void;
  effect(name: Effect): void;
  /** wind: how much wind the bellows have left, 0 to 1 (the music bed thins as it runs out). */
  update(dt: number, wind: number): void;
  /** The note the player sounded last, which the music bed follows. */
  focus(midi: number): void;
  /** A loud, bright moment for the visuals: 0 to 1. */
  readonly level: number;
}

interface Voice {
  key: number;
  env: GainNode;
  stopGains: GainNode[];
  sources: OscillatorNode[];
  born: number;
  releasing: boolean;
}

/** Loudness of each tonal stop's rank, in the order of STOPS. */
const STOP_LEVEL = [0.2, 0.13, 0.2, 0.1, 0.07, 0.1];
const MAX_VOICES = 10;

export function createOrganSound(kit: Kit): OrganSound {
  const { ctx, out } = kit.audio;

  // ---- the hall --------------------------------------------------------
  const seconds = 5.5;
  const impulse = ctx.createBuffer(2, Math.floor(ctx.sampleRate * seconds), ctx.sampleRate);
  for (let c = 0; c < 2; c += 1) {
    const data = impulse.getChannelData(c);
    let smooth = 0;
    for (let i = 0; i < data.length; i += 1) {
      const t = i / data.length;
      // The tail darkens as it goes, like stone.
      const k = 0.15 + 0.8 * t;
      smooth = smooth * k + (Math.random() * 2 - 1) * (1 - k);
      data[i] = smooth * Math.pow(1 - t, 2.2) * (i < 400 ? i / 400 : 1) * 2.2;
    }
  }
  const reverb = ctx.createConvolver();
  reverb.buffer = impulse;
  const wet = ctx.createGain();
  wet.gain.value = 0.55;
  reverb.connect(wet).connect(out);
  const dry = ctx.createGain();
  dry.gain.value = 0.55;
  dry.connect(out);

  // ---- the organ's wind: tremulant, then the swell box ------------------
  const organBus = ctx.createGain();
  organBus.gain.value = 0.8;
  const trem = ctx.createGain();
  trem.gain.value = 1;
  const tremLfo = ctx.createOscillator();
  tremLfo.frequency.value = 5.4;
  const tremDepth = ctx.createGain();
  tremDepth.gain.value = 0;
  tremLfo.connect(tremDepth).connect(trem.gain);
  tremLfo.start();
  const swellFilter = ctx.createBiquadFilter();
  swellFilter.type = 'lowpass';
  swellFilter.frequency.value = 2200;
  swellFilter.Q.value = 0.4;
  const swellGain = ctx.createGain();
  swellGain.gain.value = 0.7;
  const limiter = ctx.createDynamicsCompressor();
  limiter.threshold.value = -14;
  limiter.ratio.value = 6;
  limiter.attack.value = 0.01;
  limiter.release.value = 0.3;
  organBus.connect(trem).connect(swellFilter).connect(swellGain).connect(limiter);
  limiter.connect(dry);
  limiter.connect(reverb);

  // ---- the pipe shapes ---------------------------------------------------
  const wave = (partials: number[]): PeriodicWave => {
    const real = new Float32Array(partials.length + 1);
    const imag = new Float32Array(partials.length + 1);
    partials.forEach((a, i) => { imag[i + 1] = a; });
    return ctx.createPeriodicWave(real, imag);
  };
  const principalWave = wave([1, 0.5, 0.32, 0.2, 0.12, 0.08, 0.05, 0.03]);
  const fluteWave = wave([1, 0.08, 0.03]);
  const bourdonWave = wave([1, 0, 0.3, 0, 0.12, 0, 0.05]);
  const mixtureWave = wave([0, 0.6, 0.5, 0.45, 0, 0.35, 0, 0.25]);
  const celesteWave = wave([1, 0.6, 0.45, 0.35, 0.28, 0.22, 0.18, 0.14, 0.1, 0.08]);

  const noiseBuffer = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const noiseData = noiseBuffer.getChannelData(0);
  for (let i = 0; i < noiseData.length; i += 1) noiseData[i] = Math.random() * 2 - 1;
  const noise = (): AudioBufferSourceNode => {
    const n = ctx.createBufferSource();
    n.buffer = noiseBuffer;
    n.loop = true;
    return n;
  };

  // ---- the building, always there: the blower's rumble and the air ------
  const rumble = noise();
  const rumbleFilter = ctx.createBiquadFilter();
  rumbleFilter.type = 'lowpass';
  rumbleFilter.frequency.value = 110;
  const rumbleGain = ctx.createGain();
  rumbleGain.gain.value = 0.05;
  rumble.connect(rumbleFilter).connect(rumbleGain).connect(dry);
  rumble.start();
  const air = noise();
  const airFilter = ctx.createBiquadFilter();
  airFilter.type = 'bandpass';
  airFilter.frequency.value = 900;
  airFilter.Q.value = 0.6;
  const airGain = ctx.createGain();
  airGain.gain.value = 0.004;
  air.connect(airFilter).connect(airGain).connect(organBus);
  air.start();

  const drawn: boolean[] = STOPS.map(() => false);
  const voices: Voice[] = [];

  const releaseVoice = (voice: Voice, time: number): void => {
    if (voice.releasing) return;
    voice.releasing = true;
    const now = ctx.currentTime;
    voice.env.gain.cancelScheduledValues(now);
    voice.env.gain.setValueAtTime(voice.env.gain.value, now);
    voice.env.gain.setTargetAtTime(0, now, time / 3);
    for (const s of voice.sources) s.stop(now + time * 1.6 + 0.05);
    setTimeout(() => voice.env.disconnect(), (time * 1.6 + 0.3) * 1000);
  };

  const chiff = (freq: number, amount: number): void => {
    const now = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.frequency.value = Math.min(9000, freq * 4);
    f.Q.value = 3;
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.05 * amount, now + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0005, now + 0.12);
    n.connect(f).connect(g).connect(swellFilter);
    n.start(now, Math.random());
    n.stop(now + 0.2);
  };

  const noteOn = (key: number, midi: number, accent: number): void => {
    const now = ctx.currentTime;
    const existing = voices.find((v) => v.key === key && !v.releasing);
    if (existing) {
      // Struck again while still sounding: swell up for the accent.
      existing.env.gain.cancelScheduledValues(now);
      existing.env.gain.setValueAtTime(existing.env.gain.value, now);
      existing.env.gain.linearRampToValueAtTime(0.75 + accent * 0.5, now + 0.03);
      existing.env.gain.setTargetAtTime(0.75, now + 0.05, 0.25);
      chiff(midiFreq(midi), 0.6 + accent);
      return;
    }
    const live = voices.filter((v) => !v.releasing);
    if (live.length >= MAX_VOICES) releaseVoice(live[0], 0.15);
    const freq = midiFreq(midi);
    const env = ctx.createGain();
    env.gain.setValueAtTime(0, now);
    env.gain.linearRampToValueAtTime(0.75 + accent * 0.45, now + 0.04);
    env.gain.setTargetAtTime(0.75, now + 0.06, 0.3);
    env.connect(organBus);
    const sources: OscillatorNode[] = [];
    const stopGains: GainNode[] = [];
    const rank = (index: number, make: () => AudioNode): void => {
      const g = ctx.createGain();
      g.gain.value = drawn[index] ? STOP_LEVEL[index] : 0;
      make().connect(g);
      g.connect(env);
      stopGains.push(g);
    };
    const osc = (f: number, shape: PeriodicWave | null, type: OscillatorType = 'sine'): OscillatorNode => {
      const o = ctx.createOscillator();
      if (shape) o.setPeriodicWave(shape); else o.type = type;
      o.frequency.value = f;
      o.start(now);
      sources.push(o);
      return o;
    };
    rank(0, () => osc(freq, principalWave));
    rank(1, () => osc(freq * 2, fluteWave));
    rank(2, () => osc(freq / 2, bourdonWave));
    rank(3, () => {
      const o = osc(freq, null, 'sawtooth');
      const f = ctx.createBiquadFilter();
      f.type = 'lowpass';
      f.Q.value = 2;
      f.frequency.setValueAtTime(freq * 2, now);
      f.frequency.linearRampToValueAtTime(Math.min(8000, freq * 9), now + 0.08);
      o.connect(f);
      return f;
    });
    rank(4, () => osc(freq * 2, mixtureWave));
    rank(5, () => {
      const mix = ctx.createGain();
      mix.gain.value = 0.5;
      osc(freq * 1.0035, celesteWave).connect(mix);
      osc(freq * 0.9965, celesteWave).connect(mix);
      return mix;
    });
    voices.push({ key, env, stopGains, sources, born: now, releasing: false });
    chiff(freq, 0.5 + accent);
  };

  const noteOff = (key: number): void => {
    for (const v of voices) if (v.key === key && !v.releasing) releaseVoice(v, 0.5);
  };

  // ---- drones ------------------------------------------------------------
  const drones = VALVES.map((valve) => {
    const g = ctx.createGain();
    g.gain.value = 0;
    g.connect(organBus);
    for (const m of valve.midi) {
      const f = midiFreq(m);
      const a = ctx.createOscillator();
      a.setPeriodicWave(m < 40 ? bourdonWave : m > 60 ? celesteWave : principalWave);
      a.frequency.value = f;
      const level = ctx.createGain();
      level.gain.value = m > 60 ? 0.035 : 0.13;
      a.connect(level).connect(g);
      a.start();
      if (m > 60) {
        const b = ctx.createOscillator();
        b.setPeriodicWave(celesteWave);
        b.frequency.value = f * 1.004;
        b.connect(level);
        b.start();
      }
    }
    return g;
  });

  // ---- the zimbelstern -----------------------------------------------------
  const BELLS = [72, 74, 76, 79, 81, 84, 86, 88];
  let bellIn = 0;
  const bell = (): void => {
    const now = ctx.currentTime;
    const f = midiFreq(BELLS[Math.floor(Math.random() * BELLS.length)] + 12);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(0.045, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0004, now + 1.4);
    g.connect(dry);
    g.connect(reverb);
    for (const [ratio, amp] of [[1, 1], [2.76, 0.4], [5.4, 0.2]]) {
      const o = ctx.createOscillator();
      o.frequency.value = f * ratio;
      const a = ctx.createGain();
      a.gain.value = amp;
      o.connect(a).connect(g);
      o.start(now);
      o.stop(now + 1.5);
    }
  };

  // A short rising figure of two or three bell notes.
  const chime = (midis: number[], gap: number, gain: number): void => {
    const start = ctx.currentTime;
    midis.forEach((m, i) => {
      const now = start + i * gap;
      const f = midiFreq(m);
      const g = ctx.createGain();
      g.gain.setValueAtTime(0, now);
      g.gain.linearRampToValueAtTime(gain, now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.0004, now + 1.8);
      g.connect(dry);
      g.connect(reverb);
      for (const [ratio, amp] of [[1, 1], [2.0, 0.25], [3.0, 0.08]]) {
        const o = ctx.createOscillator();
        o.frequency.value = f * ratio;
        const a = ctx.createGain();
        a.gain.value = amp;
        o.connect(a).connect(g);
        o.start(now);
        o.stop(now + 1.9);
      }
    });
  };

  // ---- the music bed -------------------------------------------------------
  const bed = createBed(ctx, dry, reverb);

  // ---- effects -------------------------------------------------------------
  const thump = (freq: number, drop: number, gain: number, length: number, noiseAmount: number, noiseFreq: number): void => {
    const now = ctx.currentTime;
    const o = ctx.createOscillator();
    o.frequency.setValueAtTime(freq, now);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, freq * drop), now + length);
    const g = ctx.createGain();
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0005, now + length);
    o.connect(g).connect(dry);
    g.connect(reverb);
    o.start(now);
    o.stop(now + length + 0.05);
    if (noiseAmount > 0) {
      const n = ctx.createBufferSource();
      n.buffer = noiseBuffer;
      const f = ctx.createBiquadFilter();
      f.type = 'bandpass';
      f.frequency.value = noiseFreq;
      const ng = ctx.createGain();
      ng.gain.setValueAtTime(noiseAmount, now);
      ng.gain.exponentialRampToValueAtTime(0.0005, now + length * 0.7);
      n.connect(f).connect(ng).connect(dry);
      ng.connect(reverb);
      n.start(now, Math.random());
      n.stop(now + length);
    }
  };
  const hiss = (seconds: number, from: number, to: number, gain: number): void => {
    const now = ctx.currentTime;
    const n = ctx.createBufferSource();
    n.buffer = noiseBuffer;
    const f = ctx.createBiquadFilter();
    f.type = 'bandpass';
    f.Q.value = 1.2;
    f.frequency.setValueAtTime(from, now);
    f.frequency.exponentialRampToValueAtTime(to, now + seconds);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0, now);
    g.gain.linearRampToValueAtTime(gain, now + seconds * 0.3);
    g.gain.linearRampToValueAtTime(0, now + seconds);
    n.connect(f).connect(g).connect(dry);
    g.connect(reverb);
    n.start(now, Math.random());
    n.stop(now + seconds + 0.05);
  };

  const effect = (name: Effect): void => {
    switch (name) {
      case 'stop-in': thump(180, 0.5, 0.25, 0.12, 0.12, 2400); hiss(0.25, 3000, 1200, 0.04); break;
      case 'stop-out': thump(140, 0.7, 0.2, 0.1, 0.1, 1800); break;
      case 'valve': thump(70, 0.8, 0.25, 0.6, 0.05, 300); hiss(1.6, 400, 2400, 0.08); break;
      case 'step-stone': thump(90, 0.6, 0.08, 0.08, 0.05, 1500); break;
      case 'step-key': thump(120, 0.7, 0.1, 0.1, 0.03, 700); break;
      case 'land': thump(70, 0.5, 0.35, 0.3, 0.12, 500); break;
      case 'blower': hiss(3.5, 1400, 120, 0.12); thump(50, 0.5, 0.3, 2.5, 0, 0); break;
      case 'chord': bell(); break;
      case 'piston': thump(260, 0.4, 0.22, 0.07, 0.18, 3400); thump(150, 0.6, 0.16, 0.14, 0.1, 1600); hiss(0.4, 2600, 900, 0.05); break;
      case 'latch': thump(320, 0.6, 0.14, 0.06, 0.12, 4200); break;
      case 'barrel-arm': thump(200, 0.8, 0.16, 0.12, 0.2, 2200); thump(200, 1.2, 0.12, 0.2, 0, 0); break;
      case 'barrel-pin': thump(160, 0.5, 0.2, 0.15, 0.25, 900); bell(); break;
      case 'barrel-stop': thump(110, 0.5, 0.22, 0.3, 0.2, 700); break;
      case 'jump': hiss(0.35, 500, 1600, 0.035); break;
      case 'wake': hiss(2.4, 120, 1100, 0.07); thump(36, 1.8, 0.22, 2.2, 0, 0); break;
      case 'discover': chime([79, 84, 88], 0.16, 0.03); break;
      case 'new-key': chime([91], 0, 0.012); break;
    }
  };

  let swell = 0.4;
  let level = 0;
  const sound: OrganSound = {
    noteOn,
    noteOff,
    allOff() { for (const v of voices) releaseVoice(v, 0.9); },
    setStop(index, on) {
      drawn[index] = on;
      const stop = STOPS[index];
      const now = ctx.currentTime;
      if (stop.tonal) {
        for (const v of voices) {
          const g = v.stopGains[index];
          g.gain.cancelScheduledValues(now);
          g.gain.setTargetAtTime(on ? STOP_LEVEL[index] : 0, now, 0.06);
        }
      } else if (stop.id === 'tremulant') {
        tremDepth.gain.setTargetAtTime(on ? 0.3 : 0, now, 0.2);
      }
    },
    setValve(index, open) {
      const g = drones[index].gain;
      g.cancelScheduledValues(ctx.currentTime);
      g.setTargetAtTime(open ? 1 : 0, ctx.currentTime, open ? 0.6 : 0.4);
    },
    setSwell(amount) { swell = amount; },
    effect,
    focus(midi) { bed.focus(midi); },
    update(dt, wind) {
      const now = ctx.currentTime;
      swellFilter.frequency.setTargetAtTime(700 + 7500 * swell * swell, now, 0.08);
      swellGain.gain.setTargetAtTime(0.45 + 0.55 * swell, now, 0.08);
      for (let i = voices.length - 1; i >= 0; i -= 1) if (voices[i].releasing && now - voices[i].born > 0 && voices[i].env.gain.value < 0.001) voices.splice(i, 1);
      const sounding = voices.filter((v) => !v.releasing).length;
      airGain.gain.setTargetAtTime(0.004 + 0.003 * sounding, now, 0.2);
      if (drawn[7]) {
        bellIn -= dt;
        if (bellIn <= 0) { bell(); bellIn = 0.11 + Math.random() * 0.16; }
      }
      const target = Math.min(1, sounding / 4) * (0.5 + swell * 0.5);
      level += (target - level) * Math.min(1, dt * 6);
      bed.update(dt, level, wind);
      rumbleGain.gain.setTargetAtTime(0.02 + 0.04 * wind, now, 0.5);
    },
    get level() { return level; },
  };
  return sound;
}
