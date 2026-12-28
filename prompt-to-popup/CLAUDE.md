# Prompt to popup

## Commands
- `node test.mjs` checks the rules without a browser.
- `node build.mjs` turns `src/` into `prompt-to-popup.html`. Never edit that file by hand.

## Files
- `src/tokens.json`: primitive and semantic tokens.
- `src/kit.json`: components, art, items, actions, limits. The AI prompt is written from this file.
- `src/kit.css`: component styles. `src/render.js`: drawing and the checks that measure the screen.
- `src/prompt.js`: the AI prompt. `src/rules.js`: cleaning, rules and approvals.
- `src/saved.js`: saved results and the planted test. `src/app.js`, `src/shell.css`: the tool around the phones.

## Rules
- Components use semantic tokens only, and logical CSS properties, never left or right.
- To add a component: add it to `kit.json`, `kit.css`, `DRAW` in `render.js` and `sanitize` in `rules.js`.
- The AI's answer is untrusted. It goes through `sanitize`, and its text is always escaped.
- Checks run in code. Never ask the AI whether its own answer is correct.
- Every string exists in English and Arabic. Digits are always 1, 2, 3.
- Never label a saved result as live. Never put an API key in the page.
