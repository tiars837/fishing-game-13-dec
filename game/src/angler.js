// angler.js — the dock, the fisher, the bending rod, the line and the bobber.
// Poses: 'idle' | 'charge' | 'cast' | 'wait' | 'fight' | 'landed'.

import { clamp, lerp } from './rng.js';
import { HORIZON } from './scene.js';

export const DOCK = { deckY: 478, endX: 348, anglerX: 262 };
const SHOULDER = { x: DOCK.anglerX + 6, y: DOCK.deckY - 118 };
const ROD_LEN = 252;

// Where the rod tip sits for a pose. `swing` is 0..1 through the cast,
// `charge` 0..1 of power held, `tension` 0..1 of line strain.
export function rodTip(pose, { t = 0, swing = 0, charge = 0, tension = 0 } = {}) {
  let angle;
  switch (pose) {
    case 'charge': angle = lerp(-0.62, -1.28, charge); break;      // drawn back
    case 'cast': angle = lerp(-1.28, -0.18, swing * swing); break; // whipped forward
    case 'fight': angle = lerp(-0.72, -0.3, tension); break;       // hauled down by the fish
    case 'landed': angle = -1.05; break;
    case 'wait': angle = -0.78 + Math.sin(t * 1.1) * 0.012; break;
    default: angle = -0.7 + Math.sin(t * 0.9) * 0.015;
  }
  const bend = pose === 'fight' ? tension * 46 : pose === 'charge' ? charge * 18 : 4;
  return {
    x: SHOULDER.x + Math.cos(angle) * ROD_LEN,
    y: SHOULDER.y + Math.sin(angle) * ROD_LEN + bend * 0.35,
    angle, bend,
  };
}

export function drawDock(ctx, t) {
  const { deckY, endX } = DOCK;
  // Posts going into the water, with a wobble of reflection.
  ctx.fillStyle = '#4a3a28';
  for (const x of [46, 150, 252, 332]) {
    ctx.fillRect(x, deckY, 13, 150);
    ctx.fillStyle = 'rgba(74,58,40,0.35)';
    const wob = Math.sin(t * 1.7 + x) * 2.5;
    ctx.fillRect(x + wob, deckY + 148, 13, 44);
    ctx.fillStyle = '#4a3a28';
  }
  // Deck planks.
  for (let i = 0; i < 9; i++) {
    const x = i * 42 - 6;
    ctx.fillStyle = i % 2 ? '#7d5f3d' : '#8a6a44';
    ctx.fillRect(x, deckY - 12, 40, 13);
    ctx.fillStyle = 'rgba(0,0,0,0.22)';
    ctx.fillRect(x, deckY - 2, 40, 2.5);
    ctx.fillStyle = 'rgba(255,240,210,0.13)';
    ctx.fillRect(x, deckY - 12, 40, 2.5);
  }
  ctx.fillStyle = '#5d4630';
  ctx.fillRect(0, deckY + 1, endX + 8, 9);
  // A lantern on the end post, lit as the light goes.
  const lx = endX - 6, ly = deckY - 58;
  ctx.fillStyle = '#4a3a28';
  ctx.fillRect(lx - 3, ly, 6, 58);
  ctx.fillStyle = '#2c2c30';
  ctx.fillRect(lx - 10, ly - 22, 20, 24);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(lx - 6, ly - 18, 12, 15);
  // Creel basket and a coil of spare line beside the angler.
  drawCreel(ctx, 168, deckY - 12);
  ctx.strokeStyle = 'rgba(240,235,220,0.75)';
  ctx.lineWidth = 2.4;
  for (let i = 0; i < 3; i++) {
    ctx.beginPath();
    ctx.ellipse(322, deckY - 8 - i * 3, 17 - i * 3.4, 5.5 - i, 0, 0, 6.29);
    ctx.stroke();
  }
}

function drawCreel(ctx, x, baseY) {
  ctx.save();
  ctx.translate(x, baseY);
  ctx.fillStyle = '#a87f4a';
  ctx.beginPath();
  ctx.moveTo(-30, 0); ctx.lineTo(-24, -34); ctx.lineTo(24, -34); ctx.lineTo(30, 0);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,64,32,0.65)';
  ctx.lineWidth = 2;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath(); ctx.moveTo(-30 + i * 2, -i * 8.5); ctx.lineTo(30 - i * 2, -i * 8.5); ctx.stroke();
  }
  ctx.fillStyle = '#8a6a3a';
  ctx.fillRect(-26, -40, 52, 8);
  ctx.strokeStyle = '#6d5228';
  ctx.lineWidth = 3.4;
  ctx.beginPath(); ctx.arc(0, -40, 17, Math.PI, 0); ctx.stroke();
  ctx.restore();
}

export function drawAngler(ctx, pose, opts = {}) {
  const { t = 0, tension = 0, charge = 0, swing = 0 } = opts;
  const tip = rodTip(pose, opts);
  const breathe = Math.sin(t * 1.6) * 1.4;
  const lean = pose === 'charge' ? -charge * 7
    : pose === 'cast' ? swing * 9
    : pose === 'fight' ? -tension * 10 + Math.sin(t * 7) * tension * 1.6
    : 0;
  const hip = { x: DOCK.anglerX, y: DOCK.deckY - 64 };
  const shoulder = { x: SHOULDER.x + lean, y: SHOULDER.y + breathe * 0.4 };

  ctx.save();
  ctx.lineCap = 'round';

  // Legs in waders, one boot forward.
  ctx.strokeStyle = '#37424a';
  ctx.lineWidth = 13;
  ctx.beginPath(); ctx.moveTo(hip.x - 3, hip.y); ctx.lineTo(hip.x - 13, DOCK.deckY - 4); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(hip.x + 5, hip.y); ctx.lineTo(hip.x + 19, DOCK.deckY - 4); ctx.stroke();
  ctx.fillStyle = '#26303a';
  ctx.fillRect(hip.x - 24, DOCK.deckY - 9, 24, 8);
  ctx.fillRect(hip.x + 9, DOCK.deckY - 9, 26, 8);

  // Coat: a long waxed shape from shoulder to knee.
  const coatGrad = ctx.createLinearGradient(shoulder.x, shoulder.y, hip.x, hip.y + 30);
  coatGrad.addColorStop(0, '#7a5c33');
  coatGrad.addColorStop(1, '#5d4630');
  ctx.fillStyle = coatGrad;
  ctx.beginPath();
  ctx.moveTo(shoulder.x - 15, shoulder.y - 4);
  ctx.quadraticCurveTo(shoulder.x + 17, shoulder.y - 8, shoulder.x + 15, shoulder.y + 16);
  ctx.lineTo(hip.x + 17, hip.y + 26);
  ctx.quadraticCurveTo(hip.x, hip.y + 34, hip.x - 17, hip.y + 26);
  ctx.lineTo(shoulder.x - 15, shoulder.y + 14);
  ctx.closePath();
  ctx.fill();
  // Scarf in ledger red.
  ctx.strokeStyle = '#b84a39';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(shoulder.x - 6, shoulder.y + 2);
  ctx.quadraticCurveTo(shoulder.x - 20, shoulder.y + 20 + Math.sin(t * 2.2) * 2.4,
    shoulder.x - 15, shoulder.y + 38);
  ctx.stroke();

  // Head and wide-brim hat.
  const head = { x: shoulder.x + 3, y: shoulder.y - 21 + breathe * 0.3 };
  ctx.fillStyle = '#e0aa7e';
  ctx.beginPath(); ctx.arc(head.x, head.y, 13.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#8a6a3a';
  ctx.beginPath(); ctx.ellipse(head.x, head.y - 8, 24, 5.4, -0.06, 0, 6.29); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(head.x - 13, head.y - 8);
  ctx.quadraticCurveTo(head.x, head.y - 30, head.x + 13, head.y - 8);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#b84a39';
  ctx.fillRect(head.x - 13, head.y - 12, 26, 4.4);

  // Arms to the rod grip; the far arm works the reel while fighting.
  const grip = { x: shoulder.x + 34, y: shoulder.y + 26 };
  const reelHand = pose === 'fight'
    ? { x: grip.x + 4 + Math.cos(t * 11) * 7, y: grip.y + 13 + Math.sin(t * 11) * 7 }
    : { x: grip.x + 2, y: grip.y + 12 };
  ctx.strokeStyle = '#6d5228';
  ctx.lineWidth = 10.5;
  ctx.beginPath(); ctx.moveTo(shoulder.x + 8, shoulder.y + 8);
  ctx.quadraticCurveTo(shoulder.x + 26, shoulder.y + 30, grip.x, grip.y); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(shoulder.x + 2, shoulder.y + 10);
  ctx.quadraticCurveTo(shoulder.x + 20, shoulder.y + 36, reelHand.x, reelHand.y); ctx.stroke();
  ctx.fillStyle = '#e0aa7e';
  ctx.beginPath(); ctx.arc(grip.x, grip.y, 6, 0, 6.29); ctx.fill();
  ctx.beginPath(); ctx.arc(reelHand.x, reelHand.y, 5.6, 0, 6.29); ctx.fill();

  // The rod itself: a tapered curve that bends under load.
  const midX = (grip.x + tip.x) / 2;
  const midY = (grip.y + tip.y) / 2 + tip.bend * 0.55;
  ctx.strokeStyle = '#4a3620';
  ctx.lineWidth = 4.4;
  ctx.beginPath();
  ctx.moveTo(grip.x, grip.y);
  ctx.quadraticCurveTo(midX, midY, tip.x, tip.y);
  ctx.stroke();
  ctx.strokeStyle = '#6d5228';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(grip.x, grip.y);
  ctx.quadraticCurveTo(midX, midY, tip.x, tip.y);
  ctx.stroke();
  // Reel under the grip.
  ctx.fillStyle = '#8a8f96';
  ctx.beginPath(); ctx.arc(grip.x + 3, grip.y + 12, 8.5, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#565b62';
  ctx.beginPath(); ctx.arc(grip.x + 3, grip.y + 12, 4.6, 0, 6.29); ctx.fill();
  // Cork handle.
  ctx.strokeStyle = '#c9a468';
  ctx.lineWidth = 7;
  ctx.beginPath();
  ctx.moveTo(grip.x - 16, grip.y + 7);
  ctx.lineTo(grip.x + 10, grip.y - 3);
  ctx.stroke();

  ctx.restore();
  return tip;
}
// Line from rod tip to bobber or fish: slack sags, tension pulls it straight
// and makes it sing (a fine shiver along its length).
export function drawLine(ctx, tip, target, { tension = 0, t = 0 } = {}) {
  const dist = Math.hypot(target.x - tip.x, target.y - tip.y);
  const sag = (1 - clamp(tension, 0, 1)) * Math.min(90, dist * 0.16);
  const midX = (tip.x + target.x) / 2;
  const midY = (tip.y + target.y) / 2 + sag;
  ctx.save();
  ctx.strokeStyle = tension > 0.75 ? 'rgba(255,240,220,0.95)' : 'rgba(245,248,250,0.8)';
  ctx.lineWidth = tension > 0.6 ? 1.9 : 1.4;
  ctx.beginPath();
  ctx.moveTo(tip.x, tip.y);
  if (tension > 0.55) {
    const steps = 24;
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      const x = (1 - u) * (1 - u) * tip.x + 2 * (1 - u) * u * midX + u * u * target.x;
      const y = (1 - u) * (1 - u) * tip.y + 2 * (1 - u) * u * midY + u * u * target.y
        + Math.sin(u * 22 - t * 46) * tension * 2.1 * Math.sin(u * Math.PI);
      ctx.lineTo(x, y);
    }
  } else {
    ctx.quadraticCurveTo(midX, midY, target.x, target.y);
  }
  ctx.stroke();
  ctx.restore();
}

export function drawBobber(ctx, x, y, dip = 0, t = 0) {
  const bobY = y + Math.sin(t * 2.4 + x * 0.05) * 2 + dip * 16;
  ctx.save();
  // Its reflection first.
  ctx.globalAlpha = 0.3;
  ctx.fillStyle = '#c0392b';
  ctx.beginPath(); ctx.ellipse(x, bobY + 12, 8, 3.4, 0, 0, 6.29); ctx.fill();
  ctx.globalAlpha = 1;
  // Stem and body: red over white, the oldest signal on the lake.
  ctx.strokeStyle = '#333';
  ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x, bobY - 17); ctx.lineTo(x, bobY + 4); ctx.stroke();
  ctx.fillStyle = '#e4572e';
  ctx.beginPath(); ctx.arc(x, bobY - 17, 3.6, 0, 6.29); ctx.fill();
  ctx.beginPath();
  ctx.arc(x, bobY, 9, Math.PI, 0);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#fdf6e0';
  ctx.beginPath();
  ctx.arc(x, bobY, 9, 0, Math.PI);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = 'rgba(40,50,60,0.4)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.arc(x, bobY, 9, 0, 6.29); ctx.stroke();
  ctx.restore();
  return bobY;
}

export { HORIZON };
