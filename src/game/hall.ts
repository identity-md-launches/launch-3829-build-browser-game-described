// The cathedral around the organ: flagstones, clustered columns, a ribbed
// vault, stained glass with sunlight slanting through it, and the lights.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { Kit } from '../platform/kit/types';
import { beam, flagstone, masonry, stainedGlass } from './textures';

/** The walkable floor, inside the walls. */
export const HALL = { left: -29, right: 29, back: -9.2, front: 25 };

export interface Hall {
  /** The light in front of the pipes that follows how loud the organ is. */
  pipeLight: THREE.PointLight;
  update(time: number): void;
}

export function buildHall(kit: Kit, scene: THREE.Scene): Hall {
  scene.background = new THREE.Color(0x0d0b10);
  scene.fog = new THREE.FogExp2(0x161219, kit.quality === 'low' ? 0.014 : 0.011);
  const pmrem = new THREE.PMREMGenerator(kit.renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.28;
  pmrem.dispose();

  const stone = flagstone(kit);
  stone.repeat.set(10, 8);
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(64, 54).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: stone, roughness: 0.82, metalness: 0 }));
  floor.position.set(0, 0, 5);
  floor.receiveShadow = true;
  scene.add(floor);

  const wallTexture = masonry(kit);
  wallTexture.repeat.set(8, 4);
  const wallMaterial = new THREE.MeshStandardMaterial({ map: wallTexture, roughness: 0.92 });
  const wall = (w: number, h: number, x: number, z: number, ry: number): void => {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMaterial);
    m.position.set(x, h / 2, z);
    m.rotation.y = ry;
    m.receiveShadow = true;
    scene.add(m);
  };
  wall(54, 30, -30, 5, Math.PI / 2);
  wall(54, 30, 30, 5, -Math.PI / 2);
  wall(60, 30, 0, -17, 0);
  wall(60, 30, 0, 27, Math.PI);

  // The vault: half a cylinder along the nave, with stone ribs across it.
  const vaultTexture = masonry(kit);
  vaultTexture.repeat.set(10, 6);
  const vault = new THREE.Mesh(
    new THREE.CylinderGeometry(30, 30, 44, 40, 1, true, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2),
    new THREE.MeshStandardMaterial({ map: vaultTexture, roughness: 0.95, side: THREE.BackSide }),
  );
  vault.position.set(0, 30, 5);
  scene.add(vault);
  const ribMaterial = new THREE.MeshStandardMaterial({ color: 0x6b5d4c, roughness: 0.8 });
  for (let z = -16; z <= 26; z += 7) {
    const rib = new THREE.Mesh(new THREE.TorusGeometry(29.6, 0.45, 6, 40, Math.PI), ribMaterial);
    rib.position.set(0, 30, z);
    scene.add(rib);
  }

  // Clustered columns along both walls.
  const columnGeometry = new THREE.CylinderGeometry(0.55, 0.65, 30, 10);
  const columnMaterial = new THREE.MeshStandardMaterial({ color: 0x7a6c5b, roughness: 0.85 });
  const zs = [-14, -7, 0, 7, 14, 21];
  const columns = new THREE.InstancedMesh(columnGeometry, columnMaterial, zs.length * 2 * 3);
  const m4 = new THREE.Matrix4();
  let n = 0;
  for (const side of [-1, 1]) {
    for (const z of zs) {
      for (const [dx, dz, s] of [[0, 0, 1.3], [-0.7 * side, -0.9, 0.8], [-0.7 * side, 0.9, 0.8]]) {
        m4.makeScale(s, 1, s).setPosition(side * 29.2 + dx, 15, z + dz);
        columns.setMatrixAt(n, m4);
        n += 1;
      }
    }
  }
  columns.castShadow = true;
  columns.receiveShadow = true;
  scene.add(columns);

  // Stained glass high on both walls, and a rose window above the pipes.
  const glassMaterials = [stainedGlass(kit, 3), stainedGlass(kit, 7), stainedGlass(kit, 13)].map((map) => new THREE.MeshBasicMaterial({ map, color: 0xc8c0b0, fog: false }));
  for (const side of [-1, 1]) {
    for (let i = 0; i < zs.length - 1; i += 1) {
      const pane = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 9), glassMaterials[(i + (side > 0 ? 1 : 0)) % 3]);
      pane.position.set(side * 29.9, 19, (zs[i] + zs[i + 1]) / 2);
      pane.rotation.y = -side * Math.PI / 2;
      scene.add(pane);
    }
  }
  const rose = new THREE.Mesh(new THREE.CircleGeometry(6, 40), new THREE.MeshBasicMaterial({ map: stainedGlass(kit, 29), color: 0xb0a8a0, fog: false }));
  rose.position.set(0, 44, -16.9);
  scene.add(rose);

  // Sunbeams slanting down from the left-hand windows.
  const beamMaterial = new THREE.MeshBasicMaterial({ map: beam(kit), transparent: true, opacity: 0.22, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false });
  const beams: THREE.Mesh[] = [];
  if (kit.quality !== 'low') {
    for (let i = 0; i < zs.length - 1; i += 1) {
      const z = (zs[i] + zs[i + 1]) / 2;
      for (const turn of [0, Math.PI / 2]) {
        const b = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 34), beamMaterial);
        b.position.set(-16, 11, z);
        b.rotation.set(0, turn, 0);
        b.rotateOnWorldAxis(new THREE.Vector3(0, 0, 1), 0.72);
        beams.push(b);
        scene.add(b);
      }
    }
  }

  // Light: dim cool fill, a warm sun through the glass, and the glow of the pipes.
  scene.add(new THREE.HemisphereLight(0x8c95b8, 0x3b2a1c, 0.55));
  const sun = new THREE.DirectionalLight(0xffe2b0, 2.1);
  sun.position.set(-38, 46, 8);
  sun.target.position.set(0, 0, -2);
  sun.castShadow = kit.quality !== 'low';
  const shadowSize = kit.quality === 'high' ? 2048 : 1024;
  sun.shadow.mapSize.set(shadowSize, shadowSize);
  sun.shadow.camera.left = -36;
  sun.shadow.camera.right = 36;
  sun.shadow.camera.top = 36;
  sun.shadow.camera.bottom = -36;
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 140;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  scene.add(sun, sun.target);
  // Nothing big moves in the hall, so the shadow map is redrawn only every few
  // frames (every second frame on high quality): the keys under the player still sink
  // in shadow, at a fraction of the cost.
  sun.shadow.autoUpdate = false;
  sun.shadow.needsUpdate = true;
  const shadowEvery = kit.quality === 'high' ? 2 : 3;
  let frame = 0;

  const pipeLight = new THREE.PointLight(0xffd9a0, 30, 60, 1.6);
  pipeLight.position.set(0, 9, -6);
  scene.add(pipeLight);
  const nave = new THREE.PointLight(0xffb36b, 18, 40, 1.8);
  nave.position.set(0, 7, 18);
  scene.add(nave);

  return {
    pipeLight,
    update(time) {
      frame += 1;
      if (sun.castShadow && frame % shadowEvery === 0) sun.shadow.needsUpdate = true;
      beamMaterial.opacity = 0.18 + Math.sin(time * 0.21) * 0.04;
    },
  };
}
