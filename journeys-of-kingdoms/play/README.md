# Journeys of Kingdoms: play online (playtest version)

`index.html` is a free game against 1 to 4 computer players, served at `/journeys-of-kingdoms/play/`. It is not linked from the rest of the site yet.

- `js/board-data.js` **the board**: every journey's numbers and places, where each space and label is drawn, and the rivers. Change it here and the rules, the computer players and the drawing all follow.
- `js/engine.js` the rules as plain functions on JSON state. `js/ai.js` the computer players. `js/board.js` draws the board (SVG over the map). `js/app.js` the page.
- `assets/basemap.webp` the map alone, made by `tools/build-basemap.py`, which paints the routes, small labels and modern borders out of the draft in `../source/`. A clean map from the artist at 1248 x 832 can replace it directly.
- Tests: `node --test`. Balance: `node tools/sim.mjs 1000 sharp,steady,casual land` plays computer-only games and reports length, wins and points per journey.
- `?seed=N` replays the same dice (you roll first), `?fast` removes the pauses, `?debug` exposes `window.jk`.

## Crossroads: the open question
The brief says a crossroad is marked when it is "reached or passed", and that marking it moves the other journeys there. On this board Assyria passes Nineveh, Carchemish and Jerusalem, so **one Assyria 4 completes all four journeys** (Egypt ends at Carchemish; Babylon and Persia end at Jerusalem). The setup page offers three rules (`CROSSROADS` in `engine.js`). With three sharp computer players, 2000 games each:

| rule | median rolls | over on roll 1 | average score |
|---|---|---|---|
| `brief`: reached or passed (the default) | 4 | about 21% | 24 |
| `land`: only landed on | 17 | 0% | 48 |
| `chain`: the brief's rule, and journeys moved forward also mark what they jump | 4 | about 23% | 31 |

## How the other gaps were filled
- **Board:** numbers and spaces follow the draft board image, not the older table in the brief.
- **Scoring:** the brief's table (1 space = 1 point, 2 = 3, 3 = 6 ...). The draft board prints it one column off (2 = 1, 3 = 3 ...); `points` in `engine.js`.
- **Failures:** only the player who rolled can fail, by marking nothing with either choice; -5 each, as in Qwixx.
- **The end:** the roll is always played out first, so everyone gets their choice. No bonus for completing a journey, and a completed journey stays open for the other players.
- **Skipped crossroads:** in `brief` a journey *moved by a crossroad* does not mark the crossroads it jumps over. If one is marked later through another journey, it still counts for every journey there.

## The computer players
Each values a sheet as its score plus a guess at what is still ahead, and picks the move that leaves the best sheet; as the roller it plans the white and colored dice together. **casual** and **steady** add noise and the odd lapse; **sharp** does not, and in the quick rules avoids ending a game it would lose.
