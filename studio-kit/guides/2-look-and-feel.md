# 2 · Look and feel

Direction: **spatial · futuristic · premium · arcade · clean · competitive · mobile first.**

## Palette (the app around your game)

| Role | Colour | Use |
| --- | --- | --- |
| Deep background | `#09090b` | Behind everything; your canvas sits on it |
| Raised surface | `#131315` | Panels, bars, inactive shapes |
| Ink | `#eceef2` | Main text and numbers |
| Muted ink | `#9c9ea6` | Secondary text |
| Hairline | `rgba(232, 240, 251, .12)` | Thin borders and dividers |
| Action | `#8fe2d8` (mint) | What the player should touch or aim for |
| Tools | `#7fe3ee` (ion) | Secondary interactive elements |
| Money | `#e9c27a` (gold) | Only for prizes and balance. Never as a decorative colour |

Your game can have its own art and colours, but:

- keep a **dark background** so it sits naturally in the app;
- use **one clear accent** for the thing that matters now (the target, the window, the ball);
- keep strong contrast for anything the player must read in a hurry (at least 4.5 : 1 for numbers and text);
- no full-screen colour changes between moments: the app avoids sudden colour jumps between screens, and so should
  your game.

## The canvas

- **Portrait.** Pick a logical size such as `360 × 640` (the example) and draw only in those units: the app scales it
  to every phone, and computers show the same phone-sized frame.
- Keep important things **at least 16 units from the edges**. The app draws the scoreboard above the canvas and the
  buttons (if any) below it: never draw your own scoreboard, countdown, result screen or menus.
- Few words inside the canvas: numbers and shapes. If you draw text, make it large and bold (`700`, 20 units or more).

## Motion

- Smooth at 60 frames per second on a normal phone; the rules run at `tickRate`, drawing can interpolate.
- Movement explains the game (where something comes from, where it goes). Decoration moves slowly or not at all.
- **No flashing:** at most three flashes per second, small (under a quarter of the screen) and brief.

## The cover (`cover.webp`)

- 16 : 11, ideally `1600 × 1100`, at most 1.5 MB.
- The subject in the **centre square**: catalogue cards crop to the middle and write the game's name at the bottom,
  so do not put the name, a logo or other text on it.
- Dark, rich, lit like an object in space: a single strong subject, not a screenshot.
- Original art only, no third-party characters or brands.
