// audio.js — every sound is synthesised: cast whoosh, bobber plip, the bite
// splash, a reel that clicks faster as the line tightens, and a soft chime
// when a fish lands in the creel. No audio files, no network.

let ctx = null;
let master = null;
let enabled = true;
let reelOsc = null;
let reelGain = null;
let lastClick = 0;

export function setSound(on) {
  enabled = on;
  if (master) master.gain.value = on ? 0.5 : 0;
}
export const soundOn = () => enabled;

function ensure() {
  if (ctx) {
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  master = ctx.createGain();
  master.gain.value = enabled ? 0.5 : 0;
  master.connect(ctx.destination);
  return ctx;
}

// Must be called from a user gesture at least once.
export function unlockAudio() { ensure(); }

function tone({ freq = 440, to = null, dur = 0.2, type = 'sine', gain = 0.2, delay = 0 }) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (to) osc.frequency.exponentialRampToValueAtTime(Math.max(30, to), t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g).connect(master);
  osc.start(t0);
  osc.stop(t0 + dur + 0.05);
}

function noiseBurst({ dur = 0.25, gain = 0.25, freq = 900, q = 0.8, delay = 0, sweepTo = null }) {
  if (!ensure()) return;
  const t0 = ctx.currentTime + delay;
  const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource();
  src.buffer = buffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.setValueAtTime(freq, t0);
  if (sweepTo) filter.frequency.exponentialRampToValueAtTime(sweepTo, t0 + dur);
  filter.Q.value = q;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t0);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  src.connect(filter).connect(g).connect(master);
  src.start(t0);
}

export const sfx = {
  cast() { noiseBurst({ dur: 0.45, gain: 0.16, freq: 500, sweepTo: 1800, q: 1.4 }); },
  plip() {
    tone({ freq: 620, to: 240, dur: 0.16, gain: 0.22 });
    noiseBurst({ dur: 0.12, gain: 0.1, freq: 1600 });
  },
  nibble() { tone({ freq: 880, to: 660, dur: 0.09, gain: 0.1 }); },
  bite() {
    noiseBurst({ dur: 0.4, gain: 0.34, freq: 1100, sweepTo: 500 });
    tone({ freq: 300, to: 90, dur: 0.3, type: 'triangle', gain: 0.25 });
  },
  hook() { tone({ freq: 520, to: 980, dur: 0.14, type: 'triangle', gain: 0.2 }); },
  splash(big = 1) {
    noiseBurst({ dur: 0.3 * big, gain: 0.2 * big, freq: 900, sweepTo: 420 });
  },
  snap() {
    tone({ freq: 1400, to: 200, dur: 0.22, type: 'sawtooth', gain: 0.16 });
    noiseBurst({ dur: 0.18, gain: 0.2, freq: 2400 });
  },
  escape() { tone({ freq: 420, to: 180, dur: 0.4, type: 'triangle', gain: 0.16 }); },
  caught(rare = false) {
    const notes = rare ? [659, 880, 1108, 1318] : [523, 659, 784];
    notes.forEach((f, i) => tone({ freq: f, dur: 0.34, type: 'triangle', gain: 0.2, delay: i * 0.11 }));
    noiseBurst({ dur: 0.5, gain: 0.12, freq: 700, sweepTo: 300, delay: 0.05 });
  },
  coin() {
    tone({ freq: 1320, dur: 0.09, type: 'square', gain: 0.07 });
    tone({ freq: 1760, dur: 0.16, type: 'square', gain: 0.07, delay: 0.07 });
  },
  buy() { sfx.coin(); tone({ freq: 880, dur: 0.2, type: 'triangle', gain: 0.14, delay: 0.12 }); },
  deny() { tone({ freq: 220, to: 170, dur: 0.2, type: 'square', gain: 0.08 }); },
  ui() { tone({ freq: 700, dur: 0.06, type: 'triangle', gain: 0.08 }); },
  dusk() { [392, 330, 262].forEach((f, i) => tone({ freq: f, dur: 0.6, type: 'sine', gain: 0.14, delay: i * 0.28 })); },
};

// The reel: a click train whose rate follows how hard you are winding,
// pitched up as the line approaches its limit.
export function reelSound(winding, tension, now) {
  if (!winding || !ensure()) return;
  const interval = 90 - tension * 55; // ms between clicks
  if (now - lastClick < interval) return;
  lastClick = now;
  tone({ freq: 900 + tension * 900, dur: 0.03, type: 'square', gain: 0.045 });
}

export function stopReel() {
  if (reelOsc) { try { reelOsc.stop(); } catch { /* already stopped */ } reelOsc = null; }
  reelGain = null;
}
