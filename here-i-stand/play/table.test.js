import test from 'node:test';
import assert from 'node:assert/strict';
import * as E from './js/engine.js';
import * as T from './js/table.js';
import { inSpace } from './js/cards-data.js';
import { headline } from './js/share.js';

test('codes: four letters that read back as the same table; junk is refused', () => {
  for (const n of [0, 1, 24, 25, 12345, T.CODES - 1]) { assert.equal(T.codeOf(n).length, 4); assert.equal(T.parseCode(T.codeOf(n)), n); }
  assert.equal(T.parseCode(` ${T.codeOf(777).toLowerCase()} `), 777);
  ['', null, 'ABC', 'BCDFG', 'AEIO', 'B!DF'].forEach((x) => assert.equal(T.parseCode(x), null));
});
test('phones with the same code see the same cards every round, whatever each player collects', () => {
  const a = T.newTable(4242), b = T.newTable(4242);
  for (let r = 1; r <= 60; r++) { E.flip(a); E.flip(b); assert.deepEqual(a.tray, b.tray); assert.equal(a.round, r); const o = E.options(a, 0); E.resolve(a, [o.length && !a.over ? o[r % o.length] : null]); E.resolve(b, [null]); }
  assert.equal(a.over, false, 'the phone never ends the game by itself');
  const c = T.newTable(4243); E.flip(c); const d = T.newTable(4242); E.flip(d); assert.notDeepEqual(c.tray, d.tray);
});
test('a phone out of step can go to any round, keeping its sheet, and stays in step afterwards', () => {
  const a = T.newTable(99), b = T.newTable(99);
  for (let r = 1; r <= 30; r++) { E.flip(a); if (r < 30) E.resolve(a, [null]); }
  E.flip(b); E.resolve(b, [b.tray[0]]); const got = [...b.players[0].sheet.got];
  T.goToRound(b, 30); assert.deepEqual(b.tray, a.tray); assert.deepEqual(b.players[0].sheet.got, got);
  E.resolve(a, [null]); E.resolve(b, [null]); assert.deepEqual(E.flip(a), E.flip(b));
  assert.throws(() => T.goToRound(b, 0));
});
test('first or later: taken lines pay less, and either can be corrected', () => {
  const S = T.newTable(5), s = S.players[0].sheet; [0, 1, 2].forEach((x) => { s.got[x] = inSpace(x)[0]; });
  T.toggleTaken(S, 0); S.tray = [inSpace(3)[0]]; S.phase = 'pick'; E.resolve(S, [inSpace(3)[0]]);
  assert.equal(s.bonus[0], 'later'); T.setClaim(S, 0, 'first'); assert.equal(E.score(s).periods, E.LINES[0].first); assert.equal(S.last.finished[0].points, E.LINES[0].first);
  assert.throws(() => T.toggleTaken(S, 0)); assert.throws(() => T.setClaim(S, 1, 'first'));
  T.toggleTaken(S, 5); assert.ok(S.done[5]); T.toggleTaken(S, 5); assert.ok(!S.done[5]);
});
test('ending: allowed while cards are up, and the result does not say solo', () => {
  const S = T.newTable(6); E.flip(S); T.endTable(S); assert.ok(S.over && S.last); assert.throws(() => E.flip(S)); assert.equal(headline(S), 'I scored -32 points.');
  assert.deepEqual(JSON.parse(JSON.stringify(S)), S, 'a saved table reads back the same');
});
