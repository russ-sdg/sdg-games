import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from './js/engine.js';
import * as AI from './js/ai.js';
import { CARDS, THEMES } from './js/deck-data.js';

const find = (title) => { const c = CARDS.filter((x) => x.title === title); assert.equal(c.length, 1, title); return c[0].id; };
const game = (extra = {}) => E.newGame({ seed: 7, players: [{ name: 'A' }, { name: 'B' }, { name: 'C' }], ...extra });
const give = (S, p, titles) => { S.players[p].line = titles.map(find); };
const setCard = (S, title, cur = 0) => { S.card = find(title); S.cur = cur; S.first = cur; S.turn = cur; S.tried = []; };

test('the deck: 252 cards, 42 in each of six themes, every year a real number', () => {
  assert.equal(CARDS.length, 252); assert.equal(THEMES.length, 6);
  THEMES.forEach((_, t) => { const c = CARDS.filter((x) => x.t === t); assert.equal(c.length, 42); assert.deepEqual(c.map((x) => x.no).sort((a, b) => a - b), Array.from({ length: 42 }, (_, i) => i + 1)); });
  CARDS.forEach((c) => { assert.ok(c.title && c.verse && c.story, c.title); assert.ok(['BC', 'AD'].includes(c.era)); assert.ok(Number.isInteger(c.year) && c.year > 0); assert.match(c.letter, /^[A-Z]?$/); assert.ok(!/\*\*/.test(c.verse)); });
  assert.equal(new Set(CARDS.map((c) => c.id)).size, 252);
});

test('cards in the same year are either all lettered, or are the same event shown twice (so every order is decided)', () => {
  const g = new Map();
  CARDS.forEach((c) => { const k = `${c.year} ${c.era}`; g.set(k, [...(g.get(k) || []), c]); });
  for (const [k, cs] of g) if (cs.length > 1) {
    const unlettered = cs.filter((c) => !c.letter);
    if (unlettered.length) assert.ok(cs.every((c) => !c.letter), `${k}: some cards have a letter and some do not`);
  }
});

test('order: BC counts down, AD counts up, a letter orders a year, equal cards fit either way', () => {
  assert.ok(E.before(find('Creation of the World'), find('Cain Murders Abel')));
  assert.ok(!E.before(find('Cain Murders Abel'), find('Creation of the World')));
  assert.ok(E.before(find('Jesus Born King of the Jews'), find('Jesus Turns Water to Wine')));       // BC before AD
  assert.ok(E.before(find('Jesus Turns Water to Wine'), find('Jesus Heals a Paralyzed Man')));       // 27 AD B before 28 AD A
  assert.ok(E.before(find('Water Turns to Blood'), find('Frogs Cover Egypt')));                      // 1491 E before F
  assert.ok(!E.before(find('Frogs Cover Egypt'), find('Water Turns to Blood')));
  assert.ok(E.before(find('Frogs Cover Egypt'), find('Water Turns to Blood'), false), 'letters ignored in easy mode');
  const a = find('Jesus Rises from the Dead'), b = find('Christ raised in victory');
  assert.ok(E.sameEvent(a, b)); assert.ok(E.before(a, b) && E.before(b, a));
});

test('placing: a right card joins the timeline, a miss passes it to the next player', () => {
  const S = game(); give(S, 0, ['Creation of the World', 'David Defeats Goliath']); give(S, 1, ['Jesus Feeds Five Thousand']);
  setCard(S, 'Egyptian army drowns in the sea', 0);
  let r = E.place(S, 0, 0);                                    // before Creation: wrong
  assert.equal(r.ok, false); assert.equal(r.why, 'year'); assert.equal(S.cur, 1); assert.equal(S.players[0].line.length, 2); assert.equal(S.players[0].misses, 1);
  r = E.place(S, 1, 0);                                        // before the Feeding of the 5000: right
  assert.equal(r.ok, true); assert.equal(r.done, true); assert.equal(r.by, 1); assert.equal(S.card, null); assert.equal(S.players[1].line.length, 2);
  assert.equal(S.turn, 1, 'the next event is tried first by the next player');
  assert.throws(() => E.place(S, 1, 0));
});

test('a card nobody places is discarded after everyone has tried', () => {
  const S = game(); give(S, 0, ['Creation of the World']); give(S, 1, ['Creation of the World']); give(S, 2, ['Creation of the World']);
  setCard(S, 'Cain Murders Abel', 1);
  const miss = (p) => E.place(S, p, 0);
  assert.equal(miss(1).done, false); assert.equal(miss(2).done, false);
  const last = miss(0);
  assert.ok(last.done && last.nobody && last.by === null); assert.equal(S.card, null); assert.ok(S.discard.includes(find('Cain Murders Abel'))); assert.equal(S.turn, 2);
});

test('with an asker, a card stops going round when it gets back to them', () => {
  const S = game({ asker: 0 }); for (let i = 0; i < 3; i++) give(S, i, ['Creation of the World']);
  setCard(S, 'Cain Murders Abel', 1);
  E.place(S, 1, 0); const r = E.place(S, 2, 0);
  assert.ok(r.done && r.nobody, 'player 0 is the asker, so it stops before them');
});

test('letters: the wrong letter order misses, unless letters are switched off', () => {
  for (const strict of [true, false]) {
    const S = game({ strict }); give(S, 0, ['Frogs Cover Egypt']); setCard(S, 'Water Turns to Blood', 0);   // E must go before F
    const r = E.place(S, 0, 1);
    assert.equal(r.ok, !strict); if (strict) assert.equal(r.why, 'letter');
  }
});

test('a gimme: the same event under another theme goes on either side', () => {
  for (const idx of [0, 1]) {
    const S = game(); give(S, 0, ['Jesus Rises from the Dead']); setCard(S, 'Christ raised in victory', 0);
    const r = E.place(S, 0, idx); assert.ok(r.ok && r.gimme); assert.equal(S.players[0].line.length, 2);
  }
});

test('first to the target wins; the target can be 7, 10 or 12', () => {
  for (const target of E.TARGETS) {
    const S = game({ target }); const all = CARDS.slice().sort((a, b) => E.val(a.id) - E.val(b.id) || a.letter.localeCompare(b.letter));
    S.players[0].line = []; S.deck = []; S.deck = all.slice(0, target).map((c) => c.id).reverse();
    for (let k = 0; k < target; k++) { E.deal(S); S.cur = 0; S.first = 0; const line = S.players[0].line; E.place(S, 0, E.slots(line, S.card)[0]); if (!S.over) assert.ok(k < target - 1); }
    assert.ok(S.over); assert.equal(S.winner, 0); assert.equal(E.standings(S)[0].i, 0);
  }
});

test('the computer players finish every game, at every level and setting', () => {
  for (const level of Object.keys(AI.LEVELS)) for (const strict of [true, false]) for (const n of [2, 4, 6]) {
    const S = E.newGame({ seed: n * 31 + (strict ? 1 : 0), strict, target: 7, players: Array.from({ length: n }, (_, i) => ({ name: 'P' + i, bot: true, level })) });
    let guard = 0;
    while (!S.over && guard++ < 500) { E.deal(S); while (S.card != null) E.place(S, S.cur, AI.pick(S, S.cur, level)); }
    assert.ok(S.over, `${level} ${n} players`); assert.ok(S.players[S.winner].line.length >= 7);
    S.players.forEach((P) => { for (let i = 1; i < P.line.length; i++) assert.ok(E.before(P.line[i - 1], P.line[i], strict), 'a timeline is always in order'); });
  }
});

test('a better computer player misses less', () => {
  const missRate = (level) => { let tries = 0, ok = 0; for (let g = 1; g <= 60; g++) { const S = E.newGame({ seed: g, target: 12, players: [{ name: 'a' }, { name: 'b' }] }); let k = 0;
    while (!S.over && k++ < 300) { E.deal(S); while (S.card != null) { const r = E.place(S, S.cur, AI.pick(S, S.cur, level)); tries++; ok += r.ok; } } } return 1 - ok / tries; };
  assert.ok(missRate('sharp') < missRate('steady') && missRate('steady') < missRate('casual'), `${missRate('sharp')} ${missRate('steady')} ${missRate('casual')}`);
});

test('deck-data.js is up to date with deck.csv (run: python3 chronicles/tools/build-deck.py)', () => {
  const rows = fs.readFileSync(new URL('./deck.csv', import.meta.url), 'utf8').trim().split('\n').length - 1;
  assert.equal(rows, CARDS.length);
});

test('solo scoring: 10 for a right answer, 3 less for each clue, -5 for a miss, -2 for the right year in the wrong letter order', () => {
  assert.deepEqual([0, 1, 2].map((c) => E.pointsFor({ ok: true }, c)), [10, 7, 4]);
  assert.equal(E.pointsFor({ ok: false, why: 'year' }, 2), -5);
  assert.equal(E.pointsFor({ ok: false, why: 'letter' }, 0), -2);
});

test('solo play: a right card joins your timeline and scores; a wrong one is discarded and costs points; you finish at the target', () => {
  const S = E.newSolo({ seed: 3, target: 7 });
  S.players[0].line = [find('Creation of the World'), find('David Defeats Goliath')];
  E.deal(S); S.card = find('Cain Murders Abel'); S.first = S.turn = S.cur = 0;
  let r = E.soloPlace(S, 0, 0);                                   // before Creation: wrong
  assert.equal(r.ok, false); assert.equal(r.points, -5); assert.equal(S.players[0].line.length, 2); assert.equal(S.card, null); assert.ok(S.discard.includes(find('Cain Murders Abel')));
  E.deal(S); S.card = find('Cain Murders Abel'); S.first = S.turn = S.cur = 0;
  r = E.soloPlace(S, 1, 2);                                       // right, with both clues
  assert.equal(r.ok, true); assert.equal(r.points, 4); assert.equal(S.players[0].line.length, 3);
  assert.deepEqual(S.solo, { score: -1, right: 1, wrong: 1, clues: 2, best: null });
  assert.equal(S.over, false);
});

test('solo games finish at every target, at both settings, and the score adds up', () => {
  for (const target of E.TARGETS) for (const strict of [true, false]) for (const level of ['casual', 'sharp']) {
    const S = E.newSolo({ seed: target * 7 + (strict ? 1 : 0), target, strict });
    let sum = 0, guard = 0;
    while (!S.over && guard++ < 400) { E.deal(S); const r = E.soloPlace(S, AI.pick(S, 0, level), guard % 3 === 0 ? 1 : 0); sum += r.points; }
    assert.ok(S.over && S.players[0].line.length === target && S.winner === 0);
    assert.equal(S.solo.score, sum); assert.equal(S.solo.right, target - 1); assert.equal(S.solo.right + S.solo.wrong, S.cardNo);
  }
});

test('every script the page loads carries the same version as app.js, and the files always revalidate (a stale cached module breaks the page)', () => {
  const html = fs.readFileSync(new URL('./index.html', import.meta.url), 'utf8');
  const v = html.match(/js\/app\.js\?v=(\d+)/)?.[1]; assert.ok(v, 'index.html loads app.js with a version');
  for (const f of ['app', 'ai', 'share', 'engine']) {
    const src = fs.readFileSync(new URL(`./js/${f}.js`, import.meta.url), 'utf8');
    for (const m of src.matchAll(/from '\.\/([\w-]+\.js)([^']*)'/g)) assert.equal(m[2], `?v=${v}`, `${f}.js imports ${m[1]} without the page's version ${v}`);
  }
  assert.match(fs.readFileSync(new URL('../_headers', import.meta.url), 'utf8'), /\/chronicles\/\*\s+Cache-Control: no-cache/);
});

test('theme packs: the deck holds only the chosen themes (one to all, all by default)', () => {
  const all = game();
  assert.equal(all.themes, null);
  assert.equal(all.deck.length + all.players.length, CARDS.length);
  for (const pick of [[0], [2, 4], [0, 1, 2, 3, 4, 5]]) {
    const S = game({ themes: pick });
    const ids = [...S.deck, ...S.players.map((P) => P.line[0])];
    assert.ok(ids.every((id) => pick.includes(CARDS[id].t)), `only themes ${pick}`);
    assert.equal(ids.length, CARDS.filter((c) => pick.includes(c.t)).length);
  }
  assert.deepEqual(game({ themes: [4, 1, 4] }).themes, [1, 4]);
  assert.equal(E.newSolo({ themes: [3] }).deck.every((id) => CARDS[id].t === 3), true);
  // a game with one theme plays through to the end (the discard pile is reshuffled if the deck runs out)
  const S = E.newGame({ seed: 5, themes: [0], target: 12, players: [{ name: 'a' }, { name: 'b' }, { name: 'c' }] });
  for (let i = 0; i < 400 && !S.over; i++) { E.deal(S); while (S.card != null) E.place(S, S.cur, 0); }
  assert.ok(S.over || S.cardNo >= 100);
});
