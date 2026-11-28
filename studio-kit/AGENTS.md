# Galactic Games — rules for anyone building a game with this kit (people and AI assistants)

Read this file first, then the guides in order. They are short and they are the same principles every Galactic Games
game follows. A game that ignores them will not be published, however good it looks.

1. [guides/1-game-design.md](guides/1-game-design.md) — what makes a Galactic Games game: one continuous run, easy
   start to mastery, skill decides.
2. [guides/2-look-and-feel.md](guides/2-look-and-feel.md) — the visual language: palette, canvas, motion, cover.
3. [guides/3-controls.md](guides/3-controls.md) — one thumb, portrait, touch first; keys for computers.
4. [guides/4-fair-play.md](guides/4-fair-play.md) — determinism, the seed, scoring and ties (why the server can
   replay every match).
5. [guides/5-checklist.md](guides/5-checklist.md) — tick every box before `npm run zip`.

## Non-negotiable

- The rules live in `src/core.ts` and are **pure**: no `Date`, `performance`, timers, `Math.random`, DOM, network or
  storage. Randomness only from `kit/seeded.ts`, seeded from the match seed. Same seed + same inputs = same result.
- The screen (`src/game.ts`) **only reads** the state. It never changes it.
- **Skill decides the result.** Randomness is allowed only as the same seeded layout for every player of a match;
  never a draw, a dice roll or a lucky bonus that decides who wins.
- **One continuous run.** No levels, stages or "level complete" screens: the challenge grows inside the same run.
- **No tutorial, coaching or instruction text inside the game.** The first seconds teach by design.
- **Portrait, phone first.** Everything must work with one thumb on a 360 × 640 logical canvas.
- **Original work only.** No characters, logos, music or art you do not own; list every third-party asset in
  `galactic.json › thirdParty` with its licence.
- **Do not edit `kit/`.** Your game is integrated against it.

## When in doubt

Choose the simpler rule, the clearer screen and the fairer outcome. Then run `npm run check`.
