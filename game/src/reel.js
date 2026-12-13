// reel.js — playing a hooked fish: hold to wind it in, ease off when it
// surges, and never let the line sing at its limit for long. The fish
// gathers itself before each run, so the fight is read, not mashed.

import { clamp, range } from './rng.js';

export class Fight {
  constructor(rng, fish, species, { startMetres, rod, line }) {
    this.rng = rng;
    this.fish = fish;
    this.species = species;
    this.rod = rod;
    this.line = line;
    this.distance = startMetres;          // metres of line out
    this.maxDistance = startMetres + 16;  // beyond this it shakes free
    this.tension = 0.24;
    this.strainTime = 0;                  // seconds spent at the limit
    this.stamina = 1;
    this.state = 'calm';                  // calm | gather | surge | tired
    this.stateTime = range(rng, 1.4, 2.6);
    this.surgeDir = 1;
    this.elapsed = 0;
    this.done = null;                     // 'landed' | 'snapped' | 'escaped'
    // Heavier, feistier fish pull harder and run oftener.
    this.power = 0.45 + species.fight * 0.75 + Math.min(0.5, fish.kg * 0.055);
  }

  get tensionLimit() { return this.line.snap; }
  get strain() { return clamp(this.tension / this.tensionLimit, 0, 1.15); }

  // Advance the fight. `reeling` is whether the player is holding.
  // Returns an event string when something worth announcing happens.
  update(dt, reeling) {
    if (this.done) return null;
    this.elapsed += dt;
    let event = null;

    // --- the fish's temper ---
    this.stateTime -= dt;
    if (this.stateTime <= 0) {
      event = this.nextState();
    }
    const surging = this.state === 'surge';
    const tired = this.state === 'tired';

    // --- line tension ---
    if (reeling) {
      const rise = (0.34 + this.power * 0.3) * (surging ? 2.5 : tired ? 0.55 : 1);
      this.tension += rise * dt;
    } else {
      this.tension -= 0.85 * this.line.ease * dt;
    }
    if (surging && !reeling) this.tension += 0.16 * this.power * dt;
    this.tension = clamp(this.tension, 0.05, this.tensionLimit * 1.12);

    if (this.tension >= this.tensionLimit) {
      this.strainTime += dt;
      if (this.strainTime > 0.55) { this.done = 'snapped'; return 'snapped'; }
    } else {
      this.strainTime = Math.max(0, this.strainTime - dt * 1.6);
    }

    // --- distance ---
    if (reeling) {
      const wind = 4.6 * this.rod.reel * (tired ? 1.55 : surging ? 0.32 : 1)
        / (0.75 + this.power * 0.45);
      this.distance -= wind * dt;
      if (!surging) this.stamina -= dt * (tired ? 0.05 : 0.028);
    }
    if (surging) {
      this.distance += (2.1 + this.power * 2.3) * (reeling ? 0.35 : 1) * dt;
    } else if (!reeling && this.state === 'calm') {
      this.distance += 0.35 * this.power * dt;
    }
    this.stamina = clamp(this.stamina, 0.12, 1);

    if (this.distance <= 1.1) { this.done = 'landed'; return 'landed'; }
    if (this.distance >= this.maxDistance) { this.done = 'escaped'; return 'escaped'; }
    return event;
  }

  nextState() {
    const rng = this.rng;
    const surgeChance = this.species.surge * (0.45 + this.stamina * 0.75);
    switch (this.state) {
      case 'calm':
        if (rng() < surgeChance) {
          this.state = 'gather';
          this.stateTime = range(rng, 0.45, 0.7);
          this.surgeDir = rng() < 0.5 ? -1 : 1;
          return 'gather';
        }
        this.stateTime = range(rng, 1.2, 2.4);
        return null;
      case 'gather':
        this.state = 'surge';
        this.stateTime = range(rng, 1.1, 2.1) * (0.7 + this.power * 0.5);
        return 'surge';
      case 'surge':
        this.state = 'tired';
        this.stateTime = range(rng, 1.5, 2.4);
        this.stamina -= 0.09;
        return 'tired';
      case 'tired':
        this.state = 'calm';
        this.stateTime = range(rng, 1.6, 3.0);
        return 'calm';
      default:
        this.state = 'calm';
        this.stateTime = 2;
        return null;
    }
  }

  // Words for the fight banner, so the player can read the fish.
  get stateWords() {
    switch (this.state) {
      case 'gather': return 'It gathers itself…';
      case 'surge': return 'SURGE — ease off!';
      case 'tired': return 'Tired — wind now!';
      default: return 'Steady… hold to reel';
    }
  }
}
