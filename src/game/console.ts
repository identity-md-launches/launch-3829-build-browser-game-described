// The fittings at the player's feet that are not keys: the six toe pistons
// set into the floor in front of the pedalboard, and the pinned barrel that
// records a phrase and turns to play it back. Everything here only draws; the
// rules are in index.ts and barrel.ts.
import * as THREE from 'three';
import type { Kit } from '../platform/kit/types';
import type { BarrelState } from './barrel';
import { BARREL, PISTONS, PISTON_R, PISTON_Z } from './notes';
import type { Interactable, Obstacle } from './organ';
import { oak, plaque } from './textures';

export interface ConsoleView {
  time: number;
  /** Per piston: how far it is pressed (0 to 1) and how brightly it shines (0 to 1). */
  pistonDepth: number[];
  pistonGlow: number[];
  barrel: BarrelState;
  /** 0 to 1 through the barrel's turn while it plays. */
  barrelTurn: number;
  /** 0 to 1 per pin: how brightly each pinned note shines. Only the first PIN_SLOTS are shown. */
  pinGlow: number[];
  /** Per pin: where round the drum it sits (0 to 1, when it sounds) and along it (0 to 1, low to high). */
  pinTurn: number[];
  pinLane: number[];
}

export interface Console {
  interactables: Interactable[];
  obstacles: Obstacle[];
  update(dt: number, view: ConsoleView, highlight: Interactable | null): void;
}

export const PIN_SLOTS = 64;

export function buildConsole(kit: Kit, scene: THREE.Scene): Console {
  const interactables: Interactable[] = [];
  const obstacles: Obstacle[] = [];
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a04a, metalness: 0.9, roughness: 0.3 });
  const wood = new THREE.MeshStandardMaterial({ map: oak(kit), roughness: 0.7 });
  const iron = new THREE.MeshStandardMaterial({ color: 0x2b2a2c, metalness: 0.7, roughness: 0.45 });
  const shadow = (m: THREE.Object3D): void => { m.castShadow = true; m.receiveShadow = true; };

  // ---- toe pistons ----------------------------------------------------------
  const studs: THREE.Mesh[] = [];
  const rings: THREE.MeshBasicMaterial[] = [];
  const studMaterials: THREE.MeshStandardMaterial[] = [];
  const studGeometry = new THREE.CylinderGeometry(PISTON_R, PISTON_R * 1.08, 0.16, 32);
  const ringGeometry = new THREE.RingGeometry(PISTON_R * 1.12, PISTON_R * 1.45, 40).rotateX(-Math.PI / 2);
  for (const piston of PISTONS) {
    const material = new THREE.MeshStandardMaterial({ color: 0xc9a04a, metalness: 0.85, roughness: 0.3, emissive: new THREE.Color(piston.color), emissiveIntensity: 0 });
    const stud = new THREE.Mesh(studGeometry, material);
    stud.position.set(piston.x, 0.08, PISTON_Z);
    shadow(stud);
    scene.add(stud);
    studs.push(stud);
    studMaterials.push(material);
    const ringMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(piston.color), transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const ring = new THREE.Mesh(ringGeometry, ringMaterial);
    ring.position.set(piston.x, 0.012, PISTON_Z);
    scene.add(ring);
    rings.push(ringMaterial);
    const label = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 0.41).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: plaque(kit, piston.name, piston.color), roughness: 0.6 }));
    label.position.set(piston.x, 0.015, PISTON_Z + 1.25);
    scene.add(label);
  }

  // ---- the pinned barrel ----------------------------------------------------
  const barrel = new THREE.Group();
  barrel.position.set(BARREL.x, 1.35, BARREL.z);
  scene.add(barrel);
  const drum = new THREE.Group();
  barrel.add(drum);
  const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(BARREL.radius, BARREL.radius, BARREL.length, 32).rotateZ(Math.PI / 2), wood);
  shadow(cylinder);
  drum.add(cylinder);
  for (const side of [-1, 1]) {
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(BARREL.radius + 0.02, 0.05, 8, 32).rotateY(Math.PI / 2), brass);
    hoop.position.x = side * (BARREL.length / 2 - 0.08);
    drum.add(hoop);
  }
  const pinMaterial = new THREE.MeshStandardMaterial({ color: 0xd9b45a, metalness: 0.9, roughness: 0.25, emissive: new THREE.Color(0xffc870), emissiveIntensity: 0 });
  const pins = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.035, 0.035, 0.16, 6).translate(0, 0.08, 0), pinMaterial, PIN_SLOTS);
  const m4 = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const up = new THREE.Vector3(0, 1, 0);
  const dir = new THREE.Vector3();
  const pos = new THREE.Vector3();
  const one = new THREE.Vector3(1, 1, 1);
  const zero = new THREE.Vector3(0, 0, 0);
  const pinColour = new THREE.Color();
  for (let i = 0; i < PIN_SLOTS; i += 1) {
    m4.compose(pos, q, zero);
    pins.setMatrixAt(i, m4);
    pins.setColorAt(i, pinColour.setRGB(1, 1, 1));
  }
  drum.add(pins);
  /** Where pin i stands: round the drum by when it sounds, along it by its pitch. */
  const placePin = (i: number, turn: number, lane: number): void => {
    const a = turn * Math.PI * 2;
    dir.set(0, Math.cos(a), Math.sin(a));
    pos.set((lane - 0.5) * (BARREL.length - 0.4), dir.y * BARREL.radius, dir.z * BARREL.radius);
    q.setFromUnitVectors(up, dir);
    m4.compose(pos, q, one);
    pins.setMatrixAt(i, m4);
  };
  for (const side of [-1, 1]) {
    const cheek = new THREE.Mesh(new THREE.BoxGeometry(0.22, 2.3, 1.9), wood);
    cheek.position.set(side * (BARREL.length / 2 + 0.2), -0.2, 0);
    shadow(cheek);
    barrel.add(cheek);
  }
  const crank = new THREE.Group();
  crank.position.set(BARREL.length / 2 + 0.35, 0, 0);
  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.7, 0.1).translate(0, 0.35, 0), iron);
  const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.35, 10).rotateZ(Math.PI / 2).translate(0.17, 0.7, 0), wood);
  crank.add(arm, handle);
  barrel.add(crank);
  const lampMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.25, 0.2, 0.15), toneMapped: false });
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.16, 16, 12), lampMaterial);
  lamp.position.set(0, BARREL.radius + 0.45, 0);
  barrel.add(lamp);
  const lampPost = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.4, 8), brass);
  lampPost.position.set(0, BARREL.radius + 0.2, 0);
  barrel.add(lampPost);
  const lampLight = new THREE.PointLight(0xff6050, 0, 7, 2);
  lampLight.position.set(0, BARREL.radius + 0.6, 0);
  barrel.add(lampLight);
  const label = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.6), new THREE.MeshStandardMaterial({ map: plaque(kit, 'Barrel: records, then repeats', '#ff8a70'), roughness: 0.6 }));
  label.position.set(0, -0.95, 1.0);
  barrel.add(label);
  const back = label.clone();
  back.position.z = -1.0;
  back.rotation.y = Math.PI;
  barrel.add(back);
  obstacles.push({ minX: BARREL.x - BARREL.length / 2 - 0.5, maxX: BARREL.x + BARREL.length / 2 + 0.6, minZ: BARREL.z - 1.0, maxZ: BARREL.z + 1.0 });
  interactables.push({ kind: 'barrel', index: 0, at: new THREE.Vector3(BARREL.x, 1.35, BARREL.z), reach: 4.4 });

  const lampColour = new THREE.Color();
  let spin = 0;
  let shownPins = -1;
  let shownTurn = '';
  const update = (dt: number, view: ConsoleView, highlight: Interactable | null): void => {
    for (let i = 0; i < PISTONS.length; i += 1) {
      studs[i].position.y = 0.08 - 0.07 * view.pistonDepth[i];
      studMaterials[i].emissiveIntensity = view.pistonGlow[i] * 1.2;
      rings[i].opacity = 0.22 + 0.06 * Math.sin(view.time * 2 + i) + view.pistonGlow[i] * 0.7;
    }

    // The drum turns once per phrase while it plays, and the crank with it.
    if (view.barrel === 'playing') spin = view.barrelTurn * Math.PI * 2;
    else if (view.barrel === 'recording') spin += dt * 0.6;
    drum.rotation.x = -spin;
    crank.rotation.x = -spin * 2;

    const pinCount = Math.min(PIN_SLOTS, view.pinGlow.length);
    if (pinCount !== shownPins || view.barrel !== shownTurn || view.barrel === 'recording') {
      shownPins = pinCount;
      shownTurn = view.barrel;
      for (let i = 0; i < PIN_SLOTS; i += 1) {
        if (i < pinCount) placePin(i, view.pinTurn[i], view.pinLane[i]);
        else { m4.compose(pos.set(0, 0, 0), q.identity(), zero); pins.setMatrixAt(i, m4); }
      }
      pins.instanceMatrix.needsUpdate = true;
    }
    for (let i = 0; i < pinCount; i += 1) pins.setColorAt(i, pinColour.setRGB(1, 1, 1).multiplyScalar(0.6 + view.pinGlow[i] * 3));
    if (pins.instanceColor) pins.instanceColor.needsUpdate = true;
    pinMaterial.emissiveIntensity = view.barrel === 'playing' ? 0.35 : 0;

    const pulse = 0.5 + 0.5 * Math.sin(view.time * 6);
    if (view.barrel === 'armed') lampColour.setRGB(1, 0.35, 0.25).multiplyScalar(0.4 + 0.6 * pulse);
    else if (view.barrel === 'recording') lampColour.setRGB(1, 0.2, 0.15).multiplyScalar(1.4 + pulse);
    else if (view.barrel === 'playing') lampColour.setRGB(1, 0.8, 0.4).multiplyScalar(1.6);
    else lampColour.setRGB(0.25, 0.2, 0.15);
    lampMaterial.color.copy(lampColour);
    lampLight.color.copy(lampColour);
    lampLight.intensity = view.barrel === 'empty' ? 0 : view.barrel === 'playing' ? 4 : 3 + pulse * 4;
    const lit = highlight !== null && highlight.kind === 'barrel';
    lamp.scale.setScalar(lit ? 1.3 : 1);
  };
  return { interactables, obstacles, update };
}
