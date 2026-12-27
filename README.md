# Boo's Jumping Game

A 2D side-scrolling web game. Boo, a patchwork toy kitten in yellow rain boots, runs through a meadow full of trees, bushes and rainbows. Jump over the eggs, beach balls, tires, yarn balls and watermelons that roll at her. Clear as many as you can.

## Controls

| | Jump | Pause | Sound | Home menu |
|---|---|---|---|---|
| Keyboard | Space (twice for a double jump, three times to slide) | P or Esc | M | H |
| Mouse or touch | Click or tap (twice for a double jump, three times to slide) | ⏸ button | 🔊 button | 🏠 button |

## How it plays

- Every object cleared is one jump on the score. Your best is kept on the device.
- Three hearts. A bump costs one, then she flashes and is safe for a moment.
- It starts gently and speeds up. Tires arrive after 3 jumps, yarn after 8, watermelons after 14, and pairs of small objects after 15.
- Some objects bounce. Low bouncers (after 5 jumps) take one jump. High bouncers (after 7) are too high for one jump and too low to run under, so they take a double jump.
- Now and then (after 10 jumps) five small objects come in a tight row. Only a well-timed double jump carries Boo over all five.
- There are two classes. Everything above and below is small. Large ones (after 12 jumps, then every 7 to 11 objects) are an elephant, a cow, a hippo, a giant snail, a giant hay bale and a giant pumpkin. They take a double jump, with about an eighth of a second to get the first press right, and a slide does nothing to them. They are in `LARGE` and `CONFIG.large`.
- Mushrooms and sunflowers (after 4 jumps) shoot out of the ground right in front of Boo. The dirt wiggles for a moment first. One jump clears them. Settings are in `CONFIG.rush` and `CONFIG.sprout`.
- A third press in the air makes Boo dive and slide. For about half a second she knocks out anything small she touches, and each knock-out counts as one jump. Then she takes a moment to get up, when she can be bumped. Settings are in `CONFIG.slide`.
- Storms and snow come at random, one at a time (the first after 15 to 35 seconds). Storms last about 9 to 14 seconds. Everything moves 60% faster until they pass: objects, bounces, Boo and the ground. Jumps still cover the same distance, so nothing becomes impossible, just quicker. Settings are in `CONFIG.storm`.
- Snow lasts about 4 to 6 seconds, melts in one, and makes the ground slick: each jump off the ground has a 39% chance of a slip and fall instead. Boo is down for 0.6 seconds, and an object that reaches her costs a heart as usual. Settings are in `CONFIG.snow`.
- Power-ups race in at Boo's height, much faster than anything else. Standing still catches one, and jumping misses it. A felt heart adds a heart. A pinwheel makes Boo unstoppable for 7 seconds, and whatever she touches is knocked out. A bubble blocks one bump. A gold button makes jumps count twice for 10 seconds. The game holds still during the celebration. Settings are in `CONFIG.gift`.
- Every 25 jumps also earns a heart. Boo can have up to five.
- The home menu is always one press away. A game in progress waits there until you pick "Keep playing" or "New game".
- Every 10 jumps the rainbows light up.

All the numbers that change the feel are in `src/config.ts`.

## Run it

```bash
npm install
npm run dev        # http://localhost:5175
npm test           # game rules, including that every run is possible to clear
npm run build      # typecheck + production build into dist/
```

## Where things live

- `src/game/run.ts`: the rules (jumping, objects, bumps, score), with no drawing, so they are tested.
- `src/art/`: Boo, the small objects (`rollers.ts`), the large ones (`large.ts`) and the meadow, all drawn in code. The scenery (`meadow.ts`) is painted once when the game opens, then slid past.
- `src/main.ts`: the loop, controls and screens. `src/audio/sfx.ts`: sounds made in the browser.
- `public/`: icons (`npm run icons` re-renders the PNGs), web-app manifest and offline support.

## Publishing

`.github/workflows/deploy.yml` tests, builds and publishes to GitHub Pages on every push to `main`. In the repo's settings, Pages must be set to "GitHub Actions".
