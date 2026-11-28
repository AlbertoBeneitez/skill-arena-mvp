# 4 · Fair play: determinism, seed and scoring

Every match can be played for a prize, so Galactic Games **replays it on its servers** from the seed and the recorded
inputs and only accepts the result the server computes. Your rules must make that possible.

## The contract (`kit/core.ts`)

- `create(seed)` → a fresh match. `step(state)` → exactly one tick (`state.tick + 1`). `canApply` / `apply` → inputs.
- The server runs `replay()` from `kit/core.ts`: `create(seed)`, then for every tick the inputs recorded at that tick,
  in order, then `step`, until the status is not `running` or `maxFinalTick` is reached.

## Determinism rules

- **Same seed + same inputs = same result**, on every phone and every computer.
- Randomness only with `createRng` from `kit/seeded.ts`, seeded from the match seed, and its state stored **inside
  the game state** (see `rng` in the example).
- Never `Date`, `performance`, `setTimeout`, `Math.random`, `window`, `document`, `fetch`, storage or `eval`.
- Prefer **integers**. If you need fractions, use fixed units (e.g. thousandths) so every device rounds the same way.
- No iteration over object keys whose order could vary; arrays in a fixed order.
- Only relative imports (`../kit/…`, `./…`).

## The same seed for everyone

- The server issues the seed. Every player of a duel, group or league plays the **same version, the same seed, the
  same rules**. Never derive anything from the player, the device or the date.

## Scoring and the end of a match

- `state.score` is the only result. Write it only in the rules.
- Set `status` to `"won"` or `"failed"` when the run ends; at `maxFinalTick` the server ends it as `"failed"`.
- Design the score so that skill separates players (see guide 1). If the two players of a duel still tie exactly,
  both get their entry back: never a draw or a coin toss.

## Versions

- Once a version is published, its rules never change: matches already played must replay the same forever.
- Any change to rules, scoring, physics, timing or generation is a **new version** (`version` in `galactic.json`).
  Drawing-only changes can keep the version.

`npm run check` runs the same determinism test the app runs before integrating a game.
