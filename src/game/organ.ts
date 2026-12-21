// The instrument: the pedalboard floor, the facade of speaking pipes, the
// ranks each stop wakes along the walls, the two stop jambs, the wind valves
// with their drone pipes, the zimbelstern and the blower lever that ends a
// recital. Everything here only draws; the rules are in index.ts.
import * as THREE from 'three';
import type { Kit } from '../platform/kit/types';
import { BLACK_TOP, KEYS, KEY_TRAVEL, STOPS, VALVES, WHITE_TOP, noteHue } from './notes';
import { ebony, glow, ivory, knobFace, oak, pipeMetal, plaque } from './textures';

export type TargetKind = 'stop' | 'valve' | 'blower' | 'barrel';
export interface Interactable { kind: TargetKind; index: number; at: THREE.Vector3; reach: number }
export interface Obstacle { minX: number; maxX: number; minZ: number; maxZ: number }

export interface OrganView {
  time: number;
  /** Per key: how brightly it shines (0 to 1) and how far it is pressed (0 to 1). */
  keyGlow: number[];
  keyDepth: number[];
  /** Per key: the pitch it sounds now, for its colour. */
  keyMidi: number[];
  /** 0 to 1 per stop and per valve, eased by the caller. */
  stopDraw: number[];
  valveOpen: number[];
  level: number;
  swell: number;
  /** 1 when a new chord is found, falling to 0. */
  flash: number;
  /** 0 to 1: how full the reservoir is. */
  wind: number;
}

export interface Organ {
  interactables: Interactable[];
  obstacles: Obstacle[];
  /** Where a highlighted target is, so the overlay can mark it. */
  update(dt: number, view: OrganView, highlight: Interactable | null): void;
}

const CASE_FRONT = -11;
const IMPOST = 3.6;
const JAMB_X = 6.5;
const JAMB_Z = 10;

export function buildOrgan(kit: Kit, scene: THREE.Scene): Organ {
  const interactables: Interactable[] = [];
  const obstacles: Obstacle[] = [];
  const glowTexture = glow(kit);
  const metalTexture = pipeMetal(kit);
  metalTexture.repeat.set(2, 1);
  const metal = new THREE.MeshStandardMaterial({ map: metalTexture, metalness: 0.85, roughness: 0.28, color: 0xf0ece2 });
  const darkMetal = new THREE.MeshStandardMaterial({ map: metalTexture, metalness: 0.8, roughness: 0.4, color: 0x9a948a });
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a04a, metalness: 0.9, roughness: 0.3 });
  const oakTexture = oak(kit);
  const wood = new THREE.MeshStandardMaterial({ map: oakTexture, roughness: 0.7 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x2b2a2c, metalness: 0.7, roughness: 0.45 });
  const shadow = (m: THREE.Object3D): void => { m.castShadow = true; m.receiveShadow = true; };

  // ---- the pedalboard ------------------------------------------------------
  const ivoryTexture = ivory(kit);
  const ebonyTexture = ebony(kit);
  const keyMeshes: THREE.Mesh[] = [];
  const keyMaterials: THREE.MeshStandardMaterial[] = [];
  for (const key of KEYS) {
    const height = key.black ? BLACK_TOP - WHITE_TOP + 0.05 : WHITE_TOP;
    const length = key.front - key.back;
    const material = new THREE.MeshStandardMaterial({ map: key.black ? ebonyTexture : ivoryTexture, roughness: key.black ? 0.35 : 0.5, emissive: new THREE.Color(0, 0, 0) });
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(key.width, height, length), material);
    mesh.position.set(key.x, key.top - height / 2, (key.back + key.front) / 2);
    shadow(mesh);
    scene.add(mesh);
    keyMeshes.push(mesh);
    keyMaterials.push(material);
  }
  const keySlip = new THREE.Mesh(new THREE.BoxGeometry(46, 1.2, 0.6), wood);
  keySlip.position.set(0, 0.6, -7.35);
  shadow(keySlip);
  scene.add(keySlip);

  // ---- the case and its facade -------------------------------------------
  const caseBase = new THREE.Mesh(new THREE.BoxGeometry(52, IMPOST, 3.6), wood);
  caseBase.position.set(0, IMPOST / 2, CASE_FRONT - 1.8);
  shadow(caseBase);
  scene.add(caseBase);
  for (const side of [-1, 1]) {
    const tower = new THREE.Mesh(new THREE.BoxGeometry(2.4, 34, 3.6), wood);
    tower.position.set(side * 27, 17, CASE_FRONT - 1.8);
    shadow(tower);
    scene.add(tower);
    const spire = new THREE.Mesh(new THREE.ConeGeometry(1.6, 6, 4), wood);
    spire.position.set(side * 27, 37, CASE_FRONT - 1.8);
    spire.rotation.y = Math.PI / 4;
    scene.add(spire);
  }

  const body = new THREE.CylinderGeometry(1, 1, 1, 20, 1).translate(0, 0.5, 0);
  const foot = new THREE.CylinderGeometry(1, 0.12, 1, 20, 1).translate(0, 0.5, 0);
  const mouthGeometry = new THREE.PlaneGeometry(1, 1);
  const backCount = 34;
  const speaking = KEYS.length;
  const bodies = new THREE.InstancedMesh(body, metal, speaking);
  const feet = new THREE.InstancedMesh(foot, metal, speaking + backCount);
  const backBodies = new THREE.InstancedMesh(body, darkMetal, backCount);
  const mouthMaterial = new THREE.MeshBasicMaterial({ map: glowTexture, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const mouths = new THREE.InstancedMesh(mouthGeometry, mouthMaterial, speaking + backCount);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const s = new THREE.Vector3();
  const p = new THREE.Vector3();
  const FOOT = 2.2;
  const pipeOf: number[] = [];
  for (let k = 0; k < speaking; k += 1) {
    const slot = k % 2 === 1 ? 12 - (k + 1) / 2 : 12 + k / 2;
    const x = -23 + slot * (46 / 24);
    const height = 28 * Math.pow(2, -k / 16);
    const r = 0.78 * Math.pow(2, -k / 40);
    m4.compose(p.set(x, IMPOST + FOOT, CASE_FRONT - 1), q.identity(), s.set(r, height, r));
    bodies.setMatrixAt(k, m4);
    m4.compose(p.set(x, IMPOST, CASE_FRONT - 1), q, s.set(r, FOOT, r));
    feet.setMatrixAt(k, m4);
    m4.compose(p.set(x, IMPOST + FOOT + r * 0.7, CASE_FRONT - 1 + r + 0.03), q, s.set(r * 1.4, r * 1.8, 1));
    mouths.setMatrixAt(k, m4);
    mouths.setColorAt(k, new THREE.Color(0, 0, 0));
    pipeOf.push(k);
  }
  for (let i = 0; i < backCount; i += 1) {
    const x = -24 + (i + 0.5) * (48 / backCount);
    const edge = Math.abs(i - (backCount - 1) / 2) / (backCount / 2);
    const height = 13 + 10 * edge + (i % 2) * 2.5;
    const r = 0.42;
    m4.compose(p.set(x, IMPOST + FOOT, CASE_FRONT - 2.8), q.identity(), s.set(r, height, r));
    backBodies.setMatrixAt(i, m4);
    m4.compose(p.set(x, IMPOST, CASE_FRONT - 2.8), q, s.set(r, FOOT, r));
    feet.setMatrixAt(speaking + i, m4);
    m4.compose(p.set(x, IMPOST + FOOT + r * 0.7, CASE_FRONT - 2.8 + r + 0.03), q, s.set(r * 1.4, r * 1.8, 1));
    mouths.setMatrixAt(speaking + i, m4);
    mouths.setColorAt(speaking + i, new THREE.Color(0, 0, 0));
  }
  for (const m of [bodies, feet, backBodies]) { shadow(m); scene.add(m); }
  scene.add(mouths);

  // ---- valves and their drone pipes ---------------------------------------
  const wheels: THREE.Group[] = [];
  const needles: THREE.Mesh[] = [];
  const droneMaterials: THREE.MeshStandardMaterial[] = [];
  VALVES.forEach((valve, i) => {
    const wheel = new THREE.Group();
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.09, 10, 36), iron);
    wheel.add(rim);
    for (let a = 0; a < 4; a += 1) {
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(1.7, 0.09, 0.09), iron);
      spoke.rotation.z = (a * Math.PI) / 4;
      wheel.add(spoke);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 0.3, 12).rotateX(Math.PI / 2), iron);
    wheel.add(hub);
    for (const child of wheel.children) shadow(child);
    wheel.position.set(valve.x, 1.9, CASE_FRONT + 0.45);
    scene.add(wheel);
    wheels.push(wheel);
    const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.5, 8).rotateX(Math.PI / 2), iron);
    axle.position.set(valve.x, 1.9, CASE_FRONT + 0.2);
    scene.add(axle);
    const dial = new THREE.Mesh(new THREE.CircleGeometry(0.34, 28), new THREE.MeshStandardMaterial({ color: 0xbfb6a0, roughness: 0.6, emissive: new THREE.Color(valve.color), emissiveIntensity: 0.05 }));
    dial.position.set(valve.x, 3.05, CASE_FRONT + 0.03);
    scene.add(dial);
    const bezel = new THREE.Mesh(new THREE.TorusGeometry(0.36, 0.04, 8, 28), brass);
    bezel.position.copy(dial.position);
    scene.add(bezel);
    const needle = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.3, 0.02).translate(0, 0.14, 0), iron);
    needle.position.set(valve.x, 3.05, CASE_FRONT + 0.06);
    scene.add(needle);
    needles.push(needle);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.56), new THREE.MeshStandardMaterial({ map: plaque(kit, valve.name, valve.color), roughness: 0.6 }));
    label.position.set(valve.x, 0.75, CASE_FRONT + 0.02);
    scene.add(label);
    interactables.push({ kind: 'valve', index: i, at: new THREE.Vector3(valve.x, 1.9, CASE_FRONT + 0.5), reach: 4.2 });

    const droneMaterial = new THREE.MeshStandardMaterial({ map: oakTexture, roughness: 0.6, emissive: new THREE.Color(valve.color), emissiveIntensity: 0 });
    droneMaterials.push(droneMaterial);
    const drone = new THREE.Mesh(new THREE.BoxGeometry(2.4, 42, 2.4), droneMaterial);
    drone.position.set(valve.x, 21, CASE_FRONT - 4.4);
    shadow(drone);
    scene.add(drone);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.5, 2.8), brass);
    cap.position.set(valve.x, 42.2, CASE_FRONT - 4.4);
    scene.add(cap);
  });

  // ---- the stop jambs and their drawknobs ---------------------------------
  const knobHeads: THREE.Group[] = [];
  const knobFaces: THREE.MeshStandardMaterial[] = [];
  const knobSide: number[] = [];
  for (const side of [-1, 1]) {
    const jamb = new THREE.Mesh(new THREE.BoxGeometry(1.2, 3.4, 4.4), wood);
    jamb.position.set(side * JAMB_X, 1.7, JAMB_Z);
    shadow(jamb);
    scene.add(jamb);
    const crest = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.25, 4.7), brass);
    crest.position.set(side * JAMB_X, 3.5, JAMB_Z);
    scene.add(crest);
    obstacles.push({ minX: side * JAMB_X - 0.95, maxX: side * JAMB_X + 0.95, minZ: JAMB_Z - 2.55, maxZ: JAMB_Z + 2.55 });
  }
  STOPS.forEach((stop, i) => {
    const side = i < 4 ? -1 : 1;
    const local = i % 4;
    const z = JAMB_Z - 1.1 + (local % 2) * 2.2;
    const y = local < 2 ? 2.45 : 1.45;
    const faceX = side * (JAMB_X - 0.6);
    const head = new THREE.Group();
    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 1, 10).rotateZ(Math.PI / 2).translate(-0.5, 0, 0), brass);
    shaft.name = 'shaft';
    head.add(shaft);
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.4, 0.18, 28).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x1c140e, roughness: 0.4 }));
    head.add(knob);
    const faceTexture = knobFace(kit, stop.name, stop.foot, stop.color);
    const faceMaterial = new THREE.MeshStandardMaterial({ map: faceTexture, emissiveMap: faceTexture, emissive: new THREE.Color(stop.color), emissiveIntensity: 0.05, roughness: 0.35 });
    const face = new THREE.Mesh(new THREE.CircleGeometry(0.36, 28).rotateY(Math.PI / 2), faceMaterial);
    face.position.x = 0.1;
    head.add(face);
    head.position.set(faceX, y, z);
    if (side > 0) head.rotation.y = Math.PI;
    scene.add(head);
    knobHeads.push(head);
    knobFaces.push(faceMaterial);
    knobSide.push(side);
    interactables.push({ kind: 'stop', index: i, at: new THREE.Vector3(faceX - side * 0.6, y, z), reach: 3.6 });
  });

  // ---- the ranks each stop wakes, along the walls -------------------------
  const rankGlow: THREE.MeshBasicMaterial[] = [];
  const rankZ = [-2, 7, 16];
  STOPS.forEach((stop, i) => {
    if (!stop.tonal) return;
    const side = i < 3 ? -1 : 1;
    const z0 = rankZ[i % 3];
    const x = side * 26;
    const plinth = new THREE.Mesh(new THREE.BoxGeometry(3, 1.2, 8), wood);
    plinth.position.set(x, 0.6, z0);
    shadow(plinth);
    scene.add(plinth);
    obstacles.push({ minX: x - 1.9, maxX: x + 1.9, minZ: z0 - 4.4, maxZ: z0 + 4.4 });
    const label = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.6), new THREE.MeshStandardMaterial({ map: plaque(kit, `${stop.name} ${stop.foot}`, stop.color), roughness: 0.6 }));
    label.position.set(x - side * 1.52, 0.62, z0);
    label.rotation.y = -side * Math.PI / 2;
    scene.add(label);
    let geometry: THREE.BufferGeometry = body;
    let material: THREE.Material = metal;
    let tall = 7.5;
    let radius = 0.28;
    if (stop.id === 'flute') { tall = 4.5; radius = 0.22; }
    if (stop.id === 'bourdon') { geometry = new THREE.BoxGeometry(1, 1, 1).translate(0, 0.5, 0); material = wood; tall = 8; radius = 0.5; }
    if (stop.id === 'trumpet') { geometry = new THREE.CylinderGeometry(1, 0.18, 1, 18, 1, true).translate(0, 0.5, 0); material = brass; tall = 5.5; radius = 0.32; }
    if (stop.id === 'mixture') { tall = 3.2; radius = 0.11; }
    if (stop.id === 'celeste') { tall = 8.5; radius = 0.16; }
    const count = stop.id === 'mixture' ? 20 : 10;
    const pipes = new THREE.InstancedMesh(geometry, material, count);
    const glowMaterial = new THREE.MeshBasicMaterial({ map: glowTexture, color: new THREE.Color(stop.color), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const rankMouths = new THREE.InstancedMesh(mouthGeometry, glowMaterial, count);
    const turn = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), -side * Math.PI / 2);
    for (let j = 0; j < count; j += 1) {
      const along = count === 20 ? Math.floor(j / 2) : j;
      const pz = z0 - 3.4 + along * 0.75 + (count === 20 ? (j % 2) * 0.3 : 0);
      const px = x + (count === 20 ? (j % 2) * 0.4 * side : 0);
      const h = tall * Math.pow(2, -along / 12);
      m4.compose(p.set(px, 1.2 + 0.8, pz), q.identity(), s.set(radius, h, radius));
      pipes.setMatrixAt(j, m4);
      m4.compose(p.set(px - side * (radius + 0.03), 1.2 + 0.8 + radius * 0.8, pz), turn, s.set(radius * 1.8, radius * 2.2, 1));
      rankMouths.setMatrixAt(j, m4);
    }
    const stems = new THREE.InstancedMesh(foot, stop.id === 'trumpet' ? brass : metal, count);
    for (let j = 0; j < count; j += 1) {
      pipes.getMatrixAt(j, m4);
      p.setFromMatrixPosition(m4);
      m4.compose(p.set(p.x, 1.2, p.z), q.identity(), s.set(Math.min(radius, 0.3), 0.8, Math.min(radius, 0.3)));
      stems.setMatrixAt(j, m4);
    }
    shadow(pipes);
    scene.add(pipes, stems, rankMouths);
    rankGlow[i] = glowMaterial;
  });

  // ---- the zimbelstern ------------------------------------------------------
  const starShape = new THREE.Shape();
  for (let i = 0; i < 16; i += 1) {
    const a = (i / 16) * Math.PI * 2 + Math.PI / 2;
    const r = i % 2 === 0 ? 2.4 : 1;
    if (i === 0) starShape.moveTo(Math.cos(a) * r, Math.sin(a) * r); else starShape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
  }
  starShape.closePath();
  const starMaterial = new THREE.MeshStandardMaterial({ color: 0xe7b94a, metalness: 0.9, roughness: 0.25, emissive: new THREE.Color(0xffc24a), emissiveIntensity: 0.05 });
  const star = new THREE.Group();
  star.add(new THREE.Mesh(new THREE.ExtrudeGeometry(starShape, { depth: 0.25, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 1 }), starMaterial));
  for (let i = 0; i < 8; i += 1) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 2;
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.28, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), brass);
    bell.position.set(Math.cos(a) * 2.6, Math.sin(a) * 2.6, 0.3);
    star.add(bell);
  }
  star.position.set(0, 38.5, CASE_FRONT + 0.4);
  scene.add(star);

  // ---- the blower lever and the reservoir -----------------------------------
  const plinth = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 1.6), wood);
  plinth.position.set(0, 0.55, 22.5);
  shadow(plinth);
  scene.add(plinth);
  obstacles.push({ minX: -1.25, maxX: 1.25, minZ: 21.25, maxZ: 23.75 });
  const lever = new THREE.Group();
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.6, 10).translate(0, 0.8, 0), brass);
  const grip = new THREE.Mesh(new THREE.SphereGeometry(0.17, 14, 10), new THREE.MeshStandardMaterial({ color: 0x8a1f22, roughness: 0.35, emissive: new THREE.Color(0x5a0c0e), emissiveIntensity: 0.3 }));
  grip.position.y = 1.6;
  lever.add(rod, grip);
  lever.position.set(0, 1.1, 22.5);
  lever.rotation.x = -0.5;
  scene.add(lever);
  const leverLabel = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 0.28), new THREE.MeshStandardMaterial({ map: plaque(kit, 'Rest the bellows', '#d24b4b'), roughness: 0.6 }));
  leverLabel.position.set(0, 0.7, 21.69);
  leverLabel.rotation.y = Math.PI;
  scene.add(leverLabel);
  interactables.push({ kind: 'blower', index: 0, at: new THREE.Vector3(0, 1.5, 22.1), reach: 4.6 });

  const reservoir = new THREE.Group();
  const base = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.5, 3), wood);
  base.position.y = 0.25;
  reservoir.add(base);
  const folds: THREE.Mesh[] = [];
  const leather = new THREE.MeshStandardMaterial({ color: 0x5a2d1e, roughness: 0.9 });
  for (let i = 0; i < 4; i += 1) {
    const fold = new THREE.Mesh(new THREE.BoxGeometry(3.9 - (i % 2) * 0.3, 0.3, 2.7 - (i % 2) * 0.3), leather);
    reservoir.add(fold);
    folds.push(fold);
  }
  const lid = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.3, 3), wood);
  reservoir.add(lid);
  const weights = new THREE.Mesh(new THREE.BoxGeometry(1, 0.4, 0.8), iron);
  reservoir.add(weights);
  reservoir.position.set(6.5, 0, 23);
  for (const child of reservoir.children) shadow(child);
  scene.add(reservoir);
  obstacles.push({ minX: 4, maxX: 9, minZ: 21.1, maxZ: 25 });

  // ---- the swell box: shutters high above the pipes that open with the swell
  const SHUTTERS = 9;
  const swellBox = new THREE.Group();
  swellBox.position.set(0, 35, CASE_FRONT - 2.2);
  scene.add(swellBox);
  const shutterGeometry = new THREE.BoxGeometry(24, 0.62, 0.08).translate(0, -0.31, 0);
  const shutters: THREE.Mesh[] = [];
  for (let i = 0; i < SHUTTERS; i += 1) {
    const shutter = new THREE.Mesh(shutterGeometry, wood);
    shutter.position.y = 5.6 - i * 0.62;
    shadow(shutter);
    swellBox.add(shutter);
    shutters.push(shutter);
  }
  const swellGlowMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(1, 0.75, 0.45), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
  const swellGlow = new THREE.Mesh(new THREE.PlaneGeometry(23.6, 5.6), swellGlowMaterial);
  swellGlow.position.set(0, 2.8, -0.4);
  swellBox.add(swellGlow);
  const swellBack = new THREE.Mesh(new THREE.PlaneGeometry(24, 5.8), new THREE.MeshStandardMaterial({ color: 0x140c08, roughness: 1 }));
  swellBack.position.set(0, 2.8, -0.6);
  swellBox.add(swellBack);
  for (const [w, h, x, y] of [[25, 0.4, 0, 5.8], [25, 0.4, 0, -0.2], [0.5, 6.4, -12.3, 2.8], [0.5, 6.4, 12.3, 2.8]]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(w, h, 0.5), wood);
    frame.position.set(x, y, 0);
    swellBox.add(frame);
  }

  // ---- each frame ------------------------------------------------------------
  const colour = new THREE.Color();
  let starSpin = 0;
  let wheelTurn: number[] = VALVES.map(() => 0);
  const update = (dt: number, view: OrganView, highlight: Interactable | null): void => {
    const t = view.time;
    const trem = view.stopDraw[6] > 0.5 ? 1 + Math.sin(t * 34) * 0.18 : 1;
    for (const key of KEYS) {
      const k = key.index;
      const mesh = keyMeshes[k];
      const height = key.black ? BLACK_TOP - WHITE_TOP + 0.05 : WHITE_TOP;
      mesh.position.y = key.top - height / 2 - KEY_TRAVEL * view.keyDepth[k];
      colour.setHSL(noteHue(view.keyMidi[k]), 0.75, 0.55);
      keyMaterials[k].emissive.copy(colour);
      keyMaterials[k].emissiveIntensity = view.keyGlow[k] * (key.black ? 0.75 : 0.22);
      const pipe = pipeOf[k];
      const g = (view.keyGlow[k] * (0.7 + view.swell * 0.6) + view.flash * 0.35) * trem;
      colour.setHSL(noteHue(view.keyMidi[k]), 0.7, 0.6).multiplyScalar(g * 1.6);
      mouths.setColorAt(pipe, colour);
    }
    for (let i = 0; i < backCount; i += 1) {
      const g = (view.level * 0.5 + view.flash * 0.6) * trem * (0.6 + 0.4 * Math.sin(t * 2 + i));
      colour.setRGB(1, 0.78, 0.5).multiplyScalar(g * 0.9);
      mouths.setColorAt(speaking + i, colour);
    }
    if (mouths.instanceColor) mouths.instanceColor.needsUpdate = true;

    STOPS.forEach((stop, i) => {
      const d = view.stopDraw[i];
      const head = knobHeads[i];
      const out = 0.12 + d * 0.55;
      head.position.x = knobSide[i] * (JAMB_X - 0.6) - knobSide[i] * out;
      const shaft = head.getObjectByName('shaft');
      if (shaft) shaft.scale.x = out + 0.05;
      const lit = highlight && highlight.kind === 'stop' && highlight.index === i ? 0.35 : 0;
      knobFaces[i].emissiveIntensity = 0.04 + d * 0.75 + lit;
      const rank = rankGlow[i];
      if (rank) rank.opacity = Math.min(1, d * (0.3 + view.level * 0.9 + view.swell * 0.15) * trem);
    });
    starSpin += dt * view.stopDraw[7] * 1.8;
    star.rotation.z = starSpin;
    starMaterial.emissiveIntensity = 0.05 + view.stopDraw[7] * 0.8;

    wheelTurn = wheelTurn.map((w, i) => w + ((view.valveOpen[i] * Math.PI * 3) - w) * Math.min(1, dt * 3));
    VALVES.forEach((_, i) => {
      wheels[i].rotation.z = -wheelTurn[i];
      needles[i].rotation.z = 1.9 - view.valveOpen[i] * 3.4 + (view.valveOpen[i] > 0.5 ? Math.sin(t * 9 + i) * 0.03 : 0);
      droneMaterials[i].emissiveIntensity = view.valveOpen[i] * (0.25 + 0.08 * Math.sin(t * 3 + i));
      const lit = highlight && highlight.kind === 'valve' && highlight.index === i;
      wheels[i].scale.setScalar(lit ? 1.06 : 1);
    });

    const open = Math.max(0, Math.min(1, (view.swell - 0.4) / 0.6));
    shutters.forEach((shutter, i) => { shutter.rotation.x = -(0.12 + open * 1.15) * (0.92 + 0.08 * Math.sin(i)); });
    swellGlowMaterial.opacity = Math.min(1, (0.06 + open * 0.8) * (0.25 + view.level * 0.9) * trem);

    const blowerLit = highlight && highlight.kind === 'blower';
    grip.scale.setScalar(blowerLit ? 1.25 : 1);
    const rise = 0.5 + view.wind * 1.2 + Math.sin(t * 1.3) * 0.05;
    folds.forEach((fold, i) => { fold.position.y = 0.5 + rise * ((i + 0.5) / 4.5); });
    lid.position.y = 0.6 + rise;
    weights.position.y = lid.position.y + 0.35;
  };

  return { interactables, obstacles, update };
}
