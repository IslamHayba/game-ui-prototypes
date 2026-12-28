# Design Drift Checker

Compares a coded mobile game screen with its design spec and marks every mismatch.

## Commands
- `node build.mjs` turns `src/` into `drift-checker.html`, one offline file. No packages to install. Never edit the built file by hand.
- `node test/check.cjs` runs the browser tests (needs Playwright; set `CHROME` to a Chrome path if needed).

## Files
- `src/design-spec.json`: the design. Token names, sizes, text in both languages, and a frame box per layer.
- `src/screen.css`, `src/screen.js`: the coded screen. It holds 9 planted differences on purpose.
- `src/checker.js`: measures, compares, points at the CSS line, and fixes. Also draws the design from the spec.
- `src/app.js`, `src/shell.css`: the demo around it.
- `src/tokens.json`: shared by both sides.

## Rules
- The checker must measure the rendered screen. It must never know about the planted differences.
- The design is drawn from the spec alone, never from `screen.css`.
- Each fix must be checked again after it is applied. If the difference stays, say so.
- Digits are Western (1, 2, 3) in Arabic too. No all-caps.
- Say on screen that the spec is a prepared file and that the mistakes are planted.
- After a change, build and run the tests.
