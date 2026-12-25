import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import * as E from './js/engine.js';
import { CARDS, PERIODS, CATEGORIES, inSpace } from './js/cards-data.js';
import { pick, value, chances } from './js/ai.js';
import { headline, shareMessage } from './js/share.js';

const game = (n = 2, seed = 1) => E.newGame({ seed, players: Array.from({ length: n }, (_, i) => ({ name: i ? `Bot${i}` : 'You' })) });
const fill = (S, p, spaces) => spaces.forEach((s) => { S.players[p].sheet.got[s] = inSpace(s)[0]; });
const at = (space, i = 0) => inSpace(space)[i];
const deal = (S, ...cards) => { S.tray = cards; S.phase = 'pick'; };

test('54 different cards, two to five for each of the 16 spaces, short enough for a card', () => {
  assert.equal(CARDS.length, 54); assert.equal(new Set(CARDS.map((c) => c.name)).size, 54);
  for (let s = 0; s < 16; s++) assert.ok(inSpace(s).length >= 2 && inSpace(s).length <= 5);
  for (let s = 0; s < 16; s++) inSpace(s).forEach((id) => assert.equal(CARDS[id].space, s));
  CARDS.forEach((c) => assert.ok(c.when && c.text.length > 40 && c.text.length <= 170, `${c.name}: ${c.text.length}`));
});
test('a flip shows three cards; every card is seen before any comes back', () => {
  const S = game(2), seen = new Set();
  for (let i = 0; i < 18; i++) { E.flip(S).forEach((c) => seen.add(c)); E.resolve(S, [null, null]); }
  assert.equal(seen.size, 54);
  const T = game(2); for (let i = 0; i < 40; i++) { assert.equal(new Set(E.flip(T)).size, 3); E.resolve(T, [null, null]); assert.equal(T.deck.length + T.discard.length, 54); }
});
test('one element fills a space; a second in the same space, or a card not flipped, is refused', () => {
  const S = game(2); deal(S, at(0), at(0, 1), at(5)); E.resolve(S, [at(0), at(0)]);
  assert.equal(S.players[0].sheet.got[0], at(0)); assert.equal(S.players[1].sheet.got[0], at(0));
  deal(S, at(0, 1), at(0, 2), at(5)); assert.throws(() => E.resolve(S, [at(0, 1), null])); assert.throws(() => E.resolve(S, [at(9), null])); assert.deepEqual(E.options(S, 0), [at(5)]);
});
test('the first to finish a line earns more; the same round counts as first for both; later earns less', () => {
  const S = game(3); fill(S, 0, [0, 1, 2]); fill(S, 1, [0, 1, 2]); fill(S, 2, [0, 1, 2]);
  deal(S, at(3), at(3, 1), at(15)); E.resolve(S, [at(3), at(3, 1), null]);
  assert.deepEqual([S.players[0].sheet.bonus[0], S.players[1].sheet.bonus[0]], ['first', 'first']);
  deal(S, at(3), at(15, 1), at(15, 2)); E.resolve(S, [null, null, at(3)]);
  assert.equal(S.players[2].sheet.bonus[0], 'later'); assert.equal(E.score(S.players[2].sheet).total, PERIODS[0].later - 12 * E.EMPTY_POINTS);
});
test('one card can finish a row and a column, and filling all 16 ends the game', () => {
  const S = game(2); fill(S, 0, [...Array(15).keys()]); [0, 1, 2, 4, 5, 6].forEach((l) => { S.players[0].sheet.bonus[l] = 'first'; });
  deal(S, at(15), at(0), at(1)); const r = E.resolve(S, [at(15), null]);
  assert.deepEqual(r.finished.map((f) => f.line), [3, 7]); assert.ok(S.over);
  assert.equal(E.score(S.players[0].sheet).total, [...PERIODS, ...CATEGORIES].reduce((a, l) => a + l.first, 0));
  assert.throws(() => E.flip(S)); assert.equal(headline(S), 'I won with 53 points!'); assert.equal(shareMessage(S).split('sdggames.fun').length, 2);
});
test('Justification by Faith is in the deck, and rows or columns with scarcer spaces are worth more', () => {
  assert.ok(CARDS.some((c) => c.name === 'Justification by Faith'));
  const hard = (L) => L.spaces.reduce((a, s) => a + 1 / inSpace(s).length, 0);
  for (const g of [E.LINES.slice(0, 4), E.LINES.slice(4)]) for (const a of g) for (const b of g) if (hard(a) > hard(b) + 0.1) assert.ok(a.first > b.first, `${a.name} should beat ${b.name}`);
});
test('solo stops after 16 rounds', () => { const S = game(1); while (!S.over) { E.flip(S); E.resolve(S, [null]); } assert.equal(S.round, 16); assert.equal(E.score(S.players[0].sheet).total, -32); });
test('computer players finish whole games legally, and prefer finishing a line', () => {
  for (let g = 1; g <= 60; g++) { const S = game(4, g), lv = ['casual', 'steady', 'sharp', 'sharp']; while (!S.over) { E.flip(S); E.resolve(S, lv.map((l, p) => pick(S, p, l))); assert.ok(S.round < 100); } assert.ok(E.empties(S.players[0].sheet) === 0 || S.players.some((P) => E.empties(P.sheet) === 0)); }
  const S = game(2); fill(S, 0, [0, 1, 2]); deal(S, at(3), at(10), at(15)); assert.ok(value(S, 0, at(3)) > value(S, 0, at(10)));
  const o = chances(game(2)); assert.ok(o[3] < o[11], 'a space with fewer cards is harder to fill');
});
test('the rules on the page state the numbers the game uses', () => {
  const html = readFileSync(new URL('./index.html', import.meta.url), 'utf8');
  E.LINES.forEach((L) => assert.ok(L.first > L.later, L.name));
  assert.ok(html.includes(`costs <b>${E.EMPTY_POINTS} points</b>`) && html.includes(`you have ${E.SOLO_ROUNDS} rounds`));
});
