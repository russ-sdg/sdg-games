import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from './js/engine.js';
import { headline, shareMessage } from './js/share.js';
import { boardSvg } from './js/board.js';

// each number is that player's failures, so fewer is better
const over = (...fails) => { const S = E.newGame({ seed: 1, players: fails.map((_, i) => ({ name: i ? 'Bot' + i : 'You' })) }); S.players.forEach((P, i) => { P.sheet.fails = fails[i]; }); E.mark(S.players[0].sheet, { k: 'egypt', i: 0 }); S.over = true; return S; };
test('the headline: a win, a lower place, a shared win', () => {
  assert.equal(headline(over(0, 1, 2)), 'I won with 1 point!');
  assert.equal(headline(over(2, 0, 1)), 'I scored -9 points and finished 3rd of 3.');
  const S = over(0, 0); E.mark(S.players[1].sheet, { k: 'egypt', i: 1 }); assert.equal(headline(S), 'I shared the win with 1 point!');
});
test('the message carries the link once', () => { const m = shareMessage(over(0, 1, 2)); assert.match(m, /against 2 computer players/); assert.equal(m.split('sdggames.fun').length, 2); });
test('the map is shaded only while there is something to choose, with every choice above the shade', () => {
  const s = E.newSheet(), moves = E.whiteMoves(s, { w: [4, 4] });
  assert.ok(!boardSvg(s).includes('jk-shade'));
  const [under, above] = boardSvg(s, { moves }).split('jk-shade');
  assert.ok(!under.includes('data-move')); assert.equal(above.split('data-move').length - 1, moves.length);
});
