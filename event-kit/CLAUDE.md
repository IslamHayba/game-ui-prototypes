# One event kit, two games

A coded prototype of a live-event screen for mobile games. Two made-up games share the same components.

## Commands
- `node build.mjs` turns `src/` into `prototype.html`, one offline file. No packages to install.
- Open `prototype.html` in a browser. Never edit it by hand.

## Files
- `src/tokens.json`: primitive and semantic tokens. Colors, radius, type and spacing values live here.
- `src/components.css`, `src/render.js`: the components.
- `src/content.js`: event text, rewards, and event states in English and Arabic.
- `src/checks.js`: checks that measure the rendered screen.
- `src/draft.css`: planted mistakes for the prepared AI draft. Never use these in the kit.
- `src/app.js`, `src/shell.css`: the demo around the phones.

## Rules
- Components use semantic tokens and the space scale for color, radius, type and padding. No hex values, no primitives.
- Use logical CSS properties (`inline-start`, `block-end`), never `left` or `right`.
- Every string exists in English and Arabic. Digits are always Western (1, 2, 3).
- No all-caps. Copy is short and energetic.
- Buttons are at least 44 by 44 px. Text contrast is at least 4.5:1.
- One event pays at most 2,000 currency per player. No paid-only missions.
- After a change, build, open Review AI draft, run the checks, and confirm that the Kit column passes for both games.
