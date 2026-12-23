# Journeys of Kingdoms: play online (playtest version)

`index.html` is a free game against 1 to 4 computer players, served at `/journeys-of-kingdoms/play/`. It is listed on `games.html` and the home page (`js/games-data.js`); its card art comes from `../tools/build-card-art.mjs`.

- `js/board-data.js` **the board**: every journey's numbers and places, where each space and label is drawn, and the rivers. Change it here and the rules, the computer players and the drawing all follow.
- `js/engine.js` the rules as plain functions on JSON state. `js/ai.js` the computer players. `js/board.js` draws the board (SVG over the map). `js/share.js` the shareable result picture (your finished map and everyone's scores). `js/app.js` the page.
- `assets/basemap.webp` the map alone, made by `tools/build-basemap.py`, which paints the routes, small labels and modern borders out of the draft in `../source/`. A clean map from the artist at 1248 x 832 can replace it directly.
- **After changing any script or `play.css`, run `node tools/stamp.mjs`.** It gives them new addresses (`?v=<hash>`) in `index.html`. The live domain lets browsers keep scripts for 4 hours whatever `_headers` says, and a mix of old and new scripts breaks the game. `stamp.test.js` fails if you forget.
- Tests: `node --test`. Balance: `node tools/sim.mjs 1000 sharp,steady,casual land` plays computer-only games and reports length, wins and points per journey.
- `?seed=N` replays the same dice (you roll first), `?fast` removes the pauses, `?debug` exposes `window.jk`.

## Crossroads and stars
- **A star is marked only by rolling that journey's own number.** Marking Jerusalem with Egypt or Assyria does not finish, move or score for Persia (10) or Babylon (4), whose stars stand there; the same for Egypt (11) at Carchemish. Rolling a star does mark its crossroad for the journeys passing through. In state a star is its own mark, `marks['*persia']`.
- **A crossroad is marked when landed on** (`land`, the default). The setup page keeps two alternatives for comparison (`CROSSROADS` in `engine.js`).

With three sharp computer players, 1000 games each, without the first-to-finish bonus (which shortens `land` games to about 20 rolls):

| rule | median rolls | average score |
|---|---|---|
| `land`: only landed on (the default) | 23 | 51 |
| `brief`: landed on or passed | 20 | 49 |
| `chain`: also what a journey moved forward jumps over | 21 | 50 |

(Before the star rule, one Assyria 4 could complete all four journeys under `brief`.)

## How the other gaps were filled
- **Board:** numbers and spaces follow the draft board image, not the older table in the brief.
- **Scoring:** the brief's table (1 space = 1 point, 2 = 3, 3 = 6 ...). The draft board prints it one column off (2 = 1, 3 = 3 ...); `points` in `engine.js`.
- **Failures:** only the player who rolled can fail, by marking nothing with either choice; -5 each, as in Qwixx.
- **The end:** the roll is always played out first, so everyone gets their choice. The first to complete a journey earns 5 points (`FIRST_POINTS`; a setup option, on by default); players who do it on the same white dice all earn it, but a colored die later in that roll is too late. A completed journey stays open for the other players.
- **Skipped crossroads:** with `brief`, a journey *moved by a crossroad* does not mark the crossroads it jumps over. If one is marked later through another journey, it still counts for every journey there.

## The computer players
Each values a sheet as its score plus a guess at what is still ahead, and picks the move that leaves the best sheet; as the roller it plans the white and colored dice together. **casual** and **steady** add noise and the odd lapse; **sharp** does not, and avoids ending a game it would lose.
