// main.js — Stillwater Ledger: one lake, one rod, one long day.
// Phases: title -> idle -> charge -> casting -> wait -> fight -> catch card,
// with the ledger and the dusk summary laid over the top.

import { clamp, lerp, range } from './rng.js';
import { SPECIES, speciesById, chooseSpecies, rollFish, formatKg } from './fish.js';
import {
  newGame, spotById, rodOf, lineOf, lureOf, clockText, phaseName,
  creelValue, recordCatch, sellCreel, startNextDay,
  DAY_START, DAY_END, BAIT_PRICE, BAIT_PACK, GEAR,
} from './state.js';
import { drawScene, drawRipple, W, H, HORIZON } from './scene.js';
import { drawFish, drawShadow, Splashes } from './creatures.js';
import { drawDock, drawAngler, drawLine, drawBobber, rodTip, DOCK } from './angler.js';
import { landingFor, ZONE_LABEL, ShadowSwimmer, WaitForBite } from './cast.js';
import { Fight } from './reel.js';
import { renderLedger } from './ledger.js';
import { sfx, reelSound, unlockAudio, setSound, soundOn } from './audio.js';

const canvas = document.getElementById('lake');
const ctx = canvas.getContext('2d');
const $ = (id) => document.getElementById(id);

const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed')) || (Date.now() % 100000);
const shot = params.get('shot');
const game = newGame(seed);

let phase = 'title';
let ledgerTab = 'creel';
let ledgerReturn = 'idle';
let tGlobal = 0;
let lastFrame = performance.now();

// Cast state
let charge = 0;
let chargeDir = 1;
let castAnim = null;      // {from, to, u, landing}
let bobber = null;        // {x, y, zone, metres}
let wait = null;          // WaitForBite
let hookedSpecies = null;
let hookedFish = null;
let fight = null;
let fightStart = 0;
let ripples = [];
let splashes = new Splashes();
let shadows = [];
let bannerTimer = 0;
let hintOverride = '';

const waterY = (x) => 596 - (x - 448) * 0.27;

function makeShadows() {
  const rng = game.rng;
  const locals = SPECIES.filter((s) => s.spots.includes(game.spot) && s.rarity !== 'legendary');
  shadows = Array.from({ length: 5 }, (_, i) =>
    new ShadowSwimmer(rng, locals[i % locals.length], HORIZON + 90 + i * 52));
}
makeShadows();

// ---------- HUD ----------
function refreshHud() {
  $('day-label').textContent = `Day ${game.day}`;
  $('clock-label').textContent = clockText(game.clock);
  $('phase-label').textContent = phaseName(game.clock);
  const dayT = clamp((game.clock - DAY_START) / (DAY_END - DAY_START), 0, 1);
  const dot = $('sun-dot');
  dot.style.left = `${dayT * 100}%`;
  dot.style.top = `${16 - Math.sin(dayT * Math.PI) * 15}px`;
  $('coins').textContent = game.coins;
  $('creel-count').textContent = game.creel.length;
  $('creel-value').textContent = creelValue(game);
  $('gear-line').textContent =
    `${rodOf(game).name} · ${lineOf(game).name} · ${lureOf(game).name}` +
    (game.useBait ? ` · bait ×${game.bait}` : ' · no bait');
  const bar = $('spot-bar');
  bar.innerHTML = '';
  for (const spot of ['dock', 'reeds', 'deep'].map(spotById)) {
    const owned = !!game.spotsOwned[spot.id];
    const btn = document.createElement('button');
    btn.className = `spot-btn${game.spot === spot.id ? ' active' : ''}${owned ? '' : ' locked'}`;
    btn.textContent = owned ? spot.name : `${spot.name} · ${spot.price}c`;
    btn.addEventListener('click', () => {
      unlockAudio();
      if (!owned) { openLedger('tackle'); return; }
      if (phase !== 'idle') return;
      game.spot = spot.id;
      makeShadows();
      sfx.ui();
      setHint(`You settle in at ${spot.name}. ${spot.blurb}`);
      refreshHud();
    });
    bar.append(btn);
  }
}

function setHint(text) { $('hint').innerHTML = text; }
function banner(text, small = false, seconds = 1.6) {
  const b = $('banner');
  b.textContent = text;
  b.className = `show${small ? ' small' : ''}`;
  bannerTimer = seconds;
}

// ---------- flow ----------
function startCharge() {
  if (phase !== 'idle') return;
  phase = 'charge';
  charge = 0;
  chargeDir = 1;
  $('power-wrap').classList.remove('hidden');
  setHint('Release to throw — far water hides bigger secrets, and bigger tempers.');
}

function releaseCast() {
  if (phase !== 'charge') return;
  $('power-wrap').classList.add('hidden');
  const landing = landingFor(charge, rodOf(game).cast);
  const tip = rodTip('cast', { swing: 0 });
  castAnim = {
    from: { x: tip.x, y: tip.y },
    to: { x: landing.x, y: waterY(landing.x) },
    u: 0,
    landing,
  };
  phase = 'casting';
  sfx.cast();
  game.clock = Math.min(DAY_END, game.clock + 6);
}

function bobberLands() {
  const { landing } = castAnim;
  bobber = { x: landing.x, y: waterY(landing.x), zone: landing.zone, metres: landing.metres };
  castAnim = null;
  splashes.burst(bobber.x, bobber.y, 16, 0.8);
  ripples.push({ x: bobber.x, y: bobber.y, r: 6, a: 0.8 });
  sfx.plip();
  const baited = game.useBait && game.bait > 0;
  if (baited) game.bait -= 1;
  hookedSpecies = chooseSpecies(game.rng, {
    zone: landing.zone, spot: game.spot, clock: game.clock,
    lureTier: game.gear.lure, baited,
  });
  hookedFish = rollFish(game.rng, hookedSpecies);
  wait = new WaitForBite(game.rng, hookedSpecies, {
    lureTier: game.gear.lure, baited,
    spooked: charge > 0.97 ? 2.5 : 0,
  });
  phase = 'wait';
  setHint(`Bobber down in ${ZONE_LABEL[landing.zone]}. Watch it — strike on the plunge, not the nibble.`);
  refreshHud();
}

function strike() {
  if (phase !== 'wait' || !wait) return;
  const result = wait.strike();
  if (result === 'hooked') {
    sfx.hook();
    splashes.burst(bobber.x, bobber.y, 30, 1.3);
    fight = new Fight(game.rng, hookedFish, hookedSpecies, {
      startMetres: bobber.metres, rod: rodOf(game), line: lineOf(game),
    });
    fightStart = bobber.metres;
    phase = 'fight';
    $('fight-wrap').classList.remove('hidden');
    $('fight-name').textContent = hookedSpecies.rarity === 'legendary'
      ? 'Something enormous is on!' : 'Fish on!';
    banner('Fish on!', false, 1.1);
    setHint('Hold to reel. When it gathers and surges, ease off or the line will sing — then snap.');
  } else if (result === 'spooked') {
    sfx.splash(0.7);
    banner('Too soon — spooked it.', true, 1.4);
    endCast('The water settles. Cast again when you are ready.');
  }
}

function endCast(hint) {
  phase = 'idle';
  bobber = null;
  wait = null;
  fight = null;
  $('fight-wrap').classList.add('hidden');
  if (hint) setHint(hint);
  refreshHud();
  maybeDayEnd();
}

function landFish() {
  const species = hookedSpecies;
  const fish = hookedFish;
  const { isNew, isBest } = recordCatch(game, fish, species);
  sfx.caught(species.rarity === 'rare' || species.rarity === 'legendary');
  phase = 'catchcard';
  $('fight-wrap').classList.add('hidden');
  $('catch-ribbon').textContent =
    species.rarity === 'legendary' ? 'The legend itself!' :
    isNew ? 'New species for the journal!' : 'Caught!';
  $('catch-name').textContent = species.name;
  $('catch-facts').innerHTML =
    `${formatKg(fish.kg)} · worth <b>${fish.value} coins</b> · ` +
    `<span class="rarity ${species.rarity}">${species.rarity}</span>`;
  $('catch-note').textContent = isBest && !isNew
    ? `A personal best. ${species.note}` : species.note;
  const art = $('catch-art').getContext('2d');
  art.clearRect(0, 0, 420, 190);
  const glow = art.createRadialGradient(210, 95, 10, 210, 95, 190);
  glow.addColorStop(0, 'rgba(255,233,176,0.85)');
  glow.addColorStop(1, 'rgba(255,233,176,0)');
  art.fillStyle = glow;
  art.fillRect(0, 0, 420, 190);
  art.save();
  art.translate(210, 98);
  art.rotate(-0.06);
  drawFish(art, species, Math.min(268, 170 + fish.kg * 22), { bend: 0.5, flap: 1.2 });
  art.restore();
  $('catch-card').classList.remove('hidden');
  refreshHud();
}

function maybeDayEnd() {
  if (game.clock >= DAY_END && phase === 'idle') showSummary();
}

function showSummary() {
  phase = 'summary';
  const stats = game.dayStats;
  const unsold = creelValue(game);
  $('summary-title').textContent = `Day ${game.day} — dusk settles on the lake`;
  $('summary-body').innerHTML =
    `<div>Fish landed: <b>${stats.caught}</b></div>` +
    (stats.bestName ? `<div>Best of the day: <b>${stats.bestName}</b>, ${formatKg(stats.bestKg)}</div>` : '') +
    (stats.newSpecies.length ? `<div>New in the journal: <b>${stats.newSpecies.join(', ')}</b></div>` : '') +
    `<div>Sold during the day: <b>${stats.sold} coins</b></div>` +
    (unsold ? `<div>Still in the creel: <b>${game.creel.length} fish, ${unsold} coins</b> — the miller buys at dawn prices.</div>` : '') +
    `<div class="total">The day was worth ${stats.sold + unsold} coins.</div>`;
  $('day-summary').classList.remove('hidden');
  sfx.dusk();
}

// ---------- ledger ----------
function openLedger(tab = 'creel') {
  if (phase !== 'idle' && phase !== 'title') return;
  ledgerReturn = phase;
  phase = 'ledger';
  ledgerTab = tab;
  $('ledger').classList.remove('hidden');
  drawLedger();
}
function closeLedger() {
  $('ledger').classList.add('hidden');
  phase = ledgerReturn === 'title' ? 'title' : 'idle';
  refreshHud();
}
function drawLedger() {
  renderLedger(game, ledgerTab, {
    onSell() {
      const total = sellCreel(game);
      if (total) { sfx.coin(); banner(`Sold for ${total} coins`, true, 1.3); }
      drawLedger(); refreshHud();
    },
    onBuyGear(kind) {
      const next = GEAR[kind].tiers[game.gear[kind] + 1];
      if (!next || game.coins < next.price) { sfx.deny(); return; }
      game.coins -= next.price;
      game.gear[kind] += 1;
      sfx.buy();
      banner(`${next.name} — yours.`, true, 1.3);
      drawLedger(); refreshHud();
    },
    onBuyBait() {
      if (game.coins < BAIT_PRICE) { sfx.deny(); return; }
      game.coins -= BAIT_PRICE;
      game.bait += BAIT_PACK;
      sfx.buy();
      drawLedger(); refreshHud();
    },
    onToggleBait() { game.useBait = !game.useBait; sfx.ui(); drawLedger(); refreshHud(); },
    onBuySpot(id) {
      const spot = spotById(id);
      if (game.coins < spot.price) { sfx.deny(); return; }
      game.coins -= spot.price;
      game.spotsOwned[id] = true;
      sfx.buy();
      banner(`${spot.name} is yours to fish.`, true, 1.6);
      drawLedger(); refreshHud();
    },
  });
}

// ---------- input ----------
let holding = false;
function pressDown() {
  unlockAudio();
  if (holding) return;
  holding = true;
  if (phase === 'idle') startCharge();
  else if (phase === 'wait') strike();
}
function pressUp() {
  if (!holding) return;
  holding = false;
  if (phase === 'charge') releaseCast();
}
canvas.addEventListener('pointerdown', (e) => { e.preventDefault(); pressDown(); });
window.addEventListener('pointerup', pressUp);
window.addEventListener('keydown', (e) => {
  if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) pressDown(); }
  else if (e.code === 'KeyL') { phase === 'ledger' ? closeLedger() : openLedger(); }
  else if (e.code === 'KeyM') toggleSound();
  else if (e.code === 'Escape' && phase === 'ledger') closeLedger();
  else if (['Digit1', 'Digit2', 'Digit3'].includes(e.code) && phase === 'idle') {
    const id = ['dock', 'reeds', 'deep'][Number(e.code.slice(-1)) - 1];
    if (game.spotsOwned[id]) { game.spot = id; makeShadows(); refreshHud(); }
  }
});
window.addEventListener('keyup', (e) => {
  if (e.code === 'Space') pressUp();
});
function toggleSound() {
  setSound(!soundOn());
  $('sound-btn').textContent = soundOn() ? 'Sound on' : 'Sound off';
}
$('sound-btn').addEventListener('click', () => { unlockAudio(); toggleSound(); });
$('creel-btn').addEventListener('click', () => { unlockAudio(); openLedger('creel'); });
$('ledger-close').addEventListener('click', closeLedger);
document.querySelectorAll('#ledger-tabs .tab').forEach((btn) => {
  btn.addEventListener('click', () => { ledgerTab = btn.dataset.tab; sfx.ui(); drawLedger(); });
});
$('catch-keep').addEventListener('click', () => {
  $('catch-card').classList.add('hidden');
  sfx.ui();
  endCast('Into the creel it goes. The light is still good — cast again.');
});
$('summary-next').addEventListener('click', () => {
  sellCreel(game);
  $('day-summary').classList.add('hidden');
  startNextDay(game);
  phase = 'idle';
  setHint('First light again. The lake has forgotten yesterday; the ledger has not.');
  refreshHud();
});
$('title-start').addEventListener('click', () => {
  unlockAudio();
  $('title-card').classList.add('hidden');
  phase = 'idle';
  sfx.ui();
  setHint('Hold <b>Space</b> or press-and-hold to charge your cast, release to throw.');
  refreshHud();
});

// ---------- per-frame update ----------
function update(dt) {
  tGlobal += dt;
  if (bannerTimer > 0) {
    bannerTimer -= dt;
    if (bannerTimer <= 0) $('banner').className = '';
  }
  splashes.update(dt);
  ripples = ripples.filter((r) => (r.r += dt * 46, r.a -= dt * 0.55, r.a > 0));
  for (const s of shadows) s.update(dt, game.rng);

  const fishing = ['charge', 'casting', 'wait', 'fight'].includes(phase);
  if (fishing && !shot) {
    game.clock = Math.min(DAY_END, game.clock + dt * 1.05);
    if (Math.floor(game.clock) !== update.lastMinute) {
      update.lastMinute = Math.floor(game.clock);
      refreshHud();
    }
  }

  if (phase === 'charge') {
    charge += chargeDir * dt * 0.95;
    if (charge >= 1) { charge = 1; chargeDir = -1; }
    if (charge <= 0) { charge = 0; chargeDir = 1; }
    $('power-fill').style.width = `${charge * 100}%`;
    $('power-needle').style.left = `${charge * 100}%`;
  } else if (phase === 'casting' && castAnim) {
    castAnim.u += dt / 0.78;
    if (castAnim.u >= 1) bobberLands();
  } else if (phase === 'wait' && wait) {
    const event = wait.update(dt);
    if (event === 'nibble') {
      sfx.nibble();
      ripples.push({ x: bobber.x, y: bobber.y, r: 5, a: 0.75 });
      setHint('A nibble — gossip, not a bite. Wait for the plunge…');
    } else if (event === 'bite') {
      sfx.bite();
      splashes.burst(bobber.x, bobber.y, 26, 1.15);
      ripples.push({ x: bobber.x, y: bobber.y, r: 8, a: 0.95 });
      banner('BITE!', false, 0.9);
      setHint('<b>Strike now!</b> Space or click!');
    } else if (event === 'missed') {
      sfx.escape();
      banner('It spat the hook.', true, 1.4);
      endCast('Gone. The bobber bobs, innocent. Cast again.');
    }
  } else if (phase === 'fight' && fight && !shot) {
    const event = fight.update(dt, holding);
    reelSound(holding, fight.strain, performance.now());
    if (event === 'gather') setHint('It gathers itself — get ready to ease off…');
    else if (event === 'surge') {
      sfx.splash(1.2);
      const p = fightFishPos();
      splashes.burst(p.x, p.y, 22, 1.1);
      setHint('<b>Surge!</b> Ease off — let it run against a soft line.');
    } else if (event === 'tired') setHint('Tired now. <b>Hold to wind it in.</b>');
    else if (event === 'landed') { landFish(); return; }
    else if (event === 'snapped') {
      sfx.snap();
      game.lifetime.snapped += 1;
      banner('The line snapped!', false, 1.6);
      endCast('Snap. Somewhere out there, a fish is wearing your lure as jewellery.');
      return;
    } else if (event === 'escaped') {
      sfx.escape();
      game.lifetime.escaped += 1;
      banner('It shook free.', true, 1.5);
      endCast('It shook the hook at distance. The ledger records a rumour.');
      return;
    }
    updateFightMeters();
  }
}

function updateFightMeters() {
  if (!fight) return;
  $('tension-fill').style.width = `${clamp(fight.strain, 0, 1) * 100}%`;
  const frac = clamp(fight.distance / fight.maxDistance, 0, 1);
  $('distance-fill').style.width = `${frac * 100}%`;
  $('distance-text').textContent = `${fight.distance.toFixed(1)} m`;
  const state = $('fight-state');
  state.textContent = fight.stateWords;
  state.className = fight.state === 'surge' ? 'surge' : '';
  if (fight.species.rarity !== 'common' && fight.distance < fightStart * 0.55) {
    $('fight-name').textContent = `A ${fight.species.name}!`;
  }
}

function fightFishPos() {
  const frac = clamp(fight.distance / Math.max(1, fightStart), 0, 1);
  const x = lerp(DOCK.endX + 96, bobber.x, frac);
  return { x, y: waterY(x) };
}

// ---------- drawing ----------
function draw() {
  const spot = spotById(game.spot);
  drawScene(ctx, { clock: game.clock, spot, t: tGlobal });

  // Roaming shadows under the surface.
  for (const s of shadows) {
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.scale(s.dir, 1);
    drawShadow(ctx, s.species, s.size, Math.sin(s.phase) * 0.7, s.phase * 2, 0.34);
    ctx.restore();
  }

  for (const r of ripples) drawRipple(ctx, r.x, r.y, r.r, r.a);

  const pose = phase === 'charge' ? 'charge'
    : phase === 'casting' ? 'cast'
    : phase === 'fight' ? 'fight'
    : phase === 'catchcard' ? 'landed'
    : phase === 'wait' ? 'wait' : 'idle';
  const tip = rodTip(pose, {
    t: tGlobal, charge,
    swing: castAnim ? castAnim.u : 0,
    tension: fight ? fight.strain : 0,
  });

  drawDock(ctx, tGlobal);

  // Whatever is on the end of the line.
  if (phase === 'casting' && castAnim) {
    const u = castAnim.u;
    const x = lerp(castAnim.from.x, castAnim.to.x, u);
    const y = lerp(castAnim.from.y, castAnim.to.y, u) - Math.sin(u * Math.PI) * 150;
    drawLine(ctx, tip, { x, y }, { tension: 0.15, t: tGlobal });
    drawBobber(ctx, x, y, 0, tGlobal);
  } else if (phase === 'wait' && bobber && wait) {
    // The interested fish, closing in under the bobber.
    const approach = wait.approach;
    const sx = bobber.x + (1 - approach) * 190 * (hookedSpecies.id.length % 2 ? 1 : -1);
    const sy = bobber.y + 26 + Math.sin(tGlobal * 2.1) * 4;
    ctx.save();
    ctx.translate(sx, sy);
    ctx.scale(sx < bobber.x ? 1 : -1, 1);
    const size = 74 + hookedFish.kg * 13;
    drawShadow(ctx, hookedSpecies, Math.min(190, size),
      Math.sin(tGlobal * 5.2) * 0.8, tGlobal * 9, 0.22 + approach * 0.3);
    ctx.restore();
    drawLine(ctx, tip, { x: bobber.x, y: bobber.y - 14 }, { tension: 0.12, t: tGlobal });
    drawBobber(ctx, bobber.x, bobber.y, wait.dip, tGlobal);
    if (wait.state === 'bite') {
      ctx.save();
      ctx.font = '700 44px Georgia, serif';
      ctx.fillStyle = '#fff7dd';
      ctx.strokeStyle = 'rgba(67,53,28,0.8)';
      ctx.lineWidth = 5;
      const bounce = Math.abs(Math.sin(tGlobal * 10)) * 8;
      ctx.strokeText('!', bobber.x - 6, bobber.y - 44 - bounce);
      ctx.fillText('!', bobber.x - 6, bobber.y - 44 - bounce);
      ctx.restore();
    }
  } else if (phase === 'fight' && fight && bobber) {
    const p = fightFishPos();
    const surging = fight.state === 'surge';
    const leap = surging ? Math.abs(Math.sin(tGlobal * 5.4)) : 0;
    const fishY = p.y + 8 - leap * 74;
    // Wake and bow wave where it fights at the surface.
    if (Math.random() < 0.5) splashes.burst(p.x, p.y + 4, 2, 0.55);
    ripples.push({ x: p.x, y: p.y + 6, r: 4, a: 0.4 });
    if (ripples.length > 40) ripples.splice(0, ripples.length - 40);
    ctx.save();
    ctx.translate(p.x, fishY);
    ctx.rotate(lerp(0.12, -0.55, leap) * (fight.surgeDir || 1));
    ctx.scale(-1, 1); // nose toward the dock
    const size = Math.min(215, 96 + fight.fish.kg * 17);
    drawFish(ctx, fight.species, size, {
      bend: Math.sin(tGlobal * 9) * 0.85,
      flap: tGlobal * 16,
    });
    ctx.restore();
    drawLine(ctx, tip, { x: p.x + 30, y: fishY - 6 },
      { tension: fight.strain, t: tGlobal });
  } else if (phase === 'idle' || phase === 'title' || phase === 'ledger') {
    // Bobber resting by the dock, line slack.
    const rest = { x: DOCK.endX + 74, y: waterY(DOCK.endX + 74) };
    drawLine(ctx, tip, { x: rest.x, y: rest.y - 14 }, { tension: 0.05, t: tGlobal });
    drawBobber(ctx, rest.x, rest.y, 0, tGlobal);
  }

  splashes.draw(ctx);
  drawAngler(ctx, pose, {
    t: tGlobal, charge,
    swing: castAnim ? castAnim.u : 0,
    tension: fight ? fight.strain : 0,
  });
}

function frame(now) {
  const dt = Math.min(0.05, (now - lastFrame) / 1000);
  lastFrame = now;
  update(dt);
  draw();
  requestAnimationFrame(frame);
}

// ---------- screenshot staging (?shot=cover|ledger|dusk|catch) ----------
function stageShot(name) {
  $('title-card').classList.add('hidden');
  const give = (id, kg) => {
    const species = speciesById(id);
    const fish = { speciesId: id, kg, value: Math.round(kg * species.pricePerKg) };
    recordCatch(game, fish, species);
    return fish;
  };
  if (name === 'cover') {
    game.clock = 1035;
    game.spot = 'reeds';
    game.spotsOwned.reeds = true;
    game.gear = { rod: 1, line: 1, lure: 1 };
    game.coins = 186;
    give('perch', 0.32); give('trout', 0.94); give('bass', 1.7); give('roach', 0.51);
    hookedSpecies = speciesById('pike');
    hookedFish = { speciesId: 'pike', kg: 2.6, value: 187 };
    bobber = { x: 880, y: waterY(880), zone: 'far', metres: 31 };
    fight = new Fight(game.rng, hookedFish, hookedSpecies, {
      startMetres: 31, rod: rodOf(game), line: lineOf(game),
    });
    fightStart = 31;
    fight.distance = 13.5;
    fight.tension = 0.92;
    fight.state = 'surge';
    fight.surgeDir = 1;
    phase = 'fight';
    $('fight-wrap').classList.remove('hidden');
    $('fight-name').textContent = 'A Reed Pike!';
    updateFightMeters();
    banner('SURGE — ease off!', true, 999);
    setHint('<b>Surge!</b> Ease off — let it run against a soft line, then wind when it tires.');
  } else if (name === 'ledger') {
    game.clock = 1145;
    game.coins = 342;
    game.gear = { rod: 1, line: 1, lure: 2 };
    game.spotsOwned.reeds = true;
    give('perch', 0.4); give('bass', 2.1); give('carp', 3.2);
    give('trout', 1.2); give('pike', 1.9); give('roach', 0.62);
    phase = 'idle';
    openLedger('creel');
    setHint('The day’s worth, written down. Sell the creel, mend the tackle.');
  } else if (name === 'dusk') {
    game.clock = 1168;
    game.spot = 'deep';
    game.spotsOwned.deep = true;
    game.spotsOwned.reeds = true;
    game.gear = { rod: 2, line: 2, lure: 2 };
    game.coins = 517;
    give('catfish', 3.8); give('carp', 2.4); give('bass', 1.5);
    hookedSpecies = speciesById('eel');
    hookedFish = { speciesId: 'eel', kg: 1.3, value: 273 };
    bobber = { x: 1010, y: waterY(1010), zone: 'far', metres: 36 };
    wait = new WaitForBite(game.rng, hookedSpecies, { lureTier: 2, baited: true });
    wait.elapsed = wait.biteAt * 0.82;
    wait.dip = 0.45;
    phase = 'wait';
    banner('Something is tasting the bait…', true, 999);
    setHint('Lamplight on the deep channel. <b>Watch the bobber</b> — strike on the plunge.');
  } else if (name === 'catch') {
    game.clock = 1092;
    game.spot = 'reeds';
    game.spotsOwned.reeds = true;
    game.coins = 228;
    give('perch', 0.36); give('bass', 1.8);
    hookedSpecies = speciesById('carp');
    hookedFish = { speciesId: 'carp', kg: 3.24, value: 486 };
    bobber = { x: 760, y: waterY(760), zone: 'mid', metres: 24 };
    landFish();
    setHint('Golden hour pays in kind.');
  }
  makeShadows();
  refreshHud();
}

if (shot) stageShot(shot);
refreshHud();
requestAnimationFrame(frame);
