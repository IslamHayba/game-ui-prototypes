Build a Design Drift Checker: a tool that compares a coded mobile game screen with its design and flags every mismatch. Keep it small, polished and reliable.

**Output**
One offline HTML file that opens with a double-click. Keep the source in `src/` and join it with a small Node script that needs no packages.

**The screen**
A "Dive complete" screen for an original, made-up pearl diving game. Do not use any real game's name, art or brand. It has key art, a close button, a wallet, a title, three reward cards, a progress bar, a main button, a second button and a hint. English and Arabic, with full right-to-left layout and Western digits (1, 2, 3) in both.

**Two sides**
- Design: draw it only from `design-spec.json`, which lists each layer with token names, sizes, text and a frame box per language. Say on screen that this is a prepared file, not live Figma.
- Code: a normal HTML and CSS screen that uses the same `tokens.json`. Say on screen that it is a prepared example with planted mistakes.

**The checker**
- Render the coded screen in both languages and measure it: color, outline, corner radius, padding, real distance between items, size, font, text size, line height, weight, wording, fill direction, arrow direction, missing layers and position.
- Also flag values that look right today but are typed by hand instead of using a token.
- Never tell the checker about the planted mistakes.
- Group copies of the same component into one difference, and point at the CSS line that causes it.

**Planted differences**
Close button 36 px instead of 44, hard-coded wallet color, subtitle one size too small, wrong gap between rewards, sharper card corners, progress bar that fills from the left in Arabic, wrong button color, a button left in English in Arabic, and one where the code is right and the design is wrong: the hint color in the design is too faint to read.

**Layout**
- Both phones side by side, with numbered pins on the code and the measured value marked on both. Show gaps as striped blocks.
- An overlay view with a slider between design and code.
- A panel that shows one difference at a time: design value, code value, why it matters, the line to change, and two choices, "Fix the code" and "Keep code, update design". Recommend one. When the design fails contrast and the code passes, recommend updating the design.
- An "Edit the code" tab where any CSS change is measured again as I type.
- When nothing is left, show what was fixed, what the design must update, and a button that copies a handoff report.

**Before you finish**
Test in a real browser at 1440 by 789 and 1280 by 640. Plant each mistake alone and confirm that the checker finds it and nothing else. Try mistakes that are not on the list. Confirm that each fix clears its difference and that the file makes no network requests.
