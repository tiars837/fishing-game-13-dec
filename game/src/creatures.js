// creatures.js — drawing the fish themselves: one painter that bends a body
// outline, fins and markings to each species, plus the dark shape that
// cruises under the surface before it ever takes the bait.

import { clamp } from './rng.js';

// Draw a fish centred at (0,0), nose pointing +x, `size` = body length px.
// `bend` curves the spine (swimming), `flap` works the tail.
export function drawFish(ctx, species, size, { bend = 0, flap = 0, alpha = 1 } = {}) {
  const { colors, body } = species;
  const L = size * body.len;
  const D = size * body.deep;
  ctx.save();
  ctx.globalAlpha = alpha;

  const spine = (t) => Math.sin(t * Math.PI) * bend * size * 0.16;
  const halfDepth = (t) => {
    // Deepest a little behind the head, tapering to the tail wrist.
    const head = Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.62);
    const tailTaper = 1 - Math.pow(Math.max(0, t - 0.55) / 0.45, 1.6) * 0.82;
    return (D / 2) * head * tailTaper;
  };

  // Tail fin first, behind the body.
  const tailX = -L / 2;
  const tailY = spine(1);
  const sweep = Math.sin(flap) * size * 0.1;
  ctx.fillStyle = colors.fin;
  ctx.beginPath();
  const tailLen = size * (body.tail === 'fan' ? 0.34 : 0.3);
  const tailSpread = D * (body.tail === 'fan' ? 0.95 : 0.72);
  if (body.tail === 'point') {
    ctx.moveTo(tailX + 4, tailY);
    ctx.lineTo(tailX - tailLen, tailY + sweep);
    ctx.lineTo(tailX + 4, tailY + D * 0.1);
  } else if (body.tail === 'shark') {
    ctx.moveTo(tailX + 4, tailY - D * 0.1);
    ctx.lineTo(tailX - tailLen * 0.8, tailY - tailSpread + sweep);
    ctx.lineTo(tailX - tailLen * 0.35, tailY + sweep * 0.5);
    ctx.lineTo(tailX - tailLen * 0.55, tailY + tailSpread * 0.55 + sweep);
    ctx.lineTo(tailX + 4, tailY + D * 0.12);
  } else {
    ctx.moveTo(tailX + 6, tailY - D * 0.14);
    ctx.quadraticCurveTo(tailX - tailLen * 0.6, tailY - tailSpread + sweep,
      tailX - tailLen, tailY - tailSpread * 0.82 + sweep);
    if (body.tail === 'fork') {
      ctx.lineTo(tailX - tailLen * 0.55, tailY + sweep * 0.6);
      ctx.lineTo(tailX - tailLen, tailY + tailSpread * 0.82 + sweep);
    } else {
      ctx.quadraticCurveTo(tailX - tailLen * 1.05, tailY + sweep,
        tailX - tailLen, tailY + tailSpread * 0.82 + sweep);
    }
    ctx.quadraticCurveTo(tailX - tailLen * 0.6, tailY + tailSpread + sweep,
      tailX + 6, tailY + D * 0.14);
  }
  ctx.closePath();
  ctx.fill();

  // Body silhouette, nose at +L/2.
  const bodyPath = () => {
    ctx.beginPath();
    const steps = 26;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;               // 0 = nose, 1 = tail
      const x = L / 2 - t * L;
      const y = spine(t) - halfDepth(t);
      if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    for (let i = steps; i >= 0; i--) {
      const t = i / steps;
      const x = L / 2 - t * L;
      const y = spine(t) + halfDepth(t) * 0.92;
      ctx.lineTo(x, y);
    }
    ctx.closePath();
  };

  const grad = ctx.createLinearGradient(0, -D / 2, 0, D / 2);
  grad.addColorStop(0, colors.back);
  grad.addColorStop(0.55, colors.back);
  grad.addColorStop(1, colors.belly);
  bodyPath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Markings, clipped to the body.
  ctx.save();
  bodyPath();
  ctx.clip();
  drawPattern(ctx, species, L, D, spine);
  // Wet sheen along the flank.
  const sheen = ctx.createLinearGradient(0, -D / 2, 0, D * 0.1);
  sheen.addColorStop(0, 'rgba(255,255,255,0.4)');
  sheen.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = sheen;
  ctx.fillRect(-L / 2, -D / 2, L, D * 0.62);
  ctx.restore();

  // Dorsal fin.
  ctx.fillStyle = colors.fin;
  ctx.beginPath();
  const dx0 = L * 0.12, dx1 = -L * 0.22;
  ctx.moveTo(dx0, spine(0.38) - halfDepth(0.38) + 2);
  ctx.quadraticCurveTo((dx0 + dx1) / 2, spine(0.5) - D * 0.78, dx1, spine(0.62) - halfDepth(0.62) + 2);
  ctx.closePath();
  ctx.fill();

  // Pectoral fin, paddling.
  ctx.save();
  ctx.translate(L * 0.22, D * 0.16);
  ctx.rotate(0.5 + Math.sin(flap * 1.4) * 0.35);
  ctx.fillStyle = colors.fin;
  ctx.globalAlpha = alpha * 0.9;
  ctx.beginPath();
  ctx.ellipse(-size * 0.09, size * 0.05, size * 0.13, size * 0.055, 0.5, 0, 6.29);
  ctx.fill();
  ctx.restore();

  // Gill curve and eye.
  ctx.strokeStyle = 'rgba(30,40,50,0.35)';
  ctx.lineWidth = Math.max(1.2, size * 0.012);
  ctx.beginPath();
  ctx.arc(L * 0.3, spine(0.2), D * 0.27, -1.05, 1.05);
  ctx.stroke();
  const eyeX = L * 0.38, eyeY = spine(0.12) - D * 0.13;
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(eyeX, eyeY, size * 0.033, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#1c2733';
  ctx.beginPath(); ctx.arc(eyeX + size * 0.009, eyeY, size * 0.02, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.arc(eyeX + size * 0.02, eyeY - size * 0.014, size * 0.01, 0, 6.29); ctx.fill();

  // Mouth, slightly open — it has just made a decision.
  ctx.strokeStyle = 'rgba(30,40,50,0.55)';
  ctx.lineWidth = Math.max(1.2, size * 0.014);
  ctx.beginPath();
  ctx.arc(L / 2 - size * 0.015, spine(0) + D * 0.05, size * 0.045, 0.4, 2.2);
  ctx.stroke();

  if (species.body.pattern === 'whiskers') {
    ctx.strokeStyle = 'rgba(40,38,48,0.8)';
    ctx.lineWidth = Math.max(1.2, size * 0.012);
    for (const s of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(L / 2 - 2, spine(0) + s * D * 0.08);
      ctx.quadraticCurveTo(L / 2 + size * 0.14, spine(0) + s * D * 0.3,
        L / 2 + size * 0.2, spine(0) + s * D * 0.52);
      ctx.stroke();
    }
  }
  ctx.restore();
}

function drawPattern(ctx, species, L, D, spine) {
  const { colors, body } = species;
  ctx.fillStyle = colors.stripe;
  switch (body.pattern) {
    case 'bars':
      ctx.globalAlpha = 0.5;
      for (let i = 0; i < 5; i++) {
        const t = 0.22 + i * 0.15;
        const x = L / 2 - t * L;
        ctx.fillRect(x - L * 0.028, spine(t) - D / 2, L * 0.056, D);
      }
      break;
    case 'band':
      ctx.globalAlpha = 0.55;
      ctx.beginPath();
      ctx.ellipse(0, spine(0.5), L * 0.42, D * 0.13, 0, 0, 6.29);
      ctx.fill();
      break;
    case 'speckle':
    case 'spots': {
      ctx.globalAlpha = 0.6;
      let s = species.id.length * 977;
      const rand = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
      for (let i = 0; i < 46; i++) {
        const t = 0.08 + rand() * 0.85;
        const x = L / 2 - t * L;
        const y = spine(t) + (rand() - 0.5) * D * 0.72;
        ctx.beginPath();
        ctx.arc(x, y, 1.6 + rand() * 3.2, 0, 6.29);
        ctx.fill();
      }
      break;
    }
    case 'scales':
      ctx.globalAlpha = 0.28;
      ctx.strokeStyle = colors.stripe;
      ctx.lineWidth = 1.6;
      for (let row = 0; row < 4; row++) {
        for (let i = 0; i < 9; i++) {
          const x = L * 0.36 - i * L * 0.09 + (row % 2) * L * 0.045;
          const y = -D * 0.3 + row * D * 0.2;
          ctx.beginPath();
          ctx.arc(x, y, L * 0.045, 0.15, Math.PI - 0.15);
          ctx.stroke();
        }
      }
      break;
    case 'patches':
      ctx.globalAlpha = 0.92;
      for (const [tx, ty, r] of [[0.2, -0.16, 0.16], [0.48, 0.1, 0.2], [0.74, -0.12, 0.14], [0.36, 0.24, 0.1]]) {
        ctx.beginPath();
        ctx.ellipse(L / 2 - tx * L, spine(tx) + ty * D, L * r * 0.6, D * r, 0.4, 0, 6.29);
        ctx.fill();
      }
      break;
    case 'plates':
      ctx.globalAlpha = 0.85;
      for (let i = 0; i < 7; i++) {
        const t = 0.16 + i * 0.12;
        const x = L / 2 - t * L;
        ctx.beginPath();
        ctx.moveTo(x, spine(t) - D * 0.3);
        ctx.lineTo(x + L * 0.03, spine(t));
        ctx.lineTo(x, spine(t) + D * 0.3);
        ctx.lineTo(x - L * 0.03, spine(t));
        ctx.closePath();
        ctx.fill();
      }
      break;
    case 'glow':
      ctx.globalAlpha = 0.8;
      ctx.fillStyle = '#cfe4ff';
      for (let i = 0; i < 8; i++) {
        const t = 0.14 + i * 0.11;
        ctx.beginPath();
        ctx.arc(L / 2 - t * L, spine(t) + D * 0.12, 2.6, 0, 6.29);
        ctx.fill();
      }
      break;
    default:
      break;
  }
  ctx.globalAlpha = 1;
}

// The shape under the surface: no colour, just intent.
export function drawShadow(ctx, species, size, bend, flap, depthAlpha) {
  ctx.save();
  ctx.translate(0, size * 0.1);
  ctx.scale(1, 0.82);
  drawFish(ctx, { ...species, colors: {
    back: '#1d3038', belly: '#1d3038', fin: '#1d3038', stripe: '#1d3038',
  } }, size, { bend, flap, alpha: clamp(depthAlpha, 0.12, 0.5) });
  ctx.restore();
}

// Splash particles: a tiny pool the cast and fight code can throw around.
export class Splashes {
  constructor() { this.drops = []; }
  burst(x, y, count, power = 1) {
    for (let i = 0; i < count; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * 1.7;
      const v = (60 + Math.random() * 190) * power;
      this.drops.push({
        x, y,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v,
        r: 1.4 + Math.random() * 2.8,
        life: 0.55 + Math.random() * 0.5,
        age: 0,
      });
    }
  }
  update(dt) {
    for (const d of this.drops) {
      d.age += dt;
      d.vy += 620 * dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
    }
    this.drops = this.drops.filter((d) => d.age < d.life);
  }
  draw(ctx) {
    ctx.save();
    ctx.fillStyle = 'rgba(240,250,255,0.9)';
    for (const d of this.drops) {
      ctx.globalAlpha = 0.85 * (1 - d.age / d.life);
      ctx.beginPath();
      ctx.arc(d.x, d.y, d.r, 0, 6.29);
      ctx.fill();
    }
    ctx.restore();
  }
}
