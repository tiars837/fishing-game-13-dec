// cast.js — the throw, the wait, and the moment the bobber goes under.
// Where the cast lands decides what can find it; reading the nibbles
// decides whether you strike at the bite or at gossip.

import { clamp, range } from './rng.js';

// Landing spot for a cast of the given power (0..1) with the rod's reach.
// The three zones are the shallows, the weed edge, and the deep water.
export function landingFor(power, rodCast) {
  const reach = clamp(power * rodCast, 0.04, 1.12);
  const x = Math.min(1140, 448 + reach * 700);
  const zone = reach < 0.38 ? 'near' : reach < 0.72 ? 'mid' : 'far';
  return { x, zone, metres: Math.round(9 + reach * 30) };
}

export const ZONE_LABEL = {
  near: 'the shallows',
  mid: 'the weed edge',
  far: 'deep water',
};

// A cruising shadow that may or may not be the one that bites. Several of
// these wander the lake so the water always feels inhabited.
export class ShadowSwimmer {
  constructor(rng, species, lane) {
    this.species = species;
    this.x = range(rng, 420, 1180);
    this.y = lane;
    this.dir = rng() < 0.5 ? -1 : 1;
    this.speed = range(rng, 14, 34);
    this.phase = range(rng, 0, 6.28);
    this.size = range(rng, 52, 92) * (0.7 + species.body.len * 0.35);
    this.turnAt = range(rng, 3, 9);
    this.age = 0;
  }
  update(dt, rng) {
    this.age += dt;
    this.phase += dt * (2.2 + this.speed * 0.05);
    this.x += this.dir * this.speed * dt;
    this.y += Math.sin(this.age * 0.7 + this.phase) * 3.4 * dt;
    if (this.age > this.turnAt) {
      this.age = 0;
      this.turnAt = range(rng, 3, 9);
      if (rng() < 0.65) this.dir *= -1;
      this.speed = range(rng, 14, 38);
    }
    if (this.x < 400) this.dir = 1;
    if (this.x > 1210) this.dir = -1;
  }
}

// The wait itself: a fish circles the bobber, tests it with nibbles, then
// commits. Better lures and real bait shorten the courtship; rare fish
// take their time and feint more.
export class WaitForBite {
  constructor(rng, species, { lureTier = 0, baited = false, spooked = 0 } = {}) {
    this.species = species;
    const wariness = { common: 0.7, uncommon: 1, rare: 1.45, legendary: 1.9 }[species.rarity];
    const pull = (1 + lureTier * 0.34) * (baited ? 1.45 : 1);
    this.biteAt = (range(rng, 3.2, 8.5) * wariness) / pull + spooked;
    this.nibbles = [];
    const count = Math.max(1, Math.round(range(rng, 1, 3) * wariness));
    for (let i = 0; i < count; i++) {
      this.nibbles.push(this.biteAt * range(rng, 0.3, 0.88));
    }
    this.nibbles.sort((a, b) => a - b);
    this.elapsed = 0;
    this.state = 'waiting';       // waiting -> bite -> gone
    this.biteWindow = species.rarity === 'legendary' ? 0.85 : 1.05;
    this.dip = 0;                  // bobber dip amount for drawing
    this.approach = 0;             // 0 far away, 1 at the bobber
  }

  // Returns 'nibble' | 'bite' | 'missed' | null for this frame.
  update(dt) {
    this.elapsed += dt;
    this.approach = clamp(this.elapsed / Math.max(0.1, this.biteAt), 0, 1);
    this.dip = Math.max(0, this.dip - dt * 2.6);
    if (this.state === 'waiting') {
      while (this.nibbles.length && this.elapsed >= this.nibbles[0]) {
        this.nibbles.shift();
        this.dip = 0.45;
        return 'nibble';
      }
      if (this.elapsed >= this.biteAt) {
        this.state = 'bite';
        this.dip = 1;
        return 'bite';
      }
    } else if (this.state === 'bite') {
      this.dip = 1;
      if (this.elapsed >= this.biteAt + this.biteWindow) {
        this.state = 'gone';
        return 'missed';
      }
    }
    return null;
  }

  // Strike! True if the hook sets; striking at a nibble spooks the fish.
  strike() {
    if (this.state === 'bite') { this.state = 'hooked'; return 'hooked'; }
    if (this.state === 'waiting') { this.state = 'gone'; return 'spooked'; }
    return 'nothing';
  }
}
