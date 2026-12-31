# Captive to the Word: play online (prototype)

Subtitle: The Life of Martin Luther. It was called "Here I Stand" until it turned out that GMT Games sells a Reformation game of that name; `/here-i-stand/` links are forwarded in `_redirects`. (Settings saved on players' devices still use the old name in their keys, so nothing is lost.)

A flip-and-write game on the life of Martin Luther, for one person alone, with up to five computer players, or in the same room with everyone on their own phone. Listed on `games.html` and the home page (`js/games-data.js`); its card art comes from `../tools/build-card-art.mjs`.

**Same room, own phones** (`js/table.js`) has no server: the 4-letter table code is the shuffle, so every phone deals the same cards. Changing the card list changes the deal, so everyone at a table needs the same version of the page.

- `js/cards-data.js`: the 54 cards, the period colors and the bonus points. Most changes happen here.
- `js/engine.js`: the rules (`EMPTY_POINTS`, `SOLO_ROUNDS`). `js/ai.js`: the computer players. `js/view.js`, `js/app.js`: the page. `js/share.js`: the result picture.
- If you change points or rounds, change the rules text in `index.html` too (a test checks it).
- After editing any script or `play.css`, run `node tools/stamp.mjs`. It gives the files new addresses so browsers don't use old copies.
- Tests: `node --test`. Balance: `node tools/sim.mjs`.
