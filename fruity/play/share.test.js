import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from './js/engine.js';
import * as S from './js/share.js';

const finished = (places) => {
  const s = E.newGame({ seed: 3, players: places.map((_, i) => ({ name: i ? 'Bot' + i : 'You', bot: i > 0 })) });
  s.players.forEach((P, i) => { P.done = places[i] > 0; P.place = places[i]; P.wonRound = places[i] * 3; P.got = P.done ? P.basket.slice() : P.basket.slice(0, 1); });
  s.over = true; return s;
};
test('the result and headline: first place, a later place, and not finishing', () => {
  assert.equal(S.headline(finished([1, 2, 3])), 'I filled my basket first!');
  assert.equal(S.headline(finished([3, 1, 2])), 'I filled my basket and finished 3rd of 3.');
  assert.equal(S.headline(finished([0, 1, 2])), 'I collected 1 of 3 fruit and finished 3rd of 3.');
  assert.equal(S.result(finished([2, 1])).place, 2);
});
test('the message carries the link once', () => {
  const m = S.shareMessage(finished([1, 2, 3]));
  assert.match(m, /against 2 computer players/); assert.equal(m.split('sdggames.fun').length, 2);
});
