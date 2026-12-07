# Chronicles: play online

`index.html` is a free game against 1 to 5 computer players, or solo for points (`?solo` opens the solo setup). It is not yet linked from the games list (that needs card art and a product page: see `js/games-data.js`).

- `deck.csv` the 252 cards (6 themes x 42): the file to edit. `python3 chronicles/tools/build-deck.py` turns it into `js/deck-data.js`.
- `tools/make-deck-csv.py` and `tools/source-sheet.csv` how `deck.csv` was first made from the designer's spreadsheet (single years and letters chosen for ranges and clashes are listed in `FIX` there; rows keep the original text in `sheet_year`). Only needed to redo that step.
- `js/engine.js` the rules as plain functions on JSON state: `newGame`, `deal(S)` reads out a card, `place(S, p, idx)` is one player's try. `js/ai.js` the computer players (casual / steady / sharp). `js/app.js` the page.
- Tests: `node --test` here. `node tools/sim.mjs 300 4 steady 10 1` plays computer-only games.
- `?fast` removes the pauses, `?seed=N` replays a deal, `?auto` lets the computer play your seat, `?debug` exposes `window.ch`.

## Art
- The cards online are drawn in HTML/CSS in the style of the printed cards: a coloured title band, `assets/chronicles/web/parchment.webp` (the flat middle of `Parchment.png`), and a theme footer. The theme colours in `tools/build-deck.py` were sampled from the designed cards (Apostles brown, Covenant blue, Faith green, Judgment red, Kings purple). Miracles & Signs has no designed card yet, so its teal is a guess.
- `assets/chronicles/web/back-*.webp` are the card back at 320 and 640 wide (the setup page uses the 320). The other card pictures (`A01V1.png`, `C01V1.png` ...) are not used by the game yet.

## The rules as built
- Everyone starts with one card on their own timeline. A card is read out as just its headline, the way a player would hear it: no year, and the theme (name and colour) and the verse reference stay hidden until the player taps **Show theme** or **Show verse**. Everything is shown once the card is settled. Any card on any timeline (yours or an opponent's) can be tapped to see it in full: year, letter, story, verse and theme. The player whose turn it is places it on their own timeline; a miss passes it to the next player; if everyone misses, it is discarded. The next card is tried first by the next player along. First to 10 cards wins (7 and 12 are options).
- **Solo (scored):** one player; every event is tried once. Right: it joins your timeline and scores `POINTS.right` (10); each clue asked for (theme, verse) takes `POINTS.perClue` (3) off that; wrong: `POINTS.wrong` (-5), or `POINTS.wrongLetter` (-2) if the year was right and only the letters were out of order, and the card is thrown away. You finish at 7, 10 or 12 cards. The best score for each setting is kept in the browser (`localStorage`). The numbers are in `js/engine.js` (`POINTS`); the setup page and the result picture read them from there.
- **Order:** BC counts down, then AD counts up. Cards in the same year carry a **letter** (shown on the card) that fixes their order (1491 BC A before 1491 BC B). Choosing "any order is fine" ignores the letters.
- **Gimme:** two cards with the same year and letter are the same event under two themes; either goes on either side of the other.
- **Asking each other later:** `newGame({ asker: seat })` stops a card going round when it gets back to the asker. Online it goes round everyone.

## Things to check in deck.csv
- Years for cards the sheet gave as ranges or phrases ("early 60s", "48 or 49-51") are single proposed years; see `sheet_year`. Letters were added where cards shared a year with no letter (AD 40, 51, 57, 59, 712 BC), and Rehoboam became 975 BC D (it clashed with Jeroboam's C).
- The `**` after some verses in Faith & Obedience was dropped. The "Temple Dedicated" story was rewritten (it described the start of construction).
- Several events still appear under two themes (the resurrection three times). That is allowed: they are gimmes.
