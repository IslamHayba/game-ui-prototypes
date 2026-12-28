Build a coded prototype called Prompt to Popup. Someone types one line, such as "weekend gift for returning players, 3 rewards", and AI composes a mobile game popup using only my design system. Keep it small, polished and reliable.

**Game**
An original, made-up game: Moon Souk, a cheerful night market on the moon run by Zuzu, a small fennec fox. Cobalt blue, butter yellow, tomato red, moon cream. Title font Lalezar, interface font Readex Pro. Do not use any real game's name, art or brand.

**Design system**
- `tokens.json`: primitives hold raw values, semantic tokens say what a value is for. Components use semantic tokens only.
- `kit.json`: the catalogue. Hero art, title, body text, timer, reward row, day track, price, main button, quiet button. Each has its allowed fields. It also lists the art, reward items, actions and tones.
- The build fails if component CSS holds a raw color or a left/right property, and it reads each component's token list from the CSS itself.

**How AI is used**
- Write the AI's prompt from `kit.json`, so a new component is available to the AI on the next run.
- The AI returns JSON only: which pieces, with what content, in English and Arabic, and one plain reason for each. It never returns HTML, colors or sizes.
- It follows the brief's numbers exactly, even when they look too high. Code judges them later.
- If the brief is not a game popup, it says so and suggests two briefs that would work.
- Publish the page as a Claude artifact and call Claude with the `sample` capability. Never put an API key in the page.

**Checks, all in code, never by the AI**
- Leave out anything the kit does not have, and list what was left out.
- Economy: at most 1,000 gems per player per event, counting daily rewards over all days. Returning players always have a free way. Price and button agree.
- Players: shows at most once a day.
- Copy: both languages, Western digits (1, 2, 3) in both, matching numbers, no all-caps, no urgent words without a timer, no gambling or cash promises.
- Screen, measured on the drawn popup: text fits, contrast at least 4.5:1, buttons at least 44 px.
- Show one problem at a time with one clear button to fix it.

**A person approves what code cannot judge**
The price, any amount the AI invented, any number in the text that nothing backs up, the Arabic wording, and the AI's own guesses. Editing something after approval asks again. A person can also say no: change the value here, reject it with a reason, or ask the AI for a change. A rejected item keeps the popup a draft, and the spec lists what the AI sent and what the person changed.

**Screen**
- Left: the brief, live runs, saved results. Center: two phones, English and Arabic, with full right-to-left layout. Right: AI choices, Rules, Approvals, Spec.
- One click gives the developer spec, or the JSON the game would load.
- Every result says where it came from: live, saved, or planted test. Never show a saved result as live.
- When there is no connection, saved results still go through every check.

**After the popup**
- The popup is not the end. It closes onto Zuzu's stall: coins and gems fly to the balance and count up, other rewards land on the counter. One next step, "Open your stall", brings the first customers. Never another offer.
- A buy button opens a neutral stand-in for the phone's store sheet, clearly marked as a demo: pay, cancel and a failed payment. No store branding, no payment fields. Rewards arrive only after the payment succeeds. Cancel and failure return to the popup with nothing charged or added.

**Before you finish**
Test at 1440 by 789 and 1280 by 640. Test an empty brief, HTML in the AI's text, broken JSON, unknown pieces, a very long title, Stop, a usage limit and a refused permission. Test the rules without a browser with `node test.mjs`.
