# 1 · Game design

## The player's journey

`easy start → understanding → confidence → increasing challenge → mastery`

- **Understood in three seconds, without text.** The first thing on screen shows what to do: one obvious target, one
  obvious action. If you need a sentence to explain it, the design is not finished.
- **The first seconds are safe.** The first obstacle, enemy or window is generous, so the player learns by doing and
  succeeds once before anything gets hard.
- **Then it grows.** Raise the challenge with variety and precision: new patterns, tighter windows, combinations,
  less time to read, more things at once. **Never only by making everything faster.**
- **Mastery is visible.** A great player must score clearly more than a good one. Leave room at the top: reward
  precision, combos, risk taken, time left.

## One continuous run

- No levels, stages, worlds or "level complete" screens, and no separate levels disguised as sectors.
- Difficulty evolves inside the same run. Pauses of a second between waves are fine; menus are not.
- A match lasts between about 30 seconds and 3 minutes. `maxTicks` in `galactic.json` is the hard limit.

## Score and result

- **One number** decides: `state.score`. Higher is better. Show it with `scoreCells` (the app draws it).
- The match ends with `status: "won"` (the player completed the run) or `"failed"` (a mistake ended it), or at
  `maxTicks`.
- **Make equal scores rare and fair.** If two players can reach the same score, let the score itself reflect skill:
  points for time left, for precision, for fewer moves. Ties are never broken by luck.
- Write the scoring in one sentence in `galactic.json › description`: players see the rules before they play.

## Skill, not luck

- The seed gives every match its own layout, but **every player of the same match gets the same seed**: the same
  layout, the same sequence, the same chances.
- A good player must win against a bad one almost every time. No random bonuses, critical hits, dice or draws that
  can decide the result. Games of pure chance (like a roulette) cannot be played for money and are not accepted.
- Variety between seeds must not change the difficulty: every seed has to be equally fair.

## Feedback

- Every action answers immediately on screen (a flash on the target, a sound-like pulse, the number that you won).
- Failing is clear and never cheap: the player understands why the run ended and wants another try.
- No text instructions, hints or coaching during play.
