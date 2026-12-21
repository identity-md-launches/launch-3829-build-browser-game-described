// What is drawn over the view on the kit's HUD canvas: the prompt for the
// knob, valve or lever in front of the player, and a ribbon of the last few
// seconds of music, each note a bar in its own colour. Both are placed inside
// the room the kit's own display leaves (hudroom.ts), in every layout.
import type { HudLayout } from '../platform/kit/types';
import { hudRoom, keepClear } from './hudroom';
import { noteHue } from './notes';

export interface RibbonNote { midi: number; start: number; /** -1 while it still sounds. */ end: number }

export interface OverlayState {
  prompt: string | null;
  promptColor: string;
  notes: RibbonNote[];
  now: number;
}

const SECONDS = 8;
const LOW = 44;
const HIGH = 82;

export function clearOverlay(canvas: HTMLCanvasElement): void {
  const ctx = canvas.getContext('2d');
  if (ctx) ctx.clearRect(0, 0, canvas.width, canvas.height);
}

function pill(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number): void {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawOverlay(canvas: HTMLCanvasElement, layout: HudLayout, state: OverlayState): void {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const room = hudRoom(layout);
  const { l, t, r, b } = room.clear;
  if (r - l < 80 || b - t < 40) return;
  ctx.save();
  keepClear(ctx, layout);
  const cx = (l + r) / 2;
  const showRibbon = !room.tight && b - t > 300;
  const ribbonW = Math.min(320, r - l - 8);
  const ribbonH = room.shape === 'upright' ? 34 : 40;
  const ribbonTop = b - ribbonH;

  // The ribbon shows only while it has music on it, fading out a few seconds after the last note ends.
  let latest = -1e9;
  for (const note of state.notes) latest = Math.max(latest, note.end < 0 ? state.now : note.end);
  const ribbonAlpha = Math.max(0, Math.min(1, (SECONDS - (state.now - latest)) / 2));
  if (showRibbon && ribbonAlpha > 0) {
    const x0 = cx - ribbonW / 2;
    ctx.globalAlpha = ribbonAlpha;
    ctx.fillStyle = 'rgba(14, 10, 16, 0.35)';
    pill(ctx, x0, ribbonTop, ribbonW, ribbonH, 10);
    ctx.fill();
    // Three faint stave lines, so the ribbon reads as music.
    ctx.strokeStyle = 'rgba(245, 236, 218, 0.12)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let i = 1; i <= 3; i += 1) {
      const y = Math.round(ribbonTop + (ribbonH * i) / 4) + 0.5;
      ctx.moveTo(x0 + 10, y);
      ctx.lineTo(x0 + ribbonW - 10, y);
    }
    ctx.stroke();
    ctx.save();
    pill(ctx, x0, ribbonTop, ribbonW, ribbonH, 10);
    ctx.clip();
    const pxPerSecond = ribbonW / SECONDS;
    for (const note of state.notes) {
      const end = note.end < 0 ? state.now : note.end;
      if (state.now - end > SECONDS) continue;
      const xa = x0 + ribbonW - (state.now - note.start) * pxPerSecond;
      const xb = x0 + ribbonW - (state.now - end) * pxPerSecond;
      const level = Math.min(1, Math.max(0, (note.midi - LOW) / (HIGH - LOW)));
      const y = ribbonTop + ribbonH - 6 - level * (ribbonH - 12);
      const fade = Math.max(0.25, 1 - (state.now - end) / SECONDS);
      ctx.fillStyle = `hsla(${Math.round(noteHue(note.midi) * 360)}, 75%, 66%, ${fade.toFixed(2)})`;
      pill(ctx, xa, y - 3, Math.max(6, xb - xa), 6, 3);
      ctx.fill();
    }
    ctx.restore();
    ctx.globalAlpha = 1;
  }

  if (state.prompt) {
    ctx.font = '600 15px system-ui, -apple-system, Segoe UI, sans-serif';
    const w = Math.min(r - l - 8, ctx.measureText(state.prompt).width + 32);
    const h = 34;
    const y = showRibbon ? ribbonTop - 12 - h : b - h;
    ctx.fillStyle = 'rgba(14, 10, 16, 0.78)';
    pill(ctx, cx - w / 2, y, w, h, h / 2);
    ctx.fill();
    ctx.strokeStyle = state.promptColor;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = '#f5ecda';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(state.prompt, cx, y + h / 2 + 1, w - 20);
  }
  ctx.restore();
}
