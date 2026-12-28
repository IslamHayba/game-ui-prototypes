Build a coded prototype that shows how one design system can serve two mobile games. Keep it small, polished and reliable.

**Output**
One offline HTML file that opens with a double-click. Keep the source in `src/` and join it with a small Node script that needs no packages.

**Games**
Two original, made-up games. Do not use any real game's name, art or brand.
- Dana Deep: a pearl diving adventure. Light, round and warm, with lagoon and coral colors. Title font Lalezar.
- Scrap Comet: a space salvage arcade game. Near-black, angular and gritty, with acid yellow-green and rust colors. Title font Handjet.
- Interface font for both: Readex Pro. All three fonts support Arabic.

**Screen**
A live-event screen with key art, currency balance, timer, five reward tiers on a progress track, and four missions with progress and a button.
- Event states: day 1, mid-event, all complete, offline, ended.
- Item states: go, claim, saved while offline, done, closed.
- Claiming a reward sends coins to the balance. Respect reduced motion.

**Tokens**
- `tokens.json` has two tiers. Primitives hold raw values for each game. Semantic tokens say what a value is for.
- Components use semantic tokens only. Both games run the same component code.

**Languages**
- English and Arabic, with full right-to-left layout through logical CSS properties.
- Western digits (1, 2, 3) in both languages.

**Three modes, with both phones side by side and a panel on the right**
1. Play: switch event state, and change a brand color to see it spread through the kit with a live contrast value.
2. Inspect: click any component to see its states, the tokens it uses in both games, its measured size and contrast, accessibility notes, markup, and a button that copies a handoff spec.
3. Review AI draft: a flawed draft next to the kit version. Label the draft as a prepared example.

**Checks in review mode**
They must measure the rendered screen, never return a fixed answer. Run them on every event state in both languages: contrast, token values only, 44 px touch size, Arabic layout, untranslated text, Western digits, no all-caps, screen reader names, a reward cap of 2,000 per event, and no paid-only missions.
- Show one issue at a time with one clear button to fix it. Run the checks again after each fix.
- Plant one more mistake that no check can catch: the draft says "Ends any minute" while the timer shows 2 days. After every check passes, point it out as the thing a person has to catch.

**Before you finish**
Test in a real browser at 1440 by 789 and 1280 by 640. The kit must pass every check in both games. Plant each mistake alone and confirm that the matching check catches it.
