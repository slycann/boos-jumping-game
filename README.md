# Boo's Jumping Game

A 2D side-scrolling web game. Boo, a patchwork toy kitten in yellow rain boots, runs through a meadow full of trees, bushes and rainbows. Jump over the eggs, beach balls, tires, yarn balls and watermelons that roll at her. Clear as many as you can.

## Controls

| | Jump / start | Pause | Sound |
|---|---|---|---|
| Keyboard | Space | P or Esc | M |
| Mouse or touch | Click or tap anywhere | ⏸ button | 🔊 button |

## How it plays

- Every object cleared is one jump on the score. Your best is kept on the device.
- Three hearts. A bump costs one, then she flashes and is safe for a moment.
- It starts gently and speeds up. Tires arrive after 3 jumps, yarn after 8, watermelons after 14, and pairs of small objects after 15.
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
- `src/art/`: Boo, the rolling objects and the meadow, all drawn in code. The scenery (`meadow.ts`) is painted once when the game opens, then slid past.
- `src/main.ts`: the loop, controls and screens. `src/audio/sfx.ts`: sounds made in the browser.
- `public/`: icons (`npm run icons` re-renders the PNGs), web-app manifest and offline support.

## Publishing

`.github/workflows/deploy.yml` tests, builds and publishes to GitHub Pages on every push to `main`. In the repo's settings, Pages must be set to "GitHub Actions".
