// ledger.js — the book itself: today's creel to sell, the journal of every
// species landed, and the tackle shop where the day's worth is spent.

import { SPECIES, speciesById, formatKg } from './fish.js';
import { SPOTS, GEAR, BAIT_PRICE, BAIT_PACK, creelValue } from './state.js';

const el = (tag, cls, text) => {
  const node = document.createElement(tag);
  if (cls) node.className = cls;
  if (text !== undefined) node.textContent = text;
  return node;
};

function fishDot(species) {
  const dot = el('div', 'fish-dot');
  dot.style.background = `linear-gradient(180deg, ${species.colors.back}, ${species.colors.belly})`;
  return dot;
}

function rarityTag(species) {
  return el('span', `rarity ${species.rarity}`, species.rarity);
}

export function renderLedger(game, tab, actions) {
  const body = document.getElementById('ledger-body');
  const foot = document.getElementById('ledger-foot');
  body.innerHTML = '';
  foot.innerHTML = '';
  document.querySelectorAll('#ledger-tabs .tab').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.tab === tab);
  });
  if (tab === 'creel') renderCreel(game, body, foot, actions);
  else if (tab === 'journal') renderJournal(game, body, foot);
  else renderTackle(game, body, foot, actions);
}

function renderCreel(game, body, foot, actions) {
  if (!game.creel.length) {
    body.append(el('p', 'ledger-empty',
      'The creel is empty. The lake is patient; the ledger waits. Cast, and give it something to write about.'));
  }
  const sorted = [...game.creel].sort((a, b) => b.value - a.value);
  for (const fish of sorted) {
    const species = speciesById(fish.speciesId);
    const row = el('div', 'creel-row');
    row.append(fishDot(species));
    const grow = el('div', 'grow');
    const name = el('div', 'name', `${species.name} `);
    name.append(rarityTag(species));
    grow.append(name, el('div', 'sub', species.note));
    row.append(grow);
    row.append(el('div', 'worth', `${formatKg(fish.kg)} · ${fish.value}c`));
    body.append(row);
  }
  const total = creelValue(game);
  foot.append(el('span', '', game.creel.length
    ? `${game.creel.length} fish in the creel, worth ${total} coins.`
    : 'Nothing to sell yet.'));
  const sell = el('button', '', total ? `Sell the creel · ${total}c` : 'Sell the creel');
  sell.disabled = !total;
  sell.addEventListener('click', () => actions.onSell());
  foot.append(sell);
}

function renderJournal(game, body, foot) {
  const grid = el('div', 'journal-grid');
  let seen = 0;
  for (const species of SPECIES) {
    const entry = game.journal[species.id];
    const cell = el('div', `journal-cell${entry ? '' : ' unseen'}`);
    cell.append(fishDot(species));
    const grow = el('div', 'grow');
    const name = el('div', 'name', entry ? `${species.name} ` : '— not yet met — ');
    name.append(rarityTag(species));
    grow.append(name);
    grow.append(el('div', 'sub', entry
      ? `${entry.count} landed · best ${formatKg(entry.bestKg)}`
      : hintFor(species)));
    cell.append(grow);
    grid.append(cell);
    if (entry) seen++;
  }
  body.append(grid);
  foot.append(el('span', '', `${seen} of ${SPECIES.length} species written in the journal.`));
  foot.append(el('span', '', `Lifetime: ${game.lifetime.caught} caught · ${game.lifetime.earned}c earned`));
}

function hintFor(species) {
  const where = species.spots.map((s) => SPOTS.find((x) => x.id === s).name).join(' or ');
  const zone = species.zones.includes('far') && species.zones.length === 1
    ? 'deep casts only' : species.zones.includes('near') ? 'close in' : 'a fair cast out';
  const when = species.hours[1] <= 600 ? 'at first light'
    : species.hours[0] >= 1020 ? 'toward dusk' : 'through the day';
  return `Try ${where}, ${zone}, ${when}.`;
}

function renderTackle(game, body, foot, actions) {
  for (const kind of ['rod', 'line', 'lure']) {
    const gear = GEAR[kind];
    const owned = game.gear[kind];
    gear.tiers.forEach((tier, i) => {
      if (i === 0 && owned > 0) return;
      const row = el('div', `shop-row${i === owned ? ' owned' : ''}`);
      const grow = el('div', 'grow');
      grow.append(el('div', 'name', `${gear.label}: ${tier.name}`));
      grow.append(el('div', 'sub', tier.blurb));
      row.append(grow);
      if (i === owned) {
        row.append(el('div', 'tier', 'in hand'));
      } else if (i === owned + 1) {
        const buy = el('button', '', `Buy · ${tier.price}c`);
        buy.disabled = game.coins < tier.price;
        buy.addEventListener('click', () => actions.onBuyGear(kind));
        row.append(buy);
      } else if (i > owned + 1) {
        row.append(el('div', 'price', `${tier.price}c`));
      }
      body.append(row);
    });
  }

  // Bait pouch.
  const baitRow = el('div', 'shop-row');
  const baitGrow = el('div', 'grow');
  baitGrow.append(el('div', 'name', `Bait pouch · ${game.bait} left`));
  baitGrow.append(el('div', 'sub',
    'Real bait: quicker bites, shyer fish. One per cast while it lasts.'));
  baitRow.append(baitGrow);
  const toggle = el('button', '', game.useBait ? 'Baiting: on' : 'Baiting: off');
  toggle.addEventListener('click', () => actions.onToggleBait());
  baitRow.append(toggle);
  const buyBait = el('button', '', `Buy ${BAIT_PACK} · ${BAIT_PRICE}c`);
  buyBait.disabled = game.coins < BAIT_PRICE;
  buyBait.addEventListener('click', () => actions.onBuyBait());
  baitRow.append(buyBait);
  body.append(baitRow);

  // Fishing spots.
  for (const spot of SPOTS) {
    const owned = !!game.spotsOwned[spot.id];
    const row = el('div', `shop-row${owned ? ' owned' : ''}`);
    const grow = el('div', 'grow');
    grow.append(el('div', 'name', `Spot: ${spot.name}`));
    grow.append(el('div', 'sub', spot.blurb));
    row.append(grow);
    if (owned) {
      row.append(el('div', 'tier', game.spot === spot.id ? 'fishing here' : 'yours'));
    } else {
      const buy = el('button', '', `Lease · ${spot.price}c`);
      buy.disabled = game.coins < spot.price;
      buy.addEventListener('click', () => actions.onBuySpot(spot.id));
      row.append(buy);
    }
    body.append(row);
  }

  foot.append(el('span', '', `Purse: ${game.coins} coins`));
  foot.append(el('span', '', 'The miller takes fish; the ledger takes notes.'));
}
