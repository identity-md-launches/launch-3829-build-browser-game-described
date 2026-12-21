// Every texture in the hall, drawn on canvases the kit hands out.
import * as THREE from 'three';
import type { Kit } from '../platform/kit/types';

function rng(seed: number): () => number {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13; s >>>= 0;
    s ^= s >> 17;
    s ^= s << 5; s >>>= 0;
    return s / 4294967296;
  };
}

function finish(canvas: HTMLCanvasElement, repeat: boolean, colour: boolean): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  if (repeat) { texture.wrapS = THREE.RepeatWrapping; texture.wrapT = THREE.RepeatWrapping; }
  texture.anisotropy = 4;
  if (colour) texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

function context(canvas: HTMLCanvasElement): CanvasRenderingContext2D {
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('No 2D canvas');
  return ctx;
}

/** Flagstones: big pale blocks with dark joints and speckle. */
export function flagstone(kit: Kit): THREE.CanvasTexture {
  const size = 512;
  const canvas = kit.canvas2d(size, size);
  const ctx = context(canvas);
  const r = rng(11);
  ctx.fillStyle = '#4a4138';
  ctx.fillRect(0, 0, size, size);
  const rows = 4;
  for (let y = 0; y < rows; y += 1) {
    const offset = (y % 2) * 64;
    for (let x = -1; x < 4; x += 1) {
      const shade = 88 + Math.floor(r() * 30);
      ctx.fillStyle = `rgb(${shade + 8},${shade},${shade - 10})`;
      ctx.fillRect(x * 128 + offset + 3, y * 128 + 3, 122, 122);
    }
  }
  for (let i = 0; i < 9000; i += 1) {
    const v = Math.floor(r() * 60);
    ctx.fillStyle = `rgba(${v},${v},${v},0.12)`;
    ctx.fillRect(r() * size, r() * size, 2, 2);
  }
  return finish(canvas, true, true);
}

/** Ivory-pale maple with a long grain, for the white keys. */
export function ivory(kit: Kit): THREE.CanvasTexture {
  const canvas = kit.canvas2d(128, 512);
  const ctx = context(canvas);
  const r = rng(23);
  ctx.fillStyle = '#e9dfc8';
  ctx.fillRect(0, 0, 128, 512);
  for (let i = 0; i < 70; i += 1) {
    const x = r() * 128;
    ctx.strokeStyle = `rgba(150,120,80,${0.05 + r() * 0.1})`;
    ctx.lineWidth = 1 + r() * 2;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    for (let y = 0; y <= 512; y += 32) ctx.lineTo(x + Math.sin(y * 0.02 + i) * 3, y);
    ctx.stroke();
  }
  return finish(canvas, false, true);
}

/** Dark ebony for the black keys. */
export function ebony(kit: Kit): THREE.CanvasTexture {
  const canvas = kit.canvas2d(128, 512);
  const ctx = context(canvas);
  const r = rng(37);
  ctx.fillStyle = '#1b1613';
  ctx.fillRect(0, 0, 128, 512);
  for (let i = 0; i < 60; i += 1) {
    const x = r() * 128;
    ctx.strokeStyle = `rgba(90,60,40,${0.08 + r() * 0.12})`;
    ctx.lineWidth = 1 + r() * 3;
    ctx.beginPath();
    ctx.moveTo(x, 0);
    for (let y = 0; y <= 512; y += 32) ctx.lineTo(x + Math.sin(y * 0.03 + i * 2) * 4, y);
    ctx.stroke();
  }
  return finish(canvas, false, true);
}

/** Spotted organ metal: tin and lead, brushed downwards. */
export function pipeMetal(kit: Kit): THREE.CanvasTexture {
  const canvas = kit.canvas2d(256, 256);
  const ctx = context(canvas);
  const r = rng(51);
  const g = ctx.createLinearGradient(0, 0, 256, 0);
  g.addColorStop(0, '#8d8f94');
  g.addColorStop(0.45, '#e6e4dc');
  g.addColorStop(0.55, '#f5f2ea');
  g.addColorStop(1, '#7f8186');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 400; i += 1) {
    ctx.fillStyle = `rgba(120,118,110,${0.08 + r() * 0.12})`;
    ctx.beginPath();
    ctx.arc(r() * 256, r() * 256, 1 + r() * 4, 0, Math.PI * 2);
    ctx.fill();
  }
  for (let i = 0; i < 200; i += 1) {
    ctx.fillStyle = `rgba(255,255,255,${r() * 0.08})`;
    ctx.fillRect(r() * 256, 0, 1, 256);
  }
  return finish(canvas, true, true);
}

/** Carved oak, for the case, the jambs and the gallery. */
export function oak(kit: Kit): THREE.CanvasTexture {
  const canvas = kit.canvas2d(256, 256);
  const ctx = context(canvas);
  const r = rng(71);
  ctx.fillStyle = '#4b2f1c';
  ctx.fillRect(0, 0, 256, 256);
  for (let i = 0; i < 90; i += 1) {
    const y = r() * 256;
    ctx.strokeStyle = `rgba(${30 + r() * 40},${18 + r() * 20},${10},${0.25 + r() * 0.3})`;
    ctx.lineWidth = 1 + r() * 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    for (let x = 0; x <= 256; x += 16) ctx.lineTo(x, y + Math.sin(x * 0.03 + i) * 4);
    ctx.stroke();
  }
  return finish(canvas, true, true);
}

/** Masonry blocks for the walls and the vault. */
export function masonry(kit: Kit): THREE.CanvasTexture {
  const size = 512;
  const canvas = kit.canvas2d(size, size);
  const ctx = context(canvas);
  const r = rng(91);
  ctx.fillStyle = '#3c352f';
  ctx.fillRect(0, 0, size, size);
  for (let y = 0; y < 8; y += 1) {
    const offset = (y % 2) * 64;
    for (let x = -1; x < 5; x += 1) {
      const shade = 70 + Math.floor(r() * 26);
      ctx.fillStyle = `rgb(${shade + 10},${shade + 2},${shade - 6})`;
      ctx.fillRect(x * 128 + offset + 2, y * 64 + 2, 124, 60);
    }
  }
  for (let i = 0; i < 6000; i += 1) {
    ctx.fillStyle = `rgba(0,0,0,${r() * 0.12})`;
    ctx.fillRect(r() * size, r() * size, 2, 2);
  }
  return finish(canvas, true, true);
}

/** Stained glass: leaded panes in jewel colours under a pointed arch. */
export function stainedGlass(kit: Kit, seed: number): THREE.CanvasTexture {
  const w = 128;
  const h = 320;
  const canvas = kit.canvas2d(w, h);
  const ctx = context(canvas);
  const r = rng(seed);
  const colours = ['#1f4fa8', '#b0242c', '#d9a52b', '#2c7b54', '#6a3a9c', '#3a8fc8'];
  ctx.fillStyle = '#000000';
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, 70);
  ctx.quadraticCurveTo(0, 0, w / 2, 0);
  ctx.quadraticCurveTo(w, 0, w, 70);
  ctx.lineTo(w, h);
  ctx.closePath();
  ctx.clip();
  const cell = 21;
  for (let y = 0; y < h; y += cell) {
    for (let x = 0; x < w; x += cell) {
      ctx.fillStyle = colours[Math.floor(r() * colours.length)];
      ctx.fillRect(x, y, cell, cell);
    }
  }
  ctx.fillStyle = 'rgba(255,240,200,0.5)';
  ctx.beginPath();
  ctx.arc(w / 2, 80, 30, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0b0b0b';
  ctx.lineWidth = 3;
  for (let y = 0; y < h; y += cell) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  for (let x = 0; x < w; x += cell) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
  ctx.restore();
  return finish(canvas, false, true);
}

/** A soft round glow, white in the middle. */
export function glow(kit: Kit): THREE.CanvasTexture {
  const canvas = kit.canvas2d(64, 64);
  const ctx = context(canvas);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.45)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  return finish(canvas, false, false);
}

/** A beam of window light: bright at the top, gone at the bottom, soft at the sides. */
export function beam(kit: Kit): THREE.CanvasTexture {
  const canvas = kit.canvas2d(64, 256);
  const ctx = context(canvas);
  for (let x = 0; x < 64; x += 1) {
    const side = Math.sin((x / 63) * Math.PI);
    const g = ctx.createLinearGradient(0, 0, 0, 256);
    g.addColorStop(0, `rgba(255,236,200,${0.55 * side})`);
    g.addColorStop(1, 'rgba(255,236,200,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x, 0, 1, 256);
  }
  return finish(canvas, false, false);
}

/** The engraved face of a drawknob: a porcelain disc with the stop's name. */
export function knobFace(kit: Kit, name: string, foot: string, color: string): THREE.CanvasTexture {
  const size = 256;
  const canvas = kit.canvas2d(size, size);
  const ctx = context(canvas);
  const g = ctx.createRadialGradient(110, 100, 10, 128, 128, 128);
  g.addColorStop(0, '#fffaf0');
  g.addColorStop(1, '#d8cdb4');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = color;
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.arc(128, 128, 112, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#2a1c12';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const words = name.split(' ');
  const fontSize = name.length > 9 ? 34 : 42;
  ctx.font = `600 ${fontSize}px Georgia, 'Times New Roman', serif`;
  words.forEach((word, i) => ctx.fillText(word, 128, 118 + (i - (words.length - 1) / 2) * (fontSize + 4) - (foot ? 14 : 0)));
  if (foot) {
    ctx.font = `500 36px Georgia, 'Times New Roman', serif`;
    ctx.fillText(foot, 128, 182);
  }
  return finish(canvas, false, true);
}

/** A painted plaque with a line of text, for the valves and the blower. */
export function plaque(kit: Kit, text: string, color: string): THREE.CanvasTexture {
  const canvas = kit.canvas2d(512, 96);
  const ctx = context(canvas);
  ctx.fillStyle = '#20150d';
  ctx.fillRect(0, 0, 512, 96);
  ctx.strokeStyle = color;
  ctx.lineWidth = 6;
  ctx.strokeRect(6, 6, 500, 84);
  ctx.fillStyle = '#f2e6cc';
  ctx.font = `600 40px Georgia, 'Times New Roman', serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, 256, 50, 470);
  return finish(canvas, false, true);
}
