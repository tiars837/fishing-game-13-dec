// scene.js — painting the lake: sky, mountains, pines and water, all of it
// re-lit by the clock so dawn, noon and the golden hour feel like one day.

import { makeRng, clamp, lerp } from './rng.js';

export const W = 1280;
export const H = 720;
export const HORIZON = 308;

// Palette keyframes across the fishing day (clock minutes).
const SKIES = [
  { at: 360,  top: '#5d7fa8', mid: '#e8a37c', low: '#ffd9a0', sun: '#ffb84d',
    waterTop: '#7fa8b8', waterDeep: '#33566b', far: '#7d8fa8', pine: '#3d5a4a', glow: 0.55 },
  { at: 540,  top: '#6fa8cf', mid: '#bcd9e8', low: '#f4ecd2', sun: '#ffdf8a',
    waterTop: '#8fc3d4', waterDeep: '#3d6a84', far: '#8ba3b8', pine: '#40634e', glow: 0.35 },
  { at: 780,  top: '#4f97c9', mid: '#a8d2e8', low: '#e8f2e4', sun: '#fff3c4',
    waterTop: '#7fbcd2', waterDeep: '#2f6484', far: '#7d9cb5', pine: '#38604a', glow: 0.22 },
  { at: 1020, top: '#5d8fc0', mid: '#c9c9a8', low: '#f7dc9e', sun: '#ffd98a',
    waterTop: '#84b4c2', waterDeep: '#335e74', far: '#8494a8', pine: '#3a5a46', glow: 0.34 },
  { at: 1110, top: '#6b6ba8', mid: '#e08a5a', low: '#ffc46b', sun: '#ff9d4d',
    waterTop: '#a88a7d', waterDeep: '#3d4a63', far: '#6d6d8f', pine: '#2f4a3e', glow: 0.7 },
  { at: 1200, top: '#2c3358', mid: '#7a5a7d', low: '#e08a5a', sun: '#ff8a4d',
    waterTop: '#5d6a8a', waterDeep: '#232f47', far: '#454a6e', pine: '#22382e', glow: 0.85 },
];

function mixHex(a, b, t) {
  const pa = [1, 3, 5].map((i) => parseInt(a.slice(i, i + 2), 16));
  const pb = [1, 3, 5].map((i) => parseInt(b.slice(i, i + 2), 16));
  const c = pa.map((v, i) => Math.round(lerp(v, pb[i], t)));
  return `rgb(${c[0]},${c[1]},${c[2]})`;
}

export function paletteAt(clock) {
  let a = SKIES[0];
  let b = SKIES[SKIES.length - 1];
  for (let i = 0; i < SKIES.length - 1; i++) {
    if (clock >= SKIES[i].at && clock <= SKIES[i + 1].at) { a = SKIES[i]; b = SKIES[i + 1]; break; }
  }
  const t = clamp((clock - a.at) / Math.max(1, b.at - a.at), 0, 1);
  const out = {};
  for (const key of ['top', 'mid', 'low', 'sun', 'waterTop', 'waterDeep', 'far', 'pine']) {
    out[key] = mixHex(a[key], b[key], t);
  }
  out.glow = lerp(a.glow, b.glow, t);
  return out;
}

// Sun travels an arc: rises left at 6:00, sets right at 20:00.
export function sunPos(clock) {
  const t = clamp((clock - 360) / (1200 - 360), 0, 1);
  return {
    x: lerp(150, 1130, t),
    y: HORIZON - 26 - Math.sin(t * Math.PI) * 215,
    t,
  };
}

// Fixed decoration layouts per spot, generated once from a seed so the shore
// does not reshuffle between frames.
const layouts = {};
function layoutFor(spotId) {
  if (layouts[spotId]) return layouts[spotId];
  const rng = makeRng(spotId.length * 7919 + spotId.charCodeAt(0) * 131);
  const pines = [];
  for (let x = -20; x < W + 40; x += 14 + rng() * 22) {
    pines.push({ x, h: 34 + rng() * 58, w: 13 + rng() * 12, lean: (rng() - 0.5) * 5 });
  }
  const clouds = Array.from({ length: 7 }, () => ({
    x: rng() * W, y: 34 + rng() * 130, s: 0.6 + rng() * 1.1, v: 2.5 + rng() * 4,
  }));
  const pads = Array.from({ length: 26 }, () => ({
    x: 330 + rng() * 900, y: HORIZON + 46 + rng() * 300, r: 9 + rng() * 17, a: rng() * 6.28,
  }));
  const reeds = Array.from({ length: 90 }, () => ({
    x: rng() * W, h: 46 + rng() * 90, lean: (rng() - 0.5) * 16, phase: rng() * 6.28,
  }));
  const shimmer = Array.from({ length: 130 }, () => ({
    x: rng() * W, y: HORIZON + 8 + Math.pow(rng(), 1.4) * 380,
    len: 12 + rng() * 46, phase: rng() * 6.28,
  }));
  layouts[spotId] = { pines, clouds, pads, reeds, shimmer };
  return layouts[spotId];
}

function drawPine(ctx, x, baseY, h, w, lean, color) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 3; i++) {
    const y = baseY - (h * i) / 3;
    const half = (w * (1 - i * 0.26)) / 2;
    ctx.moveTo(x + lean * (i / 3) - half, y);
    ctx.lineTo(x + lean * ((i + 1) / 3), y - h / 2.4);
    ctx.lineTo(x + lean * (i / 3) + half, y);
  }
  ctx.fill();
  ctx.fillRect(x - 1.6, baseY - 4, 3.2, 6);
}

export function drawScene(ctx, { clock, spot, t }) {
  const pal = paletteAt(clock);
  const sun = sunPos(clock);
  const lay = layoutFor(spot.id);

  // Sky
  const sky = ctx.createLinearGradient(0, 0, 0, HORIZON + 30);
  sky.addColorStop(0, pal.top);
  sky.addColorStop(0.62, pal.mid);
  sky.addColorStop(1, pal.low);
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, W, HORIZON + 2);

  // Sun with a soft halo
  const halo = ctx.createRadialGradient(sun.x, sun.y, 4, sun.x, sun.y, 150);
  halo.addColorStop(0, pal.sun);
  halo.addColorStop(0.25, pal.sun + '');
  halo.addColorStop(1, 'rgba(255,200,110,0)');
  ctx.save();
  ctx.globalAlpha = 0.55 * pal.glow + 0.2;
  ctx.fillStyle = halo;
  ctx.beginPath(); ctx.arc(sun.x, sun.y, 150, 0, 6.29); ctx.fill();
  ctx.restore();
  ctx.fillStyle = pal.sun;
  ctx.beginPath(); ctx.arc(sun.x, sun.y, 27, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,250,230,0.9)';
  ctx.beginPath(); ctx.arc(sun.x, sun.y, 20, 0, 6.29); ctx.fill();

  // Clouds, drifting slowly, tinted by the hour
  ctx.save();
  for (const c of lay.clouds) {
    const x = ((c.x + t * c.v) % (W + 320)) - 160;
    ctx.globalAlpha = 0.5;
    ctx.fillStyle = clock > 1050 ? '#f2c9a8' : '#ffffff';
    for (const [dx, dy, r] of [[0, 0, 30], [34, 4, 23], [-36, 6, 21], [8, -12, 22]]) {
      ctx.beginPath();
      ctx.ellipse(x + dx * c.s, c.y + dy * c.s, r * c.s * 1.5, r * c.s * 0.52, 0, 0, 6.29);
      ctx.fill();
    }
  }
  ctx.restore();

  // Far mountains, two ridges
  ridge(ctx, 0.42, pal.far, 0.55, 1234);
  ridge(ctx, 0.62, pal.pine, 0.8, 987);

  // Pine treeline along the far shore
  for (const p of lay.pines) drawPine(ctx, p.x, HORIZON + 4, p.h, p.w, p.lean, pal.pine);
  ctx.fillStyle = pal.pine;
  ctx.fillRect(0, HORIZON - 2, W, 7);

  // The cliff that shades the deep channel
  if (spot.cliff > 0) drawCliff(ctx, pal);

  // Water
  const water = ctx.createLinearGradient(0, HORIZON, 0, H);
  water.addColorStop(0, pal.waterTop);
  water.addColorStop(0.35, mixHex('#000000', '#000000', 0) === 'rgb(0,0,0)' ? pal.waterTop : pal.waterTop);
  water.addColorStop(1, pal.waterDeep);
  ctx.fillStyle = water;
  ctx.fillRect(0, HORIZON, W, H - HORIZON);

  // Sky reflection sheen near the horizon
  const sheen = ctx.createLinearGradient(0, HORIZON, 0, HORIZON + 90);
  sheen.addColorStop(0, 'rgba(255,240,210,0.34)');
  sheen.addColorStop(1, 'rgba(255,240,210,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(0, HORIZON, W, 90);

  // Sun glitter path on the water
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 46; i++) {
    const y = HORIZON + 10 + i * 8.6;
    const spread = 14 + i * 3.4;
    const wob = Math.sin(t * 2.2 + i * 1.7) * spread * 0.5;
    const len = spread * (0.5 + 0.5 * Math.abs(Math.sin(t * 1.3 + i * 2.9)));
    ctx.globalAlpha = 0.16 * pal.glow * (1 - i / 60);
    ctx.fillStyle = pal.sun;
    ctx.fillRect(sun.x + wob - len / 2, y, len, 2.6);
  }
  ctx.restore();

  // Shimmer strokes
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1.6;
  for (const s of lay.shimmer) {
    const a = 0.05 + 0.1 * (0.5 + 0.5 * Math.sin(t * 1.6 + s.phase));
    ctx.globalAlpha = a;
    const x = s.x + Math.sin(t * 0.7 + s.phase) * 7;
    ctx.beginPath(); ctx.moveTo(x, s.y); ctx.lineTo(x + s.len, s.y); ctx.stroke();
  }
  ctx.restore();

  // Lily pads where the reeds grow
  if (spot.reed > 0.4) {
    for (const p of lay.pads) {
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.scale(1, 0.55);
      ctx.fillStyle = 'rgba(63,110,66,0.78)';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.arc(0, 0, p.r, p.a + 0.5, p.a + 5.6);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.14)';
      ctx.beginPath(); ctx.arc(-p.r * 0.25, -p.r * 0.2, p.r * 0.4, 0, 6.29); ctx.fill();
      ctx.restore();
    }
  }

  // Foreground reeds framing the bottom corners
  drawReedFringe(ctx, lay, spot, t, pal);

  // Fireflies once the lamps are lit
  if (clock > 1110) {
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 26; i++) {
      const x = (i * 173.3 + Math.sin(t * 0.6 + i * 2.4) * 40 + W) % W;
      const y = HORIZON + 60 + ((i * 97.7) % 300) + Math.cos(t * 0.9 + i) * 14;
      const a = 0.25 + 0.55 * Math.abs(Math.sin(t * 1.8 + i * 1.3));
      ctx.globalAlpha = a;
      ctx.fillStyle = '#ffe9a0';
      ctx.beginPath(); ctx.arc(x, y, 2.2, 0, 6.29); ctx.fill();
    }
    ctx.restore();
  }

  // Gentle vignette to seat the scene
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.55, W / 2, H / 2, H * 1.05);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(10,18,28,0.32)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, W, H);
}

function ridge(ctx, heightScale, color, alpha, seed) {
  const rng = makeRng(seed);
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(0, HORIZON + 2);
  let x = 0;
  while (x < W) {
    const peakW = 130 + rng() * 210;
    const peakH = (60 + rng() * 150) * heightScale;
    ctx.lineTo(x + peakW / 2, HORIZON - peakH);
    ctx.lineTo(x + peakW, HORIZON - peakH * (0.25 + rng() * 0.3));
    x += peakW;
  }
  ctx.lineTo(W, HORIZON + 2);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}

function drawCliff(ctx, pal) {
  ctx.save();
  const grad = ctx.createLinearGradient(1010, 120, 1280, HORIZON + 160);
  grad.addColorStop(0, '#6d6a72');
  grad.addColorStop(1, '#3d4048');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(1280, 96);
  ctx.lineTo(1150, 130);
  ctx.lineTo(1096, 208);
  ctx.lineTo(1132, 300);
  ctx.lineTo(1088, 420);
  ctx.lineTo(1150, 560);
  ctx.lineTo(1280, 620);
  ctx.closePath();
  ctx.fill();
  // strata lines
  ctx.strokeStyle = 'rgba(255,255,255,0.14)';
  ctx.lineWidth = 3;
  for (let i = 0; i < 6; i++) {
    const y = 170 + i * 68;
    ctx.beginPath();
    ctx.moveTo(1110 + (i % 2) * 26, y);
    ctx.lineTo(1280, y - 18);
    ctx.stroke();
  }
  // pines clinging to the top
  for (const [x, h] of [[1180, 52], [1226, 66], [1264, 44]]) {
    drawPine(ctx, x, 128, h, 20, 2, pal.pine);
  }
  ctx.restore();
}

function drawReedFringe(ctx, lay, spot, t, pal) {
  const density = 0.35 + spot.reed * 0.65;
  ctx.save();
  ctx.lineCap = 'round';
  lay.reeds.forEach((r, i) => {
    if (i / lay.reeds.length > density) return;
    // Keep the middle of the lake clear; reeds hug the edges and the dock.
    const edge = Math.min(r.x, W - r.x);
    if (edge > 300 && r.x > 380) return;
    const sway = Math.sin(t * 1.4 + r.phase) * 5;
    const baseY = H + 6;
    const topX = r.x + r.lean + sway;
    const topY = baseY - r.h;
    ctx.strokeStyle = i % 3 ? 'rgba(52,86,58,0.9)' : 'rgba(74,110,66,0.9)';
    ctx.lineWidth = 3.4;
    ctx.beginPath();
    ctx.moveTo(r.x, baseY);
    ctx.quadraticCurveTo(r.x + r.lean * 0.4, baseY - r.h * 0.6, topX, topY);
    ctx.stroke();
    if (i % 4 === 0) { // cattail head
      ctx.fillStyle = '#6d4a26';
      ctx.beginPath();
      ctx.ellipse(topX, topY + 12, 4.4, 15, r.lean * 0.02, 0, 6.29);
      ctx.fill();
    }
  });
  ctx.restore();
  void pal;
}

// A ripple ring expanding on the surface.
export function drawRipple(ctx, x, y, radius, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(x, y, radius, radius * 0.32, 0, 0, 6.29);
  ctx.stroke();
  ctx.restore();
}
