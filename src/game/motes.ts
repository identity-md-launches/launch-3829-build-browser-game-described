// Dust in the air of the hall. It drifts slowly, rises in the wind over the
// pipes, and is thrown up in a puff wherever the player lands on a key.
import * as THREE from 'three';

export class Motes {
  readonly points: THREE.Points;
  private readonly position: Float32Array;
  private readonly velocity: Float32Array;
  private readonly life: Float32Array;
  private readonly drift: number;
  private next = 0;
  private readonly sizeUniform = { value: 0.12 };
  private readonly scaleUniform = { value: 400 };

  constructor(count: number, map: THREE.Texture) {
    this.position = new Float32Array(count * 3);
    this.velocity = new Float32Array(count * 3);
    this.life = new Float32Array(count);
    this.drift = Math.floor(count * 0.6);
    for (let i = 0; i < count; i += 1) {
      if (i < this.drift) this.scatter(i);
      else { this.position[i * 3 + 1] = -100; this.life[i] = 0; }
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(this.position, 3));
    geometry.setAttribute('alpha', new THREE.BufferAttribute(this.life, 1));
    const material = new THREE.ShaderMaterial({
      uniforms: { uMap: { value: map }, uSize: this.sizeUniform, uScale: this.scaleUniform },
      vertexShader: `
        attribute float alpha;
        uniform float uSize;
        uniform float uScale;
        varying float vAlpha;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vAlpha = alpha;
          gl_PointSize = uSize * uScale / max(0.5, -mv.z);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform sampler2D uMap;
        varying float vAlpha;
        void main() {
          float a = texture2D(uMap, gl_PointCoord).a * vAlpha;
          if (a < 0.01) discard;
          gl_FragColor = vec4(1.0, 0.9, 0.72, a * 0.55);
        }`,
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.points = new THREE.Points(geometry, material);
    this.points.frustumCulled = false;
  }

  private scatter(i: number): void {
    this.position[i * 3] = (Math.random() - 0.5) * 56;
    this.position[i * 3 + 1] = Math.random() * 26;
    this.position[i * 3 + 2] = -10 + Math.random() * 34;
    this.velocity[i * 3] = (Math.random() - 0.5) * 0.1;
    this.velocity[i * 3 + 1] = (Math.random() - 0.3) * 0.08;
    this.velocity[i * 3 + 2] = (Math.random() - 0.5) * 0.1;
    this.life[i] = 0.2 + Math.random() * 0.6;
  }

  /** A puff of dust from a key, thrown outwards and up. */
  puff(x: number, y: number, z: number, count: number, force: number): void {
    const total = this.life.length;
    const span = total - this.drift;
    for (let n = 0; n < count; n += 1) {
      const i = this.drift + (this.next % span);
      this.next += 1;
      const a = Math.random() * Math.PI * 2;
      const r = Math.random() * 0.6;
      this.position[i * 3] = x + Math.cos(a) * r;
      this.position[i * 3 + 1] = y + 0.05;
      this.position[i * 3 + 2] = z + Math.sin(a) * r;
      this.velocity[i * 3] = Math.cos(a) * force * (0.6 + Math.random());
      this.velocity[i * 3 + 1] = force * (0.3 + Math.random() * 0.6);
      this.velocity[i * 3 + 2] = Math.sin(a) * force * (0.6 + Math.random());
      this.life[i] = 1;
    }
  }

  update(dt: number, viewHeight: number, fov: number, wind: number): void {
    this.scaleUniform.value = viewHeight / (2 * Math.tan((fov * Math.PI) / 360));
    const total = this.life.length;
    for (let i = 0; i < total; i += 1) {
      const o = i * 3;
      if (i < this.drift) {
        // Over the pipes the air rises when the organ speaks.
        const lift = this.position[o + 2] < -6 ? wind * 0.6 : 0;
        this.position[o] += this.velocity[o] * dt;
        this.position[o + 1] += (this.velocity[o + 1] + lift) * dt;
        this.position[o + 2] += this.velocity[o + 2] * dt;
        if (this.position[o + 1] > 28 || this.position[o + 1] < 0 || Math.abs(this.position[o]) > 29) this.scatter(i);
      } else if (this.life[i] > 0) {
        this.velocity[o + 1] -= 2.2 * dt;
        const damp = Math.exp(-dt * 2.5);
        this.velocity[o] *= damp;
        this.velocity[o + 2] *= damp;
        this.position[o] += this.velocity[o] * dt;
        this.position[o + 1] = Math.max(0.05, this.position[o + 1] + this.velocity[o + 1] * dt);
        this.position[o + 2] += this.velocity[o + 2] * dt;
        this.life[i] = Math.max(0, this.life[i] - dt * 0.8);
      }
    }
    const geometry = this.points.geometry;
    const pos = geometry.getAttribute('position');
    const alpha = geometry.getAttribute('alpha');
    pos.needsUpdate = true;
    alpha.needsUpdate = true;
  }
}
