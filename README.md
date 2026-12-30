# Four Winds Rising

A side-scrolling pixel action game about a young bender who wakes in a broken world and learns to fight with water, earth, fire and air. This version has the first level, Village ruins.

## Play

Open `index.html` in a browser. There is nothing to install or build.

| Key | Action |
| --- | --- |
| A / D or arrow keys | Move |
| Space, W or Up | Jump (hold in air stance to glide) |
| J or Z | Attack |
| K or X | Guard (tap just before a hit to parry) |
| L or C | Special move |
| 1 2 3 4, or Q / E | Switch element |
| I or V | Spirit Surge, when the meter is full |
| Esc or P | Pause |
| M | Sound on or off |

Phones and tablets get touch buttons.

## Files

- `index.html`: the page, its layout and the touch buttons
- `game.js`: movement, combat, enemies, the boss and the on-screen meters. Costs, damage and enemy health are in the tables at the top.
- `levels.js`: level layouts. Add new levels to `LEVELS`.
- `art.js`: all pixel art, drawn in code, with one 16-color palette per element
- `audio.js`: sound effects and music, generated in code

## Credits

In-game lettering uses Tiny5 by the Tiny5 Project Authors, under the SIL Open Font License 1.1 (see `FONT-LICENSE.txt`). The page text loads Pixelify Sans from Google Fonts.
