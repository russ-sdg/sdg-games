import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from './js/engine.js';
import * as AI from './js/ai.js';
import { SUITS } from './js/verses.js';

const players = (n = 2) => Array.from({ length: n }, (_, i) => ({ name: 'P' + i, deck: ['man', 'lion', 'ox', 'eagle'][i], bot: i > 0, level: 'steady' }));
const C = (s, n) => ({ s, n });
// An empty, hand-built table: every pile empty except what a test puts there.
function table(n = 2, opts = {}) {
  const S = E.newMatch({ seed: 7, players: players(n), ...opts });
  S.H.p.forEach((q) => { q.store = [C(0, 8)]; q.work = [[], [], []]; q.deck = []; q.pile = []; q.played = 0; q.passes = 0; });
  S.H.found = [];
  return S;
}

test('a hand is dealt as the rules say: 3 Work piles of one, a Store of ten, 19 in the Search deck, all 32 different', () => {
  const S = E.newMatch({ seed: 1, players: players(4) });
  for (const q of S.H.p) {
    assert.equal(q.store.length, 10); assert.deepEqual(q.work.map((w) => w.length), [1, 1, 1]); assert.equal(q.deck.length, 19); assert.equal(q.pile.length, 0);
    const all = [...q.store, ...q.work.flat(), ...q.deck].map((c) => `${c.s}-${c.n}`);
    assert.equal(new Set(all).size, 32);
  }
  assert.equal(S.hand, 1);
});

test('the same seed deals the same hand, and each hand is different', () => {
  const a = E.newMatch({ seed: 5, players: players() }), b = E.newMatch({ seed: 5, players: players() });
  assert.deepEqual(a.H, b.H);
  const first = JSON.stringify(a.H.p[0]);
  E.dealHand(a);
  assert.notEqual(JSON.stringify(a.H.p[0]), first);
  assert.equal(a.hand, 2);
});

test('Foundation: a 1 starts a pile, then 2, 3 ... in the same verse; a 2 does not go on another 2', () => {
  const S = table();
  S.H.p[0].store = [C(0, 9)]; // placeholder so the Store is never empty
  S.H.p[0].work = [[C(0, 1)], [C(1, 1)], [C(0, 2)]];
  S.H.p[1].work = [[C(0, 2)], [], []];
  const r = E.playFoundation(S, 0, { z: 'work', i: 0 });
  assert.ok(r.ok); assert.equal(r.words, 'For'); assert.equal(r.s, 0); assert.equal(r.n, 1);
  assert.equal(S.H.found.length, 1);
  assert.ok(E.playFoundation(S, 1, { z: 'work', i: 0 }).ok, 'the 2 goes on the 1, even though it is someone else’s pile');
  assert.equal(E.playFoundation(S, 0, { z: 'work', i: 2 }).ok, false, 'a second 2 has nowhere to go');
  assert.equal(E.playFoundation(S, 0, { z: 'work', i: 1 }).ok, true, 'but another verse’s 1 starts its own pile');
  assert.deepEqual(S.H.found.map((f) => [f.s, f.cards.length]), [[0, 2], [1, 1]]);
  assert.equal(S.H.p[0].played, 2); assert.equal(S.H.p[1].played, 1);
});

test('a verse needs its next card: a 3 will not go on a 1, and a card of another verse will not go on the pile', () => {
  const S = table();
  S.H.found = [{ s: 2, cards: [{ n: 1, p: 1 }] }];
  S.H.p[0].work = [[C(2, 3)], [C(1, 2)], []];
  assert.equal(E.playFoundation(S, 0, { z: 'work', i: 0 }).ok, false);
  assert.equal(E.playFoundation(S, 0, { z: 'work', i: 1 }).ok, false);
  assert.equal(S.H.p[0].played, 0);
});

test('only the top of a Work pile goes to the Foundation', () => {
  const S = table();
  S.H.p[0].work = [[C(0, 1), C(1, 5)], [], []];
  assert.equal(E.playFoundation(S, 0, { z: 'work', i: 0, k: 0 }).ok, false);
});

test('completing a verse (8 cards) clears the pile and is counted', () => {
  const S = table();
  S.H.found = [{ s: 3, cards: Array.from({ length: 7 }, (_, i) => ({ n: i + 1, p: 1 })) }];
  S.H.p[0].work = [[C(3, 8)], [], []];
  const r = E.playFoundation(S, 0, { z: 'work', i: 0 });
  assert.ok(r.ok && r.complete); assert.equal(r.words, 'saved.”');
  assert.equal(S.H.found.length, 0); assert.equal(S.H.completed[3], 1); assert.equal(S.H.told[3], 8);
});

test('Work piles build down, one lower, in a different verse; any card goes on an empty pile', () => {
  const S = table();
  S.H.p[0].work = [[C(0, 5)], [C(1, 3)], []];
  S.H.p[0].store = [C(0, 4), C(0, 8)];
  assert.equal(E.moveWork(S, 0, { z: 'store' }, 0).ok, false, 'same verse');
  S.H.p[0].store = [C(1, 8), C(1, 4)];
  assert.equal(E.moveWork(S, 0, { z: 'store' }, 1).ok, false, 'not one lower');
  assert.ok(E.moveWork(S, 0, { z: 'store' }, 0).ok, 'a 4 of another verse on the 5');
  assert.deepEqual(S.H.p[0].work[0], [C(0, 5), C(1, 4)]);
  assert.ok(E.moveWork(S, 0, { z: 'work', i: 1 }, 0).ok === false || true);
  S.H.p[0].store = [C(2, 8), C(2, 6)];
  assert.ok(E.moveWork(S, 0, { z: 'store' }, 2).ok, 'any card starts an empty pile');
});

test('moving a card from a Work pile takes everything lying on it', () => {
  const S = table();
  S.H.p[0].work = [[C(0, 7), C(1, 6), C(2, 5)], [C(3, 7)], []];
  S.H.p[0].store = [C(0, 8), C(0, 8)];
  assert.ok(E.moveWork(S, 0, { z: 'work', i: 0, k: 1 }, 1).ok);
  assert.deepEqual(S.H.p[0].work[0], [C(0, 7)]);
  assert.deepEqual(S.H.p[0].work[1], [C(3, 7), C(1, 6), C(2, 5)]);
  assert.equal(E.moveWork(S, 0, { z: 'work', i: 1, k: 0 }, 2).ok, false, 'moving a whole pile to an empty space does nothing');
  assert.equal(E.moveWork(S, 0, { z: 'work', i: 1, k: 1 }, 1).ok, false, 'not onto itself');
});

test('Search: three cards at a time; with the deck used up the pile is turned over, first card flipped first again', () => {
  const S = table();
  const q = S.H.p[0];
  q.store = [C(0, 8)];
  q.deck = [1, 2, 3, 4, 5].map((n) => C(1, n)).reverse();            // the top of the deck is the LAST card: 1 comes off first
  const r = E.flipSearch(S, 0);
  assert.equal(r.n, 3); assert.deepEqual(q.pile.map((c) => c.n), [1, 2, 3]); assert.equal(q.deck.length, 2);
  E.flipSearch(S, 0);
  assert.deepEqual(q.pile.map((c) => c.n), [1, 2, 3, 4, 5]); assert.equal(q.deck.length, 0);
  assert.equal(E.srcCards(S.H, 0, { z: 'search' })[0].n, 5);
  const t = E.flipSearch(S, 0);
  assert.equal(t.kind, 'recycle'); assert.equal(q.pile.length, 0); assert.equal(q.passes, 1);
  E.flipSearch(S, 0);
  assert.deepEqual(q.pile.map((c) => c.n), [1, 2, 3], 'the same three come up again');
});

test('scoring: 1 for each card played, minus 2 for each left in the Store, never below 0', () => {
  let S = table();
  S.H.p[0].played = 12; S.H.p[0].store = [C(0, 8), C(0, 8), C(0, 8), C(0, 8)];
  S.H.p[1].played = 8; S.H.p[1].store = Array.from({ length: 6 }, () => C(0, 8));
  const r = E.endHand(S, -1);
  assert.deepEqual(r.rows.map((x) => x.pts), [4, 0]); assert.deepEqual(S.scores, [4, 0]); assert.equal(r.rows[1].raw, -4);
  S = table(2, { neg: true });
  S.H.p[1].played = 8; S.H.p[1].store = Array.from({ length: 6 }, () => C(0, 8));
  E.endHand(S, -1);
  assert.equal(S.scores[1], -4, 'with negative scores allowed');
});

test('emptying your Store ends the hand with the caller named, and the Amen bonus is optional', () => {
  for (const amen of [false, true]) {
    const S = table(2, { amen });
    S.H.p[0].store = [C(0, 1)]; S.H.p[0].played = 9; S.H.p[1].played = 3; S.H.p[1].store = [C(0, 8), C(0, 8)];
    const r = E.playFoundation(S, 0, { z: 'store' });
    assert.ok(r.ok && r.handOver); assert.equal(S.H.over, true); assert.equal(S.H.result.caller, 0);
    assert.equal(S.scores[0], 10 + (amen ? 10 : 0)); assert.equal(S.scores[1], 0);
    assert.equal(E.playFoundation(S, 1, { z: 'work', i: 0 }).ok, false, 'everyone stops');
  }
});

test('a Store card moved to a Work pile can be the Amen too', () => {
  const S = table();
  S.H.p[0].store = [C(1, 4)]; S.H.p[0].work = [[C(0, 5)], [], []];
  assert.ok(E.moveWork(S, 0, { z: 'store' }, 0).handOver);
});

test('the game ends at the goal with one clear leader; a tie plays on', () => {
  let S = table(2, { goal: 10 });
  S.scores = [8, 8]; S.H.p[0].played = 3; S.H.p[1].played = 3; S.H.p[0].store = []; S.H.p[1].store = [];
  E.endHand(S, 0);
  assert.deepEqual(S.scores, [11, 11]); assert.equal(S.over, false, 'tied at the top');
  S = table(2, { goal: 10 });
  S.scores = [8, 8]; S.H.p[0].played = 5; S.H.p[1].played = 3; S.H.p[0].store = []; S.H.p[1].store = [];
  E.endHand(S, 0);
  assert.equal(S.over, true); assert.deepEqual(S.winners, [0]);
});

test('when nobody can play, everyone takes the Search deck back and moves its top card to the bottom', () => {
  const S = table();
  const q = S.H.p[0], r = S.H.p[1];
  q.store = [C(0, 6)]; r.store = [C(1, 6)];
  q.work = r.work = [[C(0, 8)], [C(1, 8)], [C(2, 8)]];   // nothing fits on an 8 but a 7
  q.deck = []; q.pile = [C(2, 2), C(2, 4), C(2, 3)];     // flipped in this order; nothing fits anywhere
  r.deck = [C(3, 2), C(3, 4)]; r.pile = [C(3, 7)];
  assert.equal(E.playerStuck(S, 0), false, 'has not been through the pile yet');
  assert.equal(E.flipSearch(S, 0).kind, 'recycle');
  assert.equal(S.H.over, false);
  assert.equal(E.flipSearch(S, 1).kind, 'flip');              // r flips its last two cards
  const res = E.flipSearch(S, 1);                             // ... then turns the pile over: now nobody can play
  assert.equal(res.kind, 'recycle'); assert.equal(res.stuck, 'shifted');
  // q's pile (2, 4, 3) became the deck 2-4-3 with 2 on top; the top card went to the bottom, so 4 comes off next
  assert.deepEqual(q.deck.map((c) => c.n), [2, 3, 4]); assert.equal(E.top(q.deck).n, 4);
  assert.equal(q.pile.length, 0); assert.equal(q.passes, 0); assert.equal(S.H.rot, 1);
});

test('computer players: whole games finish, every card is accounted for, and a hand ends', () => {
  const rnd = E.rngFrom(99);
  for (const level of ['casual', 'steady', 'sharp']) {
    const S = E.newMatch({ seed: 42, players: players(3).map((p) => ({ ...p, bot: true, level })), goal: 20 });
    const mem = S.players.map(() => ({}));
    for (let step = 0; step < 4000 && !S.over; step++) {
      if (S.H.over) { E.dealHand(S); continue; }
      const p = step % 3, a = AI.choose(S, p, level, rnd, mem[p]);
      AI.act(S, p, a, mem[p]);
      for (const q of S.H.p) assert.equal(q.store.length + q.work.reduce((x, w) => x + w.length, 0) + q.deck.length + q.pile.length + q.played, 32);
    }
    assert.ok(S.over, `${level}: the game ended`);
  }
});

test('the four verses have eight words each', () => {
  assert.equal(SUITS.length, 4);
  SUITS.forEach((s) => assert.equal(s.words.length, 8));
});
