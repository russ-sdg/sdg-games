# Fruity: play online

`index.html` is a free game against 1 to 5 computer players (the box says 2 to 6). Linked from the product page, the games list and the home page.

- `js/share.js` the shareable result picture (a canvas PNG of your basket and everyone's place), offered when a game ends: Share, Download, or copy text with the link.
- `js/deck-data.js` the nine fruit, their colours, and the twelve Fruit Basket cards. `js/engine.js` the rules as plain functions on JSON state: `step(S)` does the next small thing (receive, discard, draw, pass...) and says what it was, or says a player must choose; `choose(S, p, i)` answers. Seeded shuffle. `js/ai.js` the computer players (casual / steady / sharp). `js/app.js` the page, which narrates each step.
- Pictures: `python3 fruity/tools/build-play-assets.py` makes `assets/fruity/play/` (the fruit icons for the baskets, and the card back). The cards themselves are the site's existing pictures.
- Tests: `node --test` here and `tests/fruity-play.test.js`. `node tools/sim.mjs 300 4 steady` plays computer-only games.
- `?fast` removes the pauses, `?seed=N` replays a deal, `?auto` lets the computer play your seat, `?debug` exposes `window.fy`.

## How the printed rules were read
- **A turn** (the Turn Instruction card: Discard, Draw, Pass): you start by picking up the card the player before you passed; discard one card; draw one; pass one to the player on your right. The very first turn of the game is only draw and pass. Any card that is a fruit in your basket you have not yet collected must be laid down (a second copy stays in your hand).
- **You do every step yourself:** tap the glowing card to pick up what was passed to you, tap a glowing card to lay it in your basket (also for the matching cards in your first hand, before play starts), tap a card then the discard pile to discard, tap the draw pile to draw, tap a card then the player on your right to pass. Nothing is chosen for you, even with one card in hand. The computer players do their steps automatically (a computer player's receive and draw lay down in the same step: `step(S)`; for a person the engine stops with `need` kinds `receive`, `lay`, `discard`, `draw`, `pass`, answered by `go(S, p)` or `choose(S, p, i)`; mark a player `manual: true`).
- **Celebration:** each time any player fills their basket the game pauses for a banner and a shower of that player's three fruit (bigger for you), with a chime if Sound effects is on.
- **Winning:** the moment a basket is full the player is out of their turn's remaining steps: they pass one card to the right (as the rules say) and any other card they hold goes on the discard pile. The others play on until all have won; places are in the order won, and the page shows the round.
- **Information:** baskets and laid-down fruit are public (they sit face up in front of each player); hands are private. A passed card is shown only to the player who receives it; a discard is face up. The "Show me which cards the next player needs" option marks cards for you.
- **The draw pile** is only drawn from; the discard pile is never drawn from, except that it is shuffled to make a new draw pile if the draw pile runs out.
- **Left on their own:** if only one player is left, they simply draw a card each turn and clear their hand.
- **Never finishing:** if every copy of a fruit a player needs is already in other baskets they can never finish; when nobody still playing can finish (or after 60 rounds) the game ends, ranked by fruit collected. (Only possible with 5 or 6 players.)
- **The twelve baskets:** only baskets 1, 4 and 8 (the ones in the example game) are written down on the site. The other nine are made up so that each fruit is on exactly four baskets, as 12 baskets x 3 fruit = the 36 Fruit cards would suggest. If the printed set differs, edit `BASKETS` in `js/deck-data.js`.

## The computer players
They only decide what to discard and what to pass (every card they hold is useless to them). **casual** mostly chooses at random; **steady** usually avoids passing what the next player needs and discards the card that would help them; **sharp** always does, and if every card would help, passes the least harmful.

## Not done yet
Drag and drop for the cards.
