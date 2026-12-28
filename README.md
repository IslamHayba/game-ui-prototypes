# Game UI prototypes

Three small, coded prototypes about design systems for mobile games: composing UI from a system with AI, keeping code true to the design, and sharing one component set across games.

| Prototype | What it does | Links |
| --- | --- | --- |
| [Prompt to popup](https://islamhayba.github.io/game-ui-prototypes/prompt-to-popup/prompt-to-popup.html) | A one-line brief becomes a game popup, made only from a small design system. Code checks it and a person approves it. | [Open](https://islamhayba.github.io/game-ui-prototypes/prompt-to-popup/prompt-to-popup.html) · [Code](https://github.com/IslamHayba/game-ui-prototypes/tree/main/prompt-to-popup) |
| [Design Drift Checker](https://islamhayba.github.io/game-ui-prototypes/drift-checker/drift-checker.html) | Compares a coded game screen with its design spec and marks every mismatch. | [Open](https://islamhayba.github.io/game-ui-prototypes/drift-checker/drift-checker.html) · [Code](https://github.com/IslamHayba/game-ui-prototypes/tree/main/drift-checker) |
| [One event kit, two games](https://islamhayba.github.io/game-ui-prototypes/event-kit/prototype.html) | One set of components runs a live-event screen in two very different games, in English and Arabic. | [Open](https://islamhayba.github.io/game-ui-prototypes/event-kit/prototype.html) · [Code](https://github.com/IslamHayba/game-ui-prototypes/tree/main/event-kit) |

## How to open them

Click a name in the table and the prototype runs in your browser. A computer screen works best.

To use them offline, [download the ZIP](https://github.com/IslamHayba/game-ui-prototypes/archive/refs/heads/main.zip), unzip it, and double-click the HTML file in each folder.

## What is real and what is prepared

- All the games are made up.
- **Prompt to popup:** live AI only works when the page runs as a Claude artifact. The copy here shows saved results and one planted test, and the checks run on them for real.
- **Design Drift Checker:** the design side is a spec file prepared by hand, not a live Figma link. The coded side has 9 planted differences. The measuring is real.
- **One event kit, two games:** the "AI draft" is a prepared example with planted mistakes. The checks measure the rendered screen.

## How they were made

The code was written with Claude. The game art was generated with AI (Higgsfield), and the reward icons in the drift checker were made with Claude. Each folder has a `PROMPT.md` with a prompt that describes the build, and a `CLAUDE.md` with the rules Claude follows when editing it.

To rebuild one, run `node build.mjs` in its folder. There are no packages to install.

Fonts: Lalezar, Readex Pro and Handjet, under the SIL Open Font License. The licence texts are in [font-licenses](https://github.com/IslamHayba/game-ui-prototypes/tree/main/font-licenses).
