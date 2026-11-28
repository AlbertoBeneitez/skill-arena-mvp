# 3 · Controls

## One thumb, portrait

- The whole game is playable with **one thumb** holding the phone upright.
- Few actions: one to four is ideal (`TAP`, `LEFT`, `RIGHT`, `AIM`…). Name them in CAPS in `galactic.json › actions`.
- Touch areas at least **44 × 44 logical units**, and never right at the screen edges (phones use them for gestures).

## From touch to action

- `pointAction(point, phase)` turns a touch on the canvas into an action. For timing games, act on `"down"` (the
  moment the finger lands), not on `"up"`.
- Drags and aiming use `"move"`; end them on `"up"`. A cancelled touch must not leave the game in a half-done state.
- Guard against double input in the rules with `canApply`: a second `TAP` in the same tick, or while an action is
  still resolving, must do nothing.
- If the game needs on-screen buttons, declare them in `controls` (action, label, symbol): the app draws them in its
  own style under the canvas. Do not draw buttons inside the canvas.

## Computers

- Map every action to a key in `keys`: `" "` (space) and `"Enter"` for the main action, the arrows for directions.
- The game must be fully playable with the keyboard alone and with the mouse alone.

## Timing is the rules' job

- An input becomes an action **at a tick**; only `src/core.ts` decides what it does. The screen never moves the game
  forward, and nothing may depend on the frame rate or the size of the screen.
