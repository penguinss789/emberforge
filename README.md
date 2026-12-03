# Emberforge

[![make.fun · u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![rank](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/penguinss789/emberforge/rank.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)
[![reward](https://make.fun/badge/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01/penguinss789/emberforge/reward.svg)](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01?utm_source=github&utm_medium=readme&utm_campaign=u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01)

A word-forging game: reforge a word by changing exactly one letter — FIRE →
FARE → MARE — every step a real word, against a 15-second cooling timer.
Built for the make.fun competition
[u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01](https://make.fun/bounty/u-janzen-madsen-2-build-a-word-game-people-want-to-1f4a2f01).

## The game

You are the smith at a word forge. Each forge, change exactly **one letter**
of the current word to make a new real word: FIRE → FARE → MARE → MALE →
MATE → MAKE → CAKE … The chain only ends when the metal cools. The twist is
the **ember letter**: every forge shows one glowing letter — forge it into
your new word for +15. Rare letters (J, Q, X, Z) pay +8 when you forge them
in, and every 5th forge in a row earns a +25 masterwork bonus.

- 15 seconds per forge. Let the metal cool and you lose a spark; three sparks
  and the run is over.
- A wrong word costs no spark, but the timer keeps running — the feedback
  tells you exactly why it was refused (wrong length, more than one letter
  changed, not in the wordbook).
- 1,323 four-letter words, all in one connected ladder, so a chain can run
  for dozens of forges and every word is reachable.
- The live hint under your typed word shows how many letters you are
  changing, before you forge.

## Play

Open `game/index.html` in desktop Chrome (or `node serve.ts`, then
http://localhost:8080). No network, no build step.

| Key | Action |
| --- | --- |
| A–Z | Type letters into the forge (P, M and R are letters too) |
| ENTER / SPACE | Forge the typed word (also starts the game) |
| BACKSPACE | Erase a letter |
| ESC | Pause / resume |
| Mouse | On-screen keyboard, ♪ sound toggle, START FORGING / FORGE AGAIN buttons |

## Files

- `game/` — the playable game (plain canvas, no library): `index.html` plus
  `src/` split by job (`config`, `words`, `forge`, `input`, `audio`, `render`,
  `shots`, `main`).
- `screenshots/` — renders of the game itself: mid-forge, how-to-play, game
  over with the forged chain.
- `main.ts` — the entry program: copies `game/` and `screenshots/` to
  `/output` and writes `dossier.json`.
- `shots.json` — the three screenshot scenes (`?shot=play|start|end&seed=1`).

## License

MIT — see `LICENSE`.
