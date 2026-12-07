import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from './js/engine.js';
import * as AI from './js/ai.js';
import { headline, shareMessage, result, ORD, SHARE_URL } from './js/share.js';

function finished(seed, n = 3) {
  const S = E.newGame({ seed, target: 7, players: Array.from({ length: n }, (_, i) => ({ name: i ? 'Bot' + i : 'You', bot: true, level: 'steady' })) });
  while (!S.over) { E.deal(S); while (S.card != null) E.place(S, S.cur, AI.pick(S, S.cur, 'steady')); }
  return S;
}
test('ordinals', () => { assert.deepEqual([1, 2, 3, 4, 11, 12, 13, 21, 22].map(ORD), ['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd']); });
test('the share text says how you did, and has the link once', () => {
  let won = 0, lost = 0;
  for (let s = 1; s <= 40; s++) {
    const S = finished(s), r = result(S);
    assert.equal(r.rows.length, 3); assert.equal(r.rows[0].i, S.winner); assert.deepEqual(r.rows.map((x) => x.rank), [1, 2, 3]);
    const h = headline(S), m = shareMessage(S);
    if (r.won) { won++; assert.match(h, /^I built a 7-card Bible timeline first!$/); } else { lost++; assert.match(h, new RegExp(`^I built ${r.cards} of 7 cards and finished ${ORD(r.place)} of 3\\.$`)); }
    assert.ok(m.includes(h) && m.includes('2 computer players')); assert.equal(m.split(SHARE_URL).length, 2);
  }
  assert.ok(won && lost, 'seen both outcomes');
});
test('everything the share picture and social preview use exists', () => {
  for (const f of ['../assets/chronicles/web/parchment.webp', '../assets/chronicles/web/back-320.webp', '../assets/chronicles/chronicles-share.jpg']) assert.ok(fs.existsSync(new URL(f, import.meta.url)), f);
  assert.match(fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8'), /chronicles-share\.jpg/);
});

test('a solo result is described by its score', () => {
  const S = E.newSolo({ seed: 4, target: 7 });
  let g = 0; while (!S.over && g++ < 300) { E.deal(S); E.soloPlace(S, AI.pick(S, 0, 'steady'), 0); }
  assert.ok(S.over);
  assert.equal(headline(S), `I scored ${S.solo.score} points building a 7-card Bible timeline!`);
  const m = shareMessage(S); assert.ok(m.includes('played solo') && m.includes(String(S.solo.score))); assert.equal(m.split(SHARE_URL).length, 2);
});
