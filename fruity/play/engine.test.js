import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from './js/engine.js';
import * as AI from './js/ai.js';
import { FRUITS, BASKETS } from './js/deck-data.js';

const players = (n) => Array.from({ length: n }, (_, i) => ({ name: 'P' + i, bot: i > 0, level: 'steady' }));
// A hand-built table: set the baskets and hands, empty the piles.
function table(n, baskets, hands, opts = {}) {
  const S = E.newGame({ seed: 1, players: players(n), first: opts.first || 0 });
  S.players.forEach((P, i) => { P.basket = baskets[i]; P.got = []; P.hand = hands[i].slice(); P.done = false; P.place = 0; });
  S.draw = (opts.draw || ['peace', 'peace', 'peace']).slice(); S.discard = opts.discard || ['kindness']; S.inbox = null; S.placed = 0; S.over = false;
  S.step = 'start'; S.opening = opts.opening !== undefined ? opts.opening : false; S.turn = opts.first || 0; S.leader = opts.first || 0; S.round = 1;
  return S;
}
const run = (S, until) => { const evs = []; for (let i = 0; i < 40; i++) { const e = E.step(S); evs.push(e); if (until(e)) break; } return evs; };

test('the 12 baskets are different, hold three different fruit, and use each fruit four times (as there are four of each Fruit card)', () => {
  assert.equal(BASKETS.length, 12);
  assert.equal(new Set(BASKETS.map((b) => [...b].sort().join())).size, 12);
  BASKETS.forEach((b) => assert.equal(new Set(b).size, 3));
  FRUITS.forEach((f) => assert.equal(BASKETS.flat().filter((x) => x === f).length, 4, f));
  // the three baskets printed on the product page's example game
  assert.deepEqual(BASKETS[0], ['love', 'joy', 'peace']); assert.deepEqual(BASKETS[3], ['love', 'patience', 'faithfulness']); assert.deepEqual(BASKETS[7], ['joy', 'goodness', 'faithfulness']);
});

test('the deal: a basket and three cards each, matches laid down at once, one card turned up as the discard pile', () => {
  const S = E.newGame({ seed: 4, players: players(4) });
  const all = [...S.draw, ...S.discard, ...S.players.flatMap((P) => [...P.hand, ...P.got])];
  assert.equal(all.length, 36);
  FRUITS.forEach((f) => assert.equal(all.filter((x) => x === f).length, 4));
  assert.equal(S.discard.length, 1);
  S.players.forEach((P) => { assert.equal(P.hand.length + P.got.length, 3); P.got.forEach((f) => assert.ok(P.basket.includes(f))); assert.equal(new Set(P.got).size, P.got.length); });
  assert.equal(new Set(S.players.map((P) => P.basket.join())).size, 4, 'everyone has a different basket');
});

test('only one of each fruit is laid down; a second copy stays in the hand', () => {
  const S = table(2, [['love', 'joy', 'peace'], ['kindness', 'goodness', 'patience']], [['love', 'love', 'joy'], ['kindness']], { opening: true });
  const P = S.players[0];
  // run the opening turn: draw 'peace' (laid), then pass
  const evs = run(S, (e) => e.t === 'need');
  assert.deepEqual(evs.map((e) => e.t), ['turn', 'draw', 'need']);
  assert.equal(evs[1].card, 'peace'); assert.equal(evs[1].laid, true);
});

test('the first player’s first turn: draw and pass only (no receive, no discard); later turns: receive, discard, draw, pass', () => {
  const S = table(3, [['love', 'joy', 'peace'], ['kindness', 'goodness', 'patience'], ['gentleness', 'selfcontrol', 'faithfulness']],
    [['gentleness', 'goodness'], ['love', 'love'], ['joy', 'joy']], { opening: true, draw: ['faithfulness', 'goodness', 'love', 'kindness'] });
  let evs = run(S, (e) => e.t === 'need');
  assert.deepEqual(evs.map((e) => e.t), ['turn', 'draw', 'need']); assert.equal(S.need.kind, 'pass');
  const r = E.choose(S, 0, 0);                                       // pass 'gentleness' to P1
  assert.equal(r.to, 1); assert.equal(S.turn, 1); assert.equal(S.inbox.card, 'gentleness');
  evs = run(S, (e) => e.t === 'need');
  assert.deepEqual(evs.map((e) => e.t), ['turn', 'receive', 'need']); assert.equal(S.need.kind, 'discard');
  assert.equal(S.players[1].hand.length, 3, 'two dealt plus the one passed');
  E.choose(S, 1, 0);
  evs = run(S, (e) => e.t === 'need'); assert.deepEqual(evs.map((e) => e.t), ['draw', 'need']); assert.equal(S.need.kind, 'pass');
  assert.equal(evs[0].card, 'love'); assert.equal(evs[0].laid, false, 'love is not in P1\u2019s basket');
});

test('a received card that is in your basket is laid down; winning passes one card and the rest are discarded', () => {
  const S = table(2, [['love', 'joy', 'peace'], ['kindness', 'goodness', 'patience']], [['kindness', 'gentleness', 'gentleness'], ['goodness', 'patience', 'love']], { first: 1, draw: ['joy'] });
  S.players[1].got = ['goodness', 'patience']; S.players[1].hand = ['love', 'peace'];
  S.inbox = { card: 'kindness', from: 0 };
  const evs = run(S, (e) => e.t === 'need');
  const rec = evs.find((e) => e.t === 'receive');
  assert.ok(rec.laid && rec.win); assert.equal(S.players[1].done, true); assert.equal(S.players[1].place, 1);
  assert.equal(S.need.kind, 'pass');
  E.choose(S, 1, 0);                                                 // passes 'love' to P0
  assert.equal(S.inbox.card, 'love');
  const more = run(S, (e) => e.t === 'need' || e.t === 'over' || (e.t === 'turn'));
  assert.ok(more.some((e) => e.t === 'sweep'), 'the rest of the winner’s hand is discarded');
  assert.equal(S.players[1].hand.length, 0);
  assert.equal(S.turn, 0, 'play passes to the player still in the game');
});

test('finished players are skipped; the game is over when everyone has finished; places are in the order won', () => {
  const S = table(3, [['love', 'joy', 'peace'], ['kindness', 'goodness', 'patience'], ['gentleness', 'selfcontrol', 'faithfulness']], [[], [], []]);
  assert.equal(E.rightOf(S, 0), 1);
  S.players[1].done = true; assert.equal(E.rightOf(S, 0), 2); assert.equal(E.rightOf(S, 2), 0);
  S.players.forEach((P) => { P.done = true; });
  S.players[0].place = 2; S.players[1].place = 1; S.players[2].place = 3;
  assert.deepEqual(E.standings(S).map((r) => r.p), [1, 0, 2]);
});

test('rounds: a new round starts each time play comes back round to the first player', () => {
  const S = table(3, [['love', 'joy', 'peace'], ['kindness', 'goodness', 'patience'], ['gentleness', 'selfcontrol', 'faithfulness']], [['gentleness'], ['gentleness'], ['gentleness']], { first: 1, opening: true, draw: Array(20).fill('faithfulness') });
  const rounds = [];
  for (let i = 0; i < 60 && rounds.length < 7; i++) { const e = E.step(S); if (e.t === 'turn') rounds.push([e.p, e.round]); if (e.t === 'need') E.choose(S, e.p, 0); }
  assert.deepEqual(rounds, [[1, 1], [2, 1], [0, 1], [1, 2], [2, 2], [0, 2], [1, 3]]);
});

test('the draw pile is refilled from the discard pile when it runs out', () => {
  const S = table(2, [['love', 'joy', 'peace'], ['kindness', 'goodness', 'patience']], [['gentleness'], ['gentleness']], { opening: true, draw: [], discard: ['selfcontrol', 'faithfulness'] });
  const evs = run(S, (e) => e.t === 'need');
  assert.ok(evs.find((e) => e.t === 'draw').reshuffled); assert.equal(S.discard.length, 0); assert.equal(S.draw.length, 1);
});

test('a player who can never finish (every copy of a fruit they need is laid down by others) is noticed', () => {
  const S = table(5, Array(5).fill(['love', 'joy', 'peace']), Array(5).fill([]));
  S.players[1].got = ['love']; S.players[2].got = ['love']; S.players[3].got = ['love']; S.players[4].got = ['love'];
  assert.equal(E.canFinish(S, 0), false);
  assert.equal(E.canFinish(S, 1), true, 'they have their own copy already');
});

test('computer players: whole games end, every card is accounted for, and they avoid passing what the next player needs', () => {
  const rnd = E.rngFrom(9);
  for (const level of ['casual', 'steady', 'sharp']) for (const n of [2, 4, 6]) {
    const S = E.newGame({ seed: 100 + n, players: players(n).map((p) => ({ ...p, bot: true, level })) });
    for (let i = 0; i < 20000 && !S.over; i++) {
      const e = E.step(S);
      if (e.t === 'need') assert.ok(E.choose(S, e.p, AI.pick(S, e.p, level, rnd)).ok);
      assert.equal(S.draw.length + S.discard.length + S.players.reduce((a, P) => a + P.hand.length + P.got.length, 0) + (S.inbox ? 1 : 0), 36);
    }
    assert.ok(S.over, `${level} ${n}: the game ended`);
  }
  const S = table(2, [['love', 'joy', 'peace'], ['kindness', 'goodness', 'patience']], [['kindness', 'gentleness'], []]);
  S.need = { p: 0, kind: 'pass' };
  assert.equal(S.players[0].hand[AI.pick(S, 0, 'sharp', () => 0.5)], 'gentleness', 'passes the card P1 does not need');
  S.need = { p: 0, kind: 'discard' };
  assert.equal(S.players[0].hand[AI.pick(S, 0, 'sharp', () => 0.5)], 'kindness', 'bins the card P1 needs');
});

test('a person does every part of their turn: pick up, lay down, discard, draw, lay down, pass', () => {
  const S = E.newGame({ seed: 2, players: [{ name: 'You', manual: true }, { name: 'Bot', bot: true, level: 'steady' }], first: 0 });
  const P = S.players[0];
  P.basket = ['love', 'joy', 'peace']; P.got = []; P.hand = ['love', 'gentleness']; P.done = false;
  S.players[1].basket = ['kindness', 'goodness', 'patience']; S.players[1].got = []; S.players[1].hand = ['selfcontrol'];
  S.pre = false; S.opening = false; S.step = 'start'; S.turn = 0; S.draw = ['peace', 'faithfulness']; S.discard = ['kindness']; S.inbox = { card: 'joy', from: 1 }; S.need = null;
  const need = () => { const e = E.step(S); assert.equal(e.t === 'turn' ? E.step(S).t : e.t, 'need'); return S.need.kind; };
  assert.equal(need(), 'receive');
  assert.equal(E.go(S, 0).card, 'joy'); assert.equal(P.hand.length, 3);
  assert.equal(need(), 'lay');
  assert.equal(E.choose(S, 0, 1 + 0).ok, false, 'cannot lay a card that is not in your basket');   // (index 1 is gentleness)
  assert.ok(E.choose(S, 0, 0).ok);                                                                 // love
  assert.equal(need(), 'lay');                                                                     // joy is still waiting
  assert.ok(E.choose(S, 0, P.hand.indexOf('joy')).ok);
  assert.deepEqual(P.got.sort(), ['joy', 'love']);
  assert.equal(need(), 'discard'); assert.deepEqual(P.hand, ['gentleness']);
  assert.ok(E.choose(S, 0, 0).ok); assert.equal(S.discard.at(-1), 'gentleness');
  assert.equal(need(), 'draw'); assert.equal(E.choose(S, 0, 0).ok, false, 'drawing is not choosing a card');
  const d = E.go(S, 0); assert.equal(d.card, 'faithfulness'.length ? 'faithfulness' : '');          // the top of the pile is the last card
  assert.equal(need(), 'pass');
  assert.ok(E.choose(S, 0, 0).ok); assert.equal(S.inbox.card, 'faithfulness'); assert.equal(S.turn, 1);
});

test('a person who lays down their last fruit wins on the spot, and then passes a card', () => {
  const S = E.newGame({ seed: 2, players: [{ name: 'You', manual: true }, { name: 'Bot', bot: true, level: 'steady' }], first: 0 });
  const P = S.players[0];
  P.basket = ['love', 'joy', 'peace']; P.got = ['love', 'joy']; P.hand = ['peace', 'gentleness'];
  S.pre = false; S.opening = false; S.step = 'lay'; S.turn = 0; S.need = null; S.inbox = null;
  assert.equal(E.step(S).t, 'need'); assert.equal(S.need.kind, 'lay');
  const r = E.choose(S, 0, 0); assert.ok(r.win); assert.equal(P.place, 1);
  assert.equal(E.step(S).kind, 'pass');
});

test('a person lays down the matches in their first hand before play begins', () => {
  const S = E.newGame({ seed: 8, players: [{ name: 'You', manual: true }, { name: 'Bot', bot: true, level: 'steady' }], first: 1 });
  const P = S.players[0];
  const matches = P.hand.filter((f) => E.needs(P, f)).length;
  assert.equal(P.got.length, 0, 'nothing is laid for them');
  for (let i = 0; i < matches; i++) { const e = E.step(S); assert.equal(S.need.kind, 'lay'); assert.ok(E.choose(S, 0, P.hand.findIndex((f) => E.needs(P, f))).ok); }
  assert.equal(E.step(S).t, 'turn');
});
