// state.js — everything the ledger remembers: the day, the purse, the
// tackle, the creel, and the journal of every species ever landed.

import { makeRng } from './rng.js';

export const DAY_START = 360;   // 6:00
export const DAY_END = 1200;    // 20:00, lamps on, rods down

export const SPOTS = [
  {
    id: 'dock', name: "Miller's Dock", price: 0,
    blurb: 'Shallows off the old mill dock. Perch, roach, and whatever wandered in.',
    sky: 0, reed: 0.25, cliff: 0,
  },
  {
    id: 'reeds', name: 'Reedbed Hollow', price: 120,
    blurb: 'A green maze of stems. Bass and pike hunt the lanes; carp cruise at dusk.',
    sky: 0.04, reed: 1, cliff: 0,
  },
  {
    id: 'deep', name: 'The Deep Channel', price: 350,
    blurb: 'Cold black water under the cliff. Catfish, moon eels — and Old Grandfather.',
    sky: -0.05, reed: 0.1, cliff: 1,
  },
];

export const GEAR = {
  rod: {
    label: 'Rod',
    tiers: [
      { name: 'Willow Switch', price: 0,   cast: 1.0,  reel: 1.0,  blurb: 'Cut from the bank. It bends; so do you.' },
      { name: 'Split Cane',    price: 90,  cast: 1.12, reel: 1.15, blurb: 'Longer reach, kinder hands.' },
      { name: 'Graphite',      price: 240, cast: 1.24, reel: 1.32, blurb: 'Light as a rumour, quick on the wind.' },
      { name: 'Moonwood',      price: 520, cast: 1.38, reel: 1.5,  blurb: 'Felled by moonlight. The fish can tell.' },
    ],
  },
  line: {
    label: 'Line',
    tiers: [
      { name: 'Hemp Twine',    price: 0,   snap: 1.0,  ease: 1.0,  blurb: 'Honest string. Snaps honestly.' },
      { name: 'Braided Silk',  price: 70,  snap: 1.25, ease: 1.15, blurb: 'Forgives a heavy hand.' },
      { name: 'Spiderwire',    price: 190, snap: 1.5,  ease: 1.3,  blurb: 'Sings before it thinks of breaking.' },
      { name: 'Starline',      price: 430, snap: 1.85, ease: 1.5,  blurb: 'Spun from something the miller won’t name.' },
    ],
  },
  lure: {
    label: 'Lure',
    tiers: [
      { name: 'Bread Crust',   price: 0,   bite: 1.0,  blurb: 'Works. Eventually.' },
      { name: 'Copper Spinner',price: 60,  bite: 1.25, blurb: 'Flashes like a dropped coin.' },
      { name: 'Feather Fly',   price: 160, bite: 1.5,  blurb: 'Tied from a heron’s leavings.' },
      { name: 'Glass Minnow',  price: 380, bite: 1.85, blurb: 'The rare ones come to look at themselves.' },
    ],
  },
};

export const BAIT_PRICE = 15;   // for a pouch of 10
export const BAIT_PACK = 10;

export function newGame(seed) {
  return {
    rng: makeRng(seed),
    seed,
    day: 1,
    clock: DAY_START,
    coins: 40,
    spot: 'dock',
    spotsOwned: { dock: true },
    gear: { rod: 0, line: 0, lure: 0 },
    bait: 6,
    useBait: true,
    creel: [],            // today's unsold catch: {speciesId, kg, value}
    journal: {},          // speciesId -> {count, bestKg}
    lifetime: { caught: 0, earned: 0, snapped: 0, escaped: 0 },
    dayStats: freshDayStats(),
  };
}

export function freshDayStats() {
  return { caught: 0, sold: 0, bestKg: 0, bestName: '', newSpecies: [] };
}

export const spotById = (id) => SPOTS.find((s) => s.id === id);
export const rodOf = (g) => GEAR.rod.tiers[g.gear.rod];
export const lineOf = (g) => GEAR.line.tiers[g.gear.line];
export const lureOf = (g) => GEAR.lure.tiers[g.gear.lure];

export function clockText(clock) {
  const h = Math.floor(clock / 60);
  const m = Math.floor(clock % 60);
  return `${h}:${String(m).padStart(2, '0')}`;
}

export function phaseName(clock) {
  if (clock < 450) return 'first light';
  if (clock < 600) return 'morning rise';
  if (clock < 840) return 'bright water';
  if (clock < 1020) return 'long afternoon';
  if (clock < 1110) return 'golden hour';
  return 'lamplight';
}

export const creelValue = (g) => g.creel.reduce((sum, f) => sum + f.value, 0);

// Land a fish: creel, journal, and the day's tallies all hear about it.
// Returns what was special about it, for the catch card.
export function recordCatch(g, fish, species) {
  g.creel.push(fish);
  const entry = g.journal[fish.speciesId] || { count: 0, bestKg: 0 };
  const isNew = entry.count === 0;
  const isBest = fish.kg > entry.bestKg;
  entry.count += 1;
  entry.bestKg = Math.max(entry.bestKg, fish.kg);
  g.journal[fish.speciesId] = entry;
  g.lifetime.caught += 1;
  g.dayStats.caught += 1;
  if (fish.kg > g.dayStats.bestKg) {
    g.dayStats.bestKg = fish.kg;
    g.dayStats.bestName = species.name;
  }
  if (isNew) g.dayStats.newSpecies.push(species.name);
  return { isNew, isBest };
}

export function sellCreel(g) {
  const total = creelValue(g);
  g.coins += total;
  g.lifetime.earned += total;
  g.dayStats.sold += total;
  g.creel = [];
  return total;
}

export function startNextDay(g) {
  g.day += 1;
  g.clock = DAY_START;
  g.dayStats = freshDayStats();
}
