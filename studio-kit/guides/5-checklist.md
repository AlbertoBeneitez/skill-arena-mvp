# 5 · Checklist before `npm run zip`

## Game
- [ ] Someone who has never seen it understands what to do in three seconds, without reading anything.
- [ ] The first seconds are easy; the challenge then grows by variety and precision, not only speed.
- [ ] One continuous run: no levels, stages or "level complete" screens.
- [ ] A match lasts about 30 s to 3 min; `maxTicks` is set.
- [ ] Skill decides: a good player beats a bad one almost every time; no luck decides the result.
- [ ] Exact ties are rare (the score rewards time left, precision or fewer moves).
- [ ] The scoring is described in one sentence in `galactic.json › description`.
- [ ] No tutorial, hint or instruction text inside the game.

## Screen and controls
- [ ] Portrait; playable with one thumb; touch areas of 44 units or more, away from the edges.
- [ ] Every action has a key for computers; mouse alone and keyboard alone both work.
- [ ] Dark background, one clear accent, readable numbers; gold only for money.
- [ ] No scoreboard, countdown, result screen or buttons drawn inside the canvas (the app draws them).
- [ ] No more than three flashes per second.
- [ ] The cover is 16 : 11 (1600 × 1100), subject in the centre square, no text or logo on it.

## Rules and fairness
- [ ] `src/core.ts` uses no clock, `Math.random`, DOM, network or storage; randomness only from `kit/seeded.ts`.
- [ ] The random generator's state lives in the game state.
- [ ] `src/game.ts` never changes the state.
- [ ] `kit/` is unchanged.
- [ ] `npm run check` passes.

## Rights
- [ ] Everything is original or listed in `galactic.json › thirdParty` with its licence.
- [ ] No third-party characters, brands, logos or music.
