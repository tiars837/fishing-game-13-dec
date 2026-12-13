# Stillwater Ledger

[![make.fun bounty](https://make.fun/badge/best-fishing-game-20261213-1200.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![rank](https://make.fun/badge/best-fishing-game-20261213-1200/tiars837/fishing-game-13-dec/rank.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)
[![reward](https://make.fun/badge/best-fishing-game-20261213-1200/tiars837/fishing-game-13-dec/reward.svg)](https://make.fun/bounty/best-fishing-game-20261213-1200)

One lake, one rod, one long day. A fishing game built for the
[make.fun best fishing game bounty](https://make.fun/bounty/best-fishing-game-20261213-1200).

## How it plays

- **Cast with intent.** Hold Space (or press-and-hold) to charge, release to
  throw. Where the bobber lands — the shallows, the weed edge, or deep
  water — decides which of the lake's ten species can find it.
- **Read the bobber.** Fish circle, nibble, and feint before the plunge.
  Strike on the plunge; strike at a nibble and you spook it.
- **Play the fish.** Hold to reel, ease off when it gathers and surges.
  The line sings as tension nears its limit, and snaps if you insist.
- **Mind the clock.** Dawn and dusk stir the rare ones: Mirror Koi at first
  light, Golden Carp and Moon Eels toward lamplight, and Old Grandfather,
  the sturgeon under the deep channel, only in the last of the light.
- **Keep the ledger.** Sell the creel, upgrade rod, line and lure, lease
  new spots (Reedbed Hollow, the Deep Channel), stock bait, and fill the
  journal with every species and its best weight. At dusk the day is
  totalled; tomorrow the lake forgets, the ledger does not.

Keys: Space cast / strike / reel · 1–3 spots · L ledger · M sound · Esc close.
Add `?seed=123` to replay the same day.

## Layout

- `game/` — the static game (no build step, no network): `index.html`,
  `style.css`, and `src/` modules with one job each — `rng`, `fish`,
  `state`, `scene`, `creatures`, `angler`, `cast`, `reel`, `ledger`,
  `audio`, `main`. All art is painted in canvas code; all sound is
  synthesised with WebAudio.
- `main.ts` — hands the game in: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` via `vendor/makefun-game.ts`.
- `screenshots/` — real renders of the game in a browser.

## Run it

Serve `game/` with any static server and open `index.html`, e.g.
`python3 -m http.server -d game 8080`, then visit http://localhost:8080.
