import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from './js/engine.js';
import * as S from './js/share.js';

const done = (scores, winners) => {
  const s = E.newMatch({ seed: 3, players: scores.map((_, i) => ({ name: i ? 'Bot' + i : 'You', deck: ['man', 'lion', 'ox', 'eagle'][i], bot: i > 0 })), goal: 40 });
  s.scores = scores; s.over = true; s.winners = winners; return s;
};
test('the result: place counts the players ahead of you', () => {
  assert.deepEqual([S.result(done([41, 20, 10], [0])).place, S.result(done([20, 45, 25], [1])).place, S.result(done([30, 41], [1])).place], [1, 3, 2]);
});
test('the headline and the message read right and carry the link once', () => {
  assert.equal(S.headline(done([41, 20], [0])), 'I won Roman Road, 41 to 20!');
  assert.equal(S.headline(done([20, 45, 25], [1])), 'I scored 20 and finished 3rd in Roman Road.');
  const m = S.shareMessage(done([41, 20, 10], [0]));
  assert.match(m, /against 2 computer players/); assert.equal(m.split('sdggames.fun').length, 2);
});
test('the tally of the gospel told builds up over the hands', () => {
  const s = E.newMatch({ seed: 4, players: [{ name: 'You', deck: 'man' }, { name: 'B', deck: 'lion' }] });
  s.H.told = [8, 3, 0, 0]; s.H.completed = [2, 0, 0, 0]; E.endHand(s, -1);
  assert.deepEqual(S.tally(s), { reach: [8, 3, 0, 0], completed: [2, 0, 0, 0] });
});
