// Walk-in Organ: a pipe organ the size of a cathedral that you walk around
// inside. The floor in front of the pipes is its pedalboard: stand on a key
// and its pipe speaks until you step off. Stops on the two pillars change the
// voice, valves under the pipes open drones, the swell box opens while the
// swell is held, and the latch keeps notes sounding after you walk on, so
// chords can be built by walking. There is no goal but to make something that
// sounds good; a recital ends at the blower lever (or after five minutes).
//
// This file is the rules of a recital. The hall is in hall.ts, the instrument
// in organ.ts, its voice in sound.ts, the fixed facts in notes.ts.
//
// The game has no items: items.json is an empty list and nothing here asks kit.owns.
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import type { Game, GameDefinition, InputState, Kit, RunOptions } from '../platform/kit/types';
import { buildHall, HALL } from './hall';
import { chordName } from './harmony';
import { Motes } from './motes';
import { BLACK_TOP, BOARD_BACK, BOARD_FRONT, BOARD_LEFT, KEYS, KEY_COUNT, KEY_TRAVEL, STOPS, VALVES, WHITE_TOP, WHITE_W, agreement, keyMidi, type Tuning } from './notes';
import { buildOrgan, type Interactable } from './organ';
import { clearOverlay, drawOverlay, type RibbonNote } from './overlay';
import { createOrganSound } from './sound';
import { glow } from './textures';

const EYE = 1.7;
const GRAVITY = 24;
const JUMP = 8.4;
const WALK = 4.6;
const RUN = 8.6;
const RADIUS = 0.35;
const STEP = 0.9;
const RECITAL_SECONDS = 300;
const MAX_LATCHED = 8;
const START = new THREE.Vector3(0, 0, 16);

type Length = 'open' | 'timed';

function setup(kit: Kit): Game {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(70, 16 / 9, 0.1, 400);
  camera.rotation.order = 'YXZ';
  kit.renderer.toneMappingExposure = 1.0;

  const hall = buildHall(kit, scene);
  const organ = buildOrgan(kit, scene);
  const motes = new Motes(kit.quality === 'low' ? 400 : kit.quality === 'medium' ? 900 : 1500, glow(kit));
  scene.add(motes.points);
  const sound = createOrganSound(kit);

  // ---- the recital's state ---------------------------------------------------
  let tuning: Tuning = 'pentatonic';
  let length: Length = 'open';
  const pitches: number[] = KEYS.map((k) => keyMidi(k.index, tuning));
  const keyGlow: number[] = KEYS.map(() => 0);
  const keyDepth: number[] = KEYS.map(() => 0);
  const stopOn: boolean[] = STOPS.map((_, i) => i === 0);
  const stopDraw: number[] = STOPS.map((_, i) => (i === 0 ? 1 : 0));
  const valveOn: boolean[] = VALVES.map(() => false);
  const valveOpen: number[] = VALVES.map(() => 0);
  /** Keys sounding now, pressed or latched, with the ribbon bar each one draws. */
  const sounding = new Map<number, RibbonNote>();
  const latched: number[] = [];
  const ribbon: RibbonNote[] = [];
  const keysFound = new Set<number>();
  const stopsTried = new Set<number>();
  const valvesTried = new Set<number>();
  const chordsFound: string[] = [];
  let lastChord = '';

  const player = new THREE.Vector3();
  let vx = 0;
  let vz = 0;
  let vy = 0;
  let grounded = true;
  let eyeY = EYE;
  let yaw = 0;
  let pitch = 0;
  let bob = 0;
  let stepIn = 0;
  let currentKey = -1;
  let latch = false;
  let swell = 0.4;
  let flash = 0;
  let time = 0;
  let clock = 0;
  let score = 0;
  let progress = 0;
  let notesPlayed = 0;
  let over = false;
  let silentWarned = -99;
  let target: Interactable | null = null;
  let idleAngle = 0.6;
  let lastObjective = '';

  // ---- where the floor is ----------------------------------------------------
  const ground = { h: 0, key: -1 };
  const groundAt = (x: number, z: number): typeof ground => {
    ground.h = 0;
    ground.key = -1;
    if (x < BOARD_LEFT || x > -BOARD_LEFT || z < BOARD_BACK || z > BOARD_FRONT) return ground;
    for (const key of KEYS) {
      if (key.black && z <= key.front && Math.abs(x - key.x) <= key.width / 2) {
        ground.h = BLACK_TOP - KEY_TRAVEL * keyDepth[key.index];
        ground.key = key.index;
        return ground;
      }
    }
    for (const key of KEYS) {
      if (!key.black && Math.abs(x - key.x) <= WHITE_W / 2) {
        ground.h = WHITE_TOP - KEY_TRAVEL * keyDepth[key.index];
        ground.key = key.index;
        return ground;
      }
    }
    return ground;
  };

  const blocked = (x: number, z: number): boolean => {
    if (x < HALL.left || x > HALL.right || z < HALL.back || z > HALL.front) return true;
    for (const o of organ.obstacles) {
      if (x > o.minX - RADIUS && x < o.maxX + RADIUS && z > o.minZ - RADIUS && z < o.maxZ + RADIUS) return true;
    }
    return groundAt(x, z).h > player.y + STEP;
  };

  // ---- notes -------------------------------------------------------------------
  const droneMidis = (): number[] => {
    const list: number[] = [];
    VALVES.forEach((v, i) => { if (valveOn[i]) list.push(...v.midi); });
    return list;
  };
  const soundingMidis = (): number[] => {
    const list = droneMidis();
    sounding.forEach((_, k) => list.push(pitches[k]));
    return list;
  };
  const tonalDrawn = (): number => STOPS.filter((s, i) => s.tonal && stopOn[i]).length;

  const closeBar = (k: number): void => {
    const bar = sounding.get(k);
    if (bar && bar.end < 0) bar.end = time;
  };

  const release = (k: number): void => {
    sound.noteOff(k);
    closeBar(k);
    sounding.delete(k);
    const at = latched.indexOf(k);
    if (at >= 0) latched.splice(at, 1);
  };

  const checkChord = (): void => {
    const name = chordName(soundingMidis());
    if (!name || name === lastChord) { if (!name) lastChord = ''; return; }
    lastChord = name;
    if (chordsFound.indexOf(name) >= 0) return;
    chordsFound.push(name);
    score += 120;
    flash = 1;
    sound.effect('chord');
    kit.hud.say(`A new chord: ${name}`, 3.5);
  };

  const pressKey = (k: number, accent: number): void => {
    const midi = pitches[k];
    const others = soundingMidis();
    const mine = sounding.get(k);
    let sum = 0;
    let count = 0;
    for (const m of others) {
      if (mine && m === midi) continue;
      sum += agreement(m, midi);
      count += 1;
    }
    const consonance = count ? sum / count : 0.6;
    const at = latched.indexOf(k);
    if (at >= 0) latched.splice(at, 1);
    sound.noteOn(k, midi, accent);
    closeBar(k);
    const bar: RibbonNote = { midi, start: time, end: -1 };
    ribbon.push(bar);
    if (ribbon.length > 80) ribbon.shift();
    sounding.set(k, bar);
    notesPlayed += 1;
    const voiced = tonalDrawn();
    if (voiced > 0) score += Math.round((4 + 16 * consonance) * (1 + 0.1 * voiced) * (0.8 + 0.4 * swell));
    if (!keysFound.has(k)) { keysFound.add(k); score += 15; }
    if (voiced === 0 && time - silentWarned > 12) {
      silentWarned = time;
      kit.hud.say('No stops are drawn, so the pipes are silent. Pull a knob on the pillars.', 4.5);
    }
    const key = KEYS[k];
    motes.puff(player.x, key.top - KEY_TRAVEL, player.z, Math.round(6 + accent * 18), 1 + accent * 2.5);
    checkChord();
  };

  const leaveKey = (k: number): void => {
    if (!latch) { release(k); return; }
    latched.push(k);
    while (latched.length > MAX_LATCHED) release(latched[0]);
  };

  const setLatch = (on: boolean): void => {
    latch = on;
    if (!on) for (const k of latched.slice()) release(k);
    kit.hud.say(on ? 'Latch on: every note holds after you step off. Walk across keys to build a chord.' : 'Latch off: held notes let go.', 3.5);
  };

  const toggleStop = (i: number): void => {
    stopOn[i] = !stopOn[i];
    sound.setStop(i, stopOn[i]);
    sound.effect(stopOn[i] ? 'stop-out' : 'stop-in');
    if (stopOn[i] && !stopsTried.has(i)) {
      stopsTried.add(i);
      score += 40;
      kit.hud.say(STOPS[i].hint, 4);
    }
  };

  const toggleValve = (i: number): void => {
    valveOn[i] = !valveOn[i];
    sound.setValve(i, valveOn[i]);
    sound.effect('valve');
    motes.puff(VALVES[i].x, 1.2, HALL.back + 0.4, 30, 3);
    if (valveOn[i] && !valvesTried.has(i)) { valvesTried.add(i); score += 40; }
    kit.hud.say(valveOn[i] ? `${VALVES[i].name}: open. It holds under everything you play.` : `${VALVES[i].name}: closed.`, 3.5);
    checkChord();
  };

  const clockText = (seconds: number): string => `${Math.floor(seconds / 60)}:${String(Math.floor(seconds % 60)).padStart(2, '0')}`;

  const finish = (byTime: boolean): void => {
    if (over) return;
    over = true;
    sound.allOff();
    VALVES.forEach((_, i) => sound.setValve(i, false));
    sound.effect('blower');
    sounding.forEach((_, k) => closeBar(k));
    sounding.clear();
    latched.length = 0;
    currentKey = -1;
    kit.hud.crosshair(false);
    const chords = chordsFound.length;
    kit.end({
      won: true,
      title: byTime ? 'The bellows run dry' : 'The bellows rest',
      reason: chords > 0
        ? `You walked ${notesPlayed} notes into the stone and found ${chords} chord${chords === 1 ? '' : 's'}, the last a ${chordsFound[chords - 1]}.`
        : `You walked ${notesPlayed} notes into the stone. Try the latch next time and build a chord.`,
      results: [
        { label: 'Recital length', value: clockText(time) },
        { label: 'Notes played', value: String(notesPlayed) },
        { label: 'Keys found', value: `${keysFound.size} of ${KEY_COUNT}` },
        { label: 'Chords found', value: String(chords) },
        { label: 'Stops tried', value: `${stopsTried.size} of ${STOPS.length}` },
        { label: 'Drones opened', value: `${valvesTried.size} of ${VALVES.length}` },
      ],
    });
  };

  // ---- what the player is facing -------------------------------------------
  const forward = new THREE.Vector3();
  const toTarget = new THREE.Vector3();
  const eye = new THREE.Vector3();
  const findTarget = (): Interactable | null => {
    camera.getWorldDirection(forward);
    eye.copy(camera.position);
    let best: Interactable | null = null;
    let bestScore = Infinity;
    for (const it of organ.interactables) {
      toTarget.copy(it.at).sub(eye);
      const d = toTarget.length();
      if (d > it.reach) continue;
      const flat = Math.hypot(toTarget.x, toTarget.z);
      const angle = toTarget.normalize().angleTo(forward);
      const flatAngle = Math.acos(Math.max(-1, Math.min(1, (toTarget.x * forward.x + toTarget.z * forward.z) / Math.max(0.001, Math.hypot(toTarget.x, toTarget.z) * Math.hypot(forward.x, forward.z)))));
      const ok = angle < 0.5 || (flat < 2.4 && flatAngle < 0.7);
      if (!ok) continue;
      const s = Math.min(angle, flatAngle + 0.15) * 3 + d;
      if (s < bestScore) { bestScore = s; best = it; }
    }
    return best;
  };
  const useWord = (input: InputState): string => (input.device === 'touch' ? 'Pull' : input.device === 'gamepad' ? 'X' : 'E');
  const promptFor = (it: Interactable, input: InputState): { text: string; color: string } => {
    const w = useWord(input);
    if (it.kind === 'stop') {
      const stop = STOPS[it.index];
      return { text: `${w}: ${stopOn[it.index] ? 'push in' : 'draw'} ${stop.name}${stop.foot ? ` ${stop.foot}` : ''}`, color: stop.color };
    }
    if (it.kind === 'valve') {
      const v = VALVES[it.index];
      return { text: `${w}: ${valveOn[it.index] ? 'close' : 'open'} the ${v.call}`, color: v.color };
    }
    return { text: `${w}: rest the bellows and end the recital`, color: '#d24b4b' };
  };

  // ---- the look of everything, every frame -----------------------------------
  const animate = (dt: number, wind: number): void => {
    for (let k = 0; k < KEY_COUNT; k += 1) {
      const pressed = k === currentKey ? 1 : 0;
      const on = sounding.has(k) ? (pressed ? 1 : 0.55) : 0;
      keyGlow[k] += (on - keyGlow[k]) * Math.min(1, dt * (on > keyGlow[k] ? 18 : 3));
      keyDepth[k] += (pressed - keyDepth[k]) * Math.min(1, dt * 14);
    }
    for (let i = 0; i < STOPS.length; i += 1) stopDraw[i] += ((stopOn[i] ? 1 : 0) - stopDraw[i]) * Math.min(1, dt * 9);
    for (let i = 0; i < VALVES.length; i += 1) valveOpen[i] += ((valveOn[i] ? 1 : 0) - valveOpen[i]) * Math.min(1, dt * 2.5);
    flash = Math.max(0, flash - dt * (kit.reducedMotion ? 3 : 1.2));
    organ.update(dt, { time: clock, keyGlow, keyDepth, keyMidi: pitches, stopDraw, valveOpen, level: sound.level, swell, flash: kit.reducedMotion ? flash * 0.4 : flash, wind }, target);
    hall.pipeLight.intensity = 10 + sound.level * 16 * (0.6 + swell * 0.6) + flash * 10;
    hall.update(clock);
    kit.renderer.getDrawingBufferSize(viewSize);
    motes.update(dt, viewSize.y, camera.fov, sound.level);
    sound.update(dt);
  };
  const viewSize = new THREE.Vector2();

  const placeCamera = (): void => {
    const bobY = kit.reducedMotion ? 0 : Math.sin(bob) * 0.06;
    camera.position.set(player.x, eyeY + EYE + bobY, player.z);
    camera.rotation.set(pitch, yaw, 0);
  };

  // ---- drawing, with a glow on the speaking pipes ---------------------------
  let composer: EffectComposer | null = null;
  const sized = new THREE.Vector2();
  let composedAt = '';
  const render = (renderer: THREE.WebGLRenderer): void => {
    if (kit.quality === 'low') { renderer.render(scene, camera); return; }
    renderer.getDrawingBufferSize(sized);
    if (!composer) {
      const targetBuffer = new THREE.WebGLRenderTarget(sized.x, sized.y, { type: THREE.HalfFloatType, samples: kit.quality === 'high' ? 4 : 0 });
      composer = new EffectComposer(renderer, targetBuffer);
      composer.addPass(new RenderPass(scene, camera));
      composer.addPass(new UnrealBloomPass(new THREE.Vector2(sized.x / 2, sized.y / 2), 0.45, 0.5, 0.95));
      composer.addPass(new OutputPass());
    }
    const size = `${sized.x}x${sized.y}`;
    if (size !== composedAt) { composedAt = size; composer.setSize(sized.x, sized.y); }
    composer.render();
  };

  const objectiveText = (): string => {
    if (notesPlayed === 0) return 'Walk forward onto the keys: each one is a note';
    if (stopsTried.size < 2) return 'Pull the knobs on the two pillars to change the voice';
    if (valvesTried.size === 0) return 'Open a wind valve under the pipes for a drone';
    if (chordsFound.length === 0) return 'Hold the latch and walk across keys to build a chord';
    return length === 'timed' ? 'Play until the bellows run dry' : 'Play anything. Rest the bellows at the back to finish';
  };

  const game: Game = {
    scene,
    camera,
    render,
    start(options: RunOptions) {
      tuning = options.tuning === 'chromatic' ? 'chromatic' : 'pentatonic';
      length = options.length === 'timed' ? 'timed' : 'open';
      sound.allOff();
      for (let k = 0; k < KEY_COUNT; k += 1) pitches[k] = keyMidi(k, tuning);
      STOPS.forEach((_, i) => { stopOn[i] = i === 0; sound.setStop(i, stopOn[i]); });
      VALVES.forEach((_, i) => { valveOn[i] = false; sound.setValve(i, false); });
      sounding.clear();
      latched.length = 0;
      ribbon.length = 0;
      keysFound.clear();
      stopsTried.clear();
      stopsTried.add(0);
      valvesTried.clear();
      chordsFound.length = 0;
      lastChord = '';
      player.copy(START);
      vx = 0; vz = 0; vy = 0;
      grounded = true;
      eyeY = 0;
      yaw = 0;
      pitch = -0.1;
      currentKey = -1;
      latch = false;
      swell = 0.4;
      flash = 0;
      time = 0;
      score = 0;
      progress = 0;
      notesPlayed = 0;
      over = false;
      silentWarned = -99;
      target = null;
      lastObjective = '';
      kit.hud.crosshair(true);
      kit.hud.meter('swell', 'Swell', swell);
      kit.hud.counter('time', length === 'timed' ? 'Wind left' : 'Recital', length === 'timed' ? clockText(RECITAL_SECONDS) : '0:00');
      kit.hud.counter('chords', 'Chords', '0');
      kit.hud.counter('score', 'Resonance', '0');
      kit.hud.say('The keys ahead are the pedalboard. Walk onto one and its pipe sings.', 5);
      placeCamera();
    },
    update(dt: number, input: InputState) {
      if (over) return;
      time += dt;
      clock += dt;

      // Look and move.
      // The first moment of a run ignores look, so the pointer's trip to the Play button does not spin the view.
      if (time > 0.2) {
        yaw -= input.look.x;
        pitch = Math.max(-1.35, Math.min(1.35, pitch + input.look.y));
      }
      const speed = input.held('dash') ? RUN : WALK;
      const fx = -Math.sin(yaw);
      const fz = -Math.cos(yaw);
      const tx = (fx * input.move.y + Math.cos(yaw) * input.move.x) * speed;
      const tz = (fz * input.move.y - Math.sin(yaw) * input.move.x) * speed;
      const grip = Math.min(1, dt * (grounded ? 12 : 3));
      vx += (tx - vx) * grip;
      vz += (tz - vz) * grip;
      const nx = player.x + vx * dt;
      if (!blocked(nx, player.z)) player.x = nx; else vx = 0;
      const nz = player.z + vz * dt;
      if (!blocked(player.x, nz)) player.z = nz; else vz = 0;

      let landing = 0;
      if (grounded && input.pressed('jump')) { vy = JUMP; grounded = false; }
      vy -= GRAVITY * dt;
      player.y += vy * dt;
      const floor = groundAt(player.x, player.z).h;
      if (player.y <= floor) {
        if (!grounded) {
          landing = Math.min(1, Math.max(0.2, -vy / 12));
          sound.effect('land');
          if (!kit.reducedMotion) bob = Math.PI;
        }
        player.y = floor;
        vy = 0;
        grounded = true;
      } else if (grounded && player.y - floor < 0.5 && vy <= 0) {
        player.y = floor;
        vy = 0;
      } else {
        grounded = false;
      }
      eyeY += (player.y - eyeY) * Math.min(1, dt * 14);
      const moving = Math.hypot(vx, vz);
      if (grounded && moving > 0.5) {
        bob += dt * moving * 1.9;
        stepIn -= dt * moving;
        if (stepIn <= 0) { stepIn = 2.1; sound.effect(groundAt(player.x, player.z).key >= 0 ? 'step-key' : 'step-stone'); }
      }

      // The key underfoot.
      const under = grounded ? groundAt(player.x, player.z).key : -1;
      if (under !== currentKey) {
        if (currentKey >= 0) leaveKey(currentKey);
        if (under >= 0) pressKey(under, landing > 0 ? landing : input.held('dash') ? 0.35 : 0.12);
        currentKey = under;
      } else if (under >= 0 && landing > 0) {
        pressKey(under, landing);
      }

      if (input.pressed('secondary')) setLatch(!latch);
      swell += ((input.held('primary') ? 1 : 0.4) - swell) * Math.min(1, dt * 4);
      sound.setSwell(swell);

      placeCamera();
      target = findTarget();
      if (target && input.pressed('use')) {
        if (target.kind === 'stop') toggleStop(target.index);
        else if (target.kind === 'valve') toggleValve(target.index);
        else { finish(false); return; }
      }

      // Progress: how much of the organ has been found, or how much of the five minutes has passed.
      const found = 0.45 * (keysFound.size / KEY_COUNT) + 0.25 * (stopsTried.size / STOPS.length) + 0.12 * (valvesTried.size / VALVES.length) + 0.18 * (Math.min(5, chordsFound.length) / 5);
      progress = Math.max(progress, Math.min(1, length === 'timed' ? time / RECITAL_SECONDS : found));
      const wind = length === 'timed' ? Math.max(0, 1 - time / RECITAL_SECONDS) : 0.75 + 0.25 * sound.level;
      animate(dt, wind);

      const hud = kit.hud;
      const objective = objectiveText();
      if (objective !== lastObjective) { lastObjective = objective; hud.objective(objective); }
      hud.meter('swell', 'Swell', (swell - 0.4) / 0.6);
      hud.meter('latch', 'Latch', latch ? latched.length / MAX_LATCHED : null);
      hud.counter('time', length === 'timed' ? 'Wind left' : 'Recital', clockText(length === 'timed' ? Math.max(0, RECITAL_SECONDS - time) : time));
      hud.counter('chords', 'Chords', String(chordsFound.length));
      hud.counter('score', 'Resonance', String(Math.floor(score)));
      const prompt = target ? promptFor(target, input) : null;
      drawOverlay(hud.canvas, hud.layout(), { prompt: prompt ? prompt.text : null, promptColor: prompt ? prompt.color : '#ffffff', notes: ribbon, now: time });

      if (length === 'timed' && time >= RECITAL_SECONDS) finish(true);
    },
    idle(dt: number) {
      // Title and end screens: the camera drifts round the hall while the keys breathe.
      clock += dt;
      idleAngle += dt * 0.05;
      camera.position.set(Math.sin(idleAngle) * 15, 6 + Math.sin(idleAngle * 0.7) * 1.5, 9 + Math.cos(idleAngle) * 8);
      camera.lookAt(0, 12, -11);
      target = null;
      if (!over) for (let k = 0; k < KEY_COUNT; k += 1) keyGlow[k] = Math.max(keyGlow[k] - dt, 0.25 + 0.25 * Math.sin(clock * 1.3 - k * 0.45));
      animate(dt, 0.6);
      clearOverlay(kit.hud.canvas);
    },
    snapshot() {
      return {
        score: Math.max(0, Math.floor(score)),
        progress,
        health: 1,
        stats: {
          notesPlayed,
          keysFound: keysFound.size,
          chordsFound: chordsFound.length,
          stopsDrawn: stopOn.filter((on) => on).length,
          dronesOpen: valveOn.filter((on) => on).length,
          latch: latch ? 1 : 0,
          swell: Math.round(swell * 100) / 100,
        },
      };
    },
  };
  placeCamera();
  return game;
}

export const gameDefinition: GameDefinition = {
  title: 'Walk-in Organ',
  tagline: 'A cathedral pipe organ you play with your feet.',
  briefing: 'You are inside a pipe organ the size of a cathedral. Every floor key is a note, the knobs on the two pillars change its voice, and the valves under the pipes open drones. Nothing to win: make something that sounds good, then rest the bellows.',
  theme: { accent: '#e8c77a', ink: '#f3ead8', surface: '#120d14' },
  actions: { primary: 'Swell', secondary: 'Latch', jump: 'Jump', dash: 'Run', use: 'Pull' },
  options: [
    { id: 'tuning', label: 'Tuning', choices: [{ id: 'pentatonic', label: 'Five notes' }, { id: 'chromatic', label: 'All twelve' }] },
    { id: 'length', label: 'Recital', choices: [{ id: 'open', label: 'Open' }, { id: 'timed', label: 'Five minutes' }] },
  ],
  setup,
};
