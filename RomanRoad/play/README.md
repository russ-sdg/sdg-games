# Roman Road: play online

`index.html` is a free game against 1 to 3 computer players (the box says 2 to 4). Everyone plays at once, in real time. Linked from the product page, the games list and the home page.

- `js/share.js` the shareable result picture (a canvas PNG of the gospel as you told it, plus everyone's scores), offered when a game ends: Share, Download, or copy text with the link. The match tallies the words reached and verses finished (`S.tally`).
- `js/verses.js` the four verses (the words printed on each card, in order) with their colours, and the four decks (Matthew, Mark, Luke, John).
- `js/engine.js` the rules as plain functions on JSON state (seeded deal). `js/ai.js` the computer players (relaxed / steady / quick). `js/voice.js` reading words aloud with the browser's speech. `js/app.js` the page.
- Pictures: `python3 RomanRoad/tools/build-play-assets.py` makes `assets/rr-web/play/` (the readable top half of each card face, and the four deck backs).
- Tests: `node --test` here, and `tests/rr-play.test.js` at the root. `node tools/sim.mjs 40 3 steady` plays computer-only games on a virtual clock.
- `?fast` runs the computers 20x quicker, `?seed=N` replays a deal, `?auto` lets the computer play your seat, `?debug` exposes `window.rr`.

## The words
Every card played to the middle shows its words on the Road in its verse's colour (red 3:23, orange 6:23, blue 5:8, green 10:13): they rise and fade, labelled with who played them. Under them the four verses fill in word by word (unplayed words are ghost shapes), a finished verse is shown in full and read aloud, and the end-of-hand screen shows the gospel told that hand. Voice: off / the words I play (plus finished verses) / every word.

## How the printed rules were read
- **Play:** tap a card; if it can go to the middle it does (cards that can glow gold). Otherwise it is selected, then tap a Work pile. Tapping a card in a Work pile moves it and everything on it. Tap the deck for 3 Search cards; when the deck is used up tap it again to turn the pile over.
- **Work piles** build down, one lower, in a different verse; any card goes on an empty pile.
- **Middle:** a 1 starts a pile (up to one per deck); a finished pile of 8 is set aside.
- **Amen:** emptying your Store (by any play) ends the hand at once. Score = cards played - 2 x Store left, never below 0. Options: Amen bonus +10, goal 20 or 40. A tie at the goal plays another hand.
- **Stuck:** when every player has been through their Search cards with nothing to play, everyone's Search deck moves its top card to the bottom (as the rules say). After 5 such shifts with no progress the hand ends.
- Computer players make one move every few seconds (relaxed ~5s, steady ~3s, quick ~2s); steady and quick also overlook nothing, relaxed misses plays. Progress is saved between hands.

## Not done yet
Drag and drop; "Building Roman Roads", the turn-taking variation.
