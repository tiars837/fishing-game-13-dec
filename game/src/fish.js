// fish.js — the lake's ten species: what they weigh, what they are worth,
// how hard they fight, where and when they bite, and how they look.

import { range, pickWeighted } from './rng.js';

// zones: where in the cast arc the species can be found (near/mid/far).
// spots: which fishing spots hold it. hours: [from, to] in clock minutes,
// the window it feeds in (outside it, weight is quartered, not zero).
// fight: 0..1 stubbornness. surge: how often it runs. body: shape for drawing.
export const SPECIES = [
  {
    id: 'perch', name: 'Sun Perch', rarity: 'common',
    kg: [0.08, 0.45], pricePerKg: 26, fight: 0.18, surge: 0.25,
    zones: ['near', 'mid'], spots: ['dock', 'reeds'], hours: [360, 1200],
    colors: { back: '#d9903f', belly: '#f7e3ae', fin: '#b85c2a', stripe: '#8a4b1d' },
    body: { len: 0.62, deep: 0.52, tail: 'fork', pattern: 'bars' },
    note: 'A pocketful of sunrise. Every angler starts here.',
  },
  {
    id: 'roach', name: 'Copper Roach', rarity: 'common',
    kg: [0.12, 0.7], pricePerKg: 30, fight: 0.24, surge: 0.3,
    zones: ['near', 'mid', 'far'], spots: ['dock', 'reeds', 'deep'], hours: [360, 1200],
    colors: { back: '#9c6b4a', belly: '#e8d5b5', fin: '#c0392b', stripe: '#7a4e2e' },
    body: { len: 0.78, deep: 0.4, tail: 'fork', pattern: 'plain' },
    note: 'Red fins, honest fight, pays for the bait.',
  },
  {
    id: 'trout', name: 'Speckled Trout', rarity: 'uncommon',
    kg: [0.3, 1.6], pricePerKg: 64, fight: 0.45, surge: 0.55,
    zones: ['mid', 'far'], spots: ['dock', 'reeds', 'deep'], hours: [360, 600],
    colors: { back: '#5e7d5a', belly: '#f2e7c9', fin: '#d98a4a', stripe: '#33482f' },
    body: { len: 1.0, deep: 0.36, tail: 'square', pattern: 'speckle' },
    note: 'Dawn fish. It reads the light better than you do.',
  },
  {
    id: 'bass', name: 'Largemouth Bass', rarity: 'uncommon',
    kg: [0.5, 2.8], pricePerKg: 58, fight: 0.52, surge: 0.5,
    zones: ['near', 'mid'], spots: ['reeds', 'dock'], hours: [480, 1200],
    colors: { back: '#4a6b3f', belly: '#e6ecc8', fin: '#3a5530', stripe: '#2c4223' },
    body: { len: 0.95, deep: 0.46, tail: 'round', pattern: 'band' },
    note: 'Lives in the reeds and argues about it.',
  },
  {
    id: 'pike', name: 'Reed Pike', rarity: 'uncommon',
    kg: [0.8, 4.2], pricePerKg: 72, fight: 0.66, surge: 0.7,
    zones: ['mid', 'far'], spots: ['reeds', 'deep'], hours: [540, 1140],
    colors: { back: '#55663c', belly: '#dfe3bb', fin: '#8a6d2f', stripe: '#39451f' },
    body: { len: 1.35, deep: 0.28, tail: 'fork', pattern: 'spots' },
    note: 'A green torpedo with opinions. Mind the surge.',
  },
  {
    id: 'catfish', name: 'Mud Catfish', rarity: 'uncommon',
    kg: [1.2, 6.5], pricePerKg: 44, fight: 0.58, surge: 0.35,
    zones: ['far'], spots: ['deep', 'dock'], hours: [900, 1200],
    colors: { back: '#4c4a55', belly: '#b9b3a4', fin: '#3a3842', stripe: '#2e2c35' },
    body: { len: 1.15, deep: 0.42, tail: 'round', pattern: 'whiskers' },
    note: 'Does not run. Simply declines to come up.',
  },
  {
    id: 'carp', name: 'Golden Carp', rarity: 'rare',
    kg: [1.0, 5.0], pricePerKg: 150, fight: 0.6, surge: 0.45,
    zones: ['mid', 'far'], spots: ['reeds', 'deep'], hours: [1020, 1200],
    colors: { back: '#e8a93c', belly: '#ffe9b0', fin: '#c47b12', stripe: '#a86a0e' },
    body: { len: 1.05, deep: 0.5, tail: 'fan', pattern: 'scales' },
    note: 'The lake keeps a few coins swimming. Dusk finds them.',
  },
  {
    id: 'koi', name: 'Mirror Koi', rarity: 'rare',
    kg: [0.7, 3.4], pricePerKg: 190, fight: 0.5, surge: 0.4,
    zones: ['near', 'mid'], spots: ['dock', 'reeds'], hours: [360, 540],
    colors: { back: '#f4ede0', belly: '#ffffff', fin: '#e4572e', stripe: '#d94f26' },
    body: { len: 1.0, deep: 0.44, tail: 'fan', pattern: 'patches' },
    note: 'Somebody’s escaped garden royalty. First light only.',
  },
  {
    id: 'eel', name: 'Moon Eel', rarity: 'rare',
    kg: [0.4, 1.8], pricePerKg: 210, fight: 0.72, surge: 0.8,
    zones: ['far'], spots: ['deep'], hours: [1080, 1200],
    colors: { back: '#3d4a6b', belly: '#aebfd8', fin: '#2c3852', stripe: '#93a8c9' },
    body: { len: 1.7, deep: 0.2, tail: 'point', pattern: 'glow' },
    note: 'It bites after the lamps come on, and it does not swim straight.',
  },
  {
    id: 'grandfather', name: 'Old Grandfather', rarity: 'legendary',
    kg: [9, 18], pricePerKg: 160, fight: 0.92, surge: 0.6,
    zones: ['far'], spots: ['deep'], hours: [1050, 1200],
    colors: { back: '#5a6068', belly: '#cfd4d1', fin: '#454a51', stripe: '#e8e2cc' },
    body: { len: 1.9, deep: 0.34, tail: 'shark', pattern: 'plates' },
    note: 'The sturgeon under the channel. Grandfathers point at the water and say his name.',
  },
];

export const speciesById = (id) => SPECIES.find((s) => s.id === id);

const RARITY_WEIGHT = { common: 100, uncommon: 46, rare: 13, legendary: 2.2 };

// Choose which species just took interest in the bobber, given where the cast
// landed, which spot, the clock, and the lure's pull toward the rare ones.
export function chooseSpecies(rng, { zone, spot, clock, lureTier, baited }) {
  const entries = [];
  for (const sp of SPECIES) {
    if (!sp.zones.includes(zone) || !sp.spots.includes(spot)) continue;
    let w = RARITY_WEIGHT[sp.rarity];
    const [from, to] = sp.hours;
    const feeding = clock >= from && clock <= to;
    if (!feeding) w *= sp.rarity === 'common' ? 0.8 : 0.16;
    // Dawn and dusk stir the rare ones.
    const golden = clock < 510 || clock > 1080;
    if (golden && (sp.rarity === 'rare' || sp.rarity === 'legendary')) w *= 2.1;
    // Better lures (and real bait) talk the shy ones round.
    if (sp.rarity !== 'common') w *= 1 + lureTier * 0.55 + (baited ? 0.5 : 0);
    entries.push({ value: sp, weight: w });
  }
  return pickWeighted(rng, entries) || SPECIES[0];
}

// Roll an individual: weight skews small, a few run to the top of the range.
export function rollFish(rng, species) {
  const t = Math.pow(rng(), 1.6);
  const kg = species.kg[0] + (species.kg[1] - species.kg[0]) * t;
  const value = Math.max(1, Math.round(kg * species.pricePerKg));
  return { speciesId: species.id, kg: Math.round(kg * 100) / 100, value };
}

export function formatKg(kg) {
  return kg < 1 ? `${Math.round(kg * 1000)} g` : `${kg.toFixed(2)} kg`;
}
