import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import * as E from './js/engine.js';
import * as AI from './js/ai.js';
import { KEYS, KINGDOMS, ROUTES, PLACES, ON, isCrossroad } from './js/board-data.js';

const at = (k, id) => ({ k, i: ON[id][k] });
const game = (cross = 'brief', n = 2) => E.newGame({ seed: 1, cross, players: Array.from({ length: n }, (_, i) => ({ name: 'P' + i, level: 'steady' })) });
const setDice = (S, w, c) => { E.roll(S); S.dice = { w, egypt: c[0], assyria: c[1], babylon: c[2], persia: c[3] }; };

test('the board: numbers run one way without repeats, every place is drawn, crossroads have a spot for each number', () => {
  for (const k of KEYS) ROUTES[k].forEach(([n], i) => { if (i) assert.equal(n - ROUTES[k][i - 1][0], KINGDOMS[k].dir === 'up' ? 1 : -1); });
  assert.deepEqual(Object.keys(ON).sort(), Object.keys(PLACES).sort());
  const cr = Object.keys(ON).filter(isCrossroad);
  assert.deepEqual(cr.sort(), ['babylon', 'carchemish', 'jerusalem', 'nineveh', 'syria']);
  cr.forEach((id) => assert.deepEqual(Object.keys(PLACES[id].at).sort(), Object.keys(ON[id]).sort()));
  assert.ok(fs.existsSync(new URL('./assets/basemap.webp', import.meta.url)));
});

test('scoring table', () => assert.deepEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 12].map(E.points), [0, 1, 3, 6, 10, 15, 21, 28, 36, 78]));

test('spaces can be skipped but never gone back to', () => {
  const s = E.newSheet(); E.mark(s, at('persia', 'media'));
  assert.equal(E.moveFor(s, 'persia', 4), null); assert.equal(E.moveFor(s, 'persia', 5), null);
  assert.deepEqual(E.moveFor(s, 'persia', 6), at('persia', 'tigris'));
  assert.equal(E.moveFor(s, 'persia', 12), null);
  assert.equal(E.count(s, 'persia'), 1);
});

test('landing on a crossroad counts for every journey there and moves the others up, never back', () => {
  for (const cross of ['brief', 'land', 'chain']) {
    const s = E.newSheet(); E.mark(s, at('babylon', 'babylon'), cross);
    assert.equal(s.pos.persia, ON.babylon.persia); assert.equal(E.count(s, 'persia'), 1); assert.equal(E.count(s, 'babylon'), 1);
  }
  const s = E.newSheet(); E.mark(s, at('assyria', 'samaria'), 'land');
  E.mark(s, at('egypt', 'carchemish'), 'land');
  assert.equal(s.pos.assyria, ON.samaria.assyria);
  assert.equal(E.count(s, 'assyria'), 2);                       // Carchemish still counts for Assyria
});

test('passing a crossroad: marked by the brief, skipped by "landed on"', () => {
  const a = E.newSheet(); assert.deepEqual(E.mark(a, at('babylon', 'riblah'), 'brief').marked.sort(), ['babylon', 'carchemish', 'nineveh', 'riblah']);
  const b = E.newSheet(); assert.deepEqual(E.mark(b, at('babylon', 'riblah'), 'land').marked, ['riblah']);
});

test('one step or a chain reaction', () => {
  const a = E.newSheet(); E.mark(a, at('egypt', 'jerusalem'), 'brief');
  assert.deepEqual(Object.keys(a.marks), ['jerusalem']); assert.equal(a.pos.egypt, ON.jerusalem.egypt);
  const b = E.newSheet(); E.mark(b, at('egypt', 'jerusalem'), 'chain');
  assert.ok(b.marks.carchemish && b.marks.nineveh && b.marks.babylon); assert.ok(!E.finished(b, 'egypt'));
});

test('a star is marked only by its own number, whatever the crossroad rule', () => {
  for (const cross of Object.keys(E.CROSSROADS)) {
    const s = E.newSheet(); E.mark(s, at('assyria', 'thebes'), cross); assert.deepEqual(KEYS.filter((k) => E.finished(s, k)), ['assyria']);
  }
  const s = E.newSheet(); E.mark(s, at('egypt', 'jerusalem'), 'land');
  assert.equal(s.pos.persia, -1); assert.equal(E.count(s, 'persia'), 0); assert.equal(E.count(s, 'assyria'), 1);   // Persia neither moves nor scores
  assert.deepEqual(E.moveFor(s, 'persia', 10), at('persia', 'jerusalem'));                                          // and its star is still open
  const r = E.mark(s, at('persia', 'jerusalem'), 'land');
  assert.deepEqual(r.finished, ['persia']); assert.deepEqual(r.marked, ['jerusalem']);
  assert.equal(E.count(s, 'persia'), 1); assert.equal(E.count(s, 'egypt'), 1); assert.ok(!E.finished(s, 'babylon'));
});

test('finishing on a crossroad still marks it for the journeys passing through', () => {
  const s = E.newSheet(); E.mark(s, at('egypt', 'carchemish'), 'land');
  assert.equal(s.pos.assyria, ON.carchemish.assyria); assert.equal(s.pos.babylon, ON.carchemish.babylon); assert.equal(E.count(s, 'babylon'), 1);
});

test('a roll: everyone may use the white dice, then only the roller a white and a colored die', () => {
  const S = game('land'); setDice(S, [2, 3], [2, 6, 1, 1]);
  assert.deepEqual(E.whiteMoves(S.players[0].sheet, S.dice).map((m) => m.k), KEYS);
  assert.throws(() => E.color(S, null));
  E.white(S, 1, at('egypt', 'goshen')); E.white(S, 0, at('egypt', 'goshen'));
  assert.throws(() => E.white(S, 0, null));
  const c = E.colorMoves(S.players[0].sheet, S.dice);
  assert.deepEqual(c, [at('assyria', 'damascus'), at('assyria', 'carchemish'), at('babylon', 'jerusalem'), at('persia', 'persia-home'), at('persia', 'susa')]);   // Egypt 4 and 5 are behind
  assert.throws(() => E.color(S, at('persia', 'media')));
  assert.equal(E.color(S, at('persia', 'susa')).failed, false);
  assert.equal(S.turn, 1); assert.equal(S.phase, 'roll');
});

test('only the roller fails for marking nothing, and four failures end the game', () => {
  const S = game();
  for (let r = 0; r < 7; r++) { assert.equal(S.over, false); E.roll(S); E.white(S, 0, null); E.white(S, 1, null); assert.equal(E.color(S, null).failed, true); }
  assert.deepEqual(S.players.map((P) => P.sheet.fails), [4, 3]); assert.equal(S.over, true); assert.equal(S.endedBy, 'fails');
  assert.deepEqual(E.standings(S).map((r) => [r.i, r.total, r.rank]), [[1, -15, 1], [0, -20, 2]]);
});

test('completing all four journeys ends the game once the roll is played out', () => {
  const S = game(); setDice(S, [2, 2], [6, 6, 6, 6]); const sheet = S.players[1].sheet;
  E.mark(sheet, at('egypt', 'carchemish'), S.cross); E.mark(sheet, at('persia', 'jerusalem'), S.cross); E.mark(sheet, at('babylon', 'jerusalem'), S.cross);
  E.white(S, 0, null); E.white(S, 1, at('assyria', 'thebes')); assert.equal(S.over, false);
  E.color(S, E.colorMoves(S.players[0].sheet, S.dice)[0]); assert.equal(S.over, true); assert.equal(S.endedWho, 1);
});

for (const cross of Object.keys(E.CROSSROADS)) test(`computer games always finish and sheets stay consistent: ${cross}`, () => {
  const rnd = E.rngFrom(9);
  for (let g = 0; g < 60; g++) {
    const S = E.newGame({ seed: g, cross, first: g % 4, players: ['casual', 'steady', 'sharp', 'steady'].map((level) => ({ name: level, level })) });
    while (!S.over) {
      const before = S.players.map((P) => ({ ...P.sheet.pos })); AI.autoRoll(S, rnd); assert.ok(S.rolls < 500);
      S.players.forEach((P, p) => KEYS.forEach((k) => { assert.ok(P.sheet.pos[k] >= before[p][k]); ROUTES[k].forEach((_, i) => { if (E.isMarked(P.sheet, k, i)) assert.ok(P.sheet.pos[k] >= i); }); }));
    }
  }
});

test('better computer players win more', () => {
  for (const cross of ['brief', 'land']) {
    const rnd = E.rngFrom(3), wins = [0, 0, 0], levels = ['casual', 'steady', 'sharp'];
    for (let g = 0; g < 400; g++) { const S = E.newGame({ seed: g, cross, first: g % 3, players: levels.map((level) => ({ name: level, level })) }); while (!S.over) AI.autoRoll(S, rnd); E.standings(S).filter((r) => r.rank === 1).forEach((r) => { wins[r.i]++; }); }
    assert.ok(wins[2] > wins[1] && wins[1] > wins[0], `${cross}: ${wins}`);
  }
});

test('first to complete a journey earns 5: shared on the same white dice, too late afterwards, and optional', () => {
  const start = (bonus) => { const S = E.newGame({ seed: 1, bonus, players: ['a', 'b', 'c'].map((name) => ({ name })) }); setDice(S, [2, 2], [1, 2, 1, 1]); return S; };
  const S = start(true), thebes = at('assyria', 'thebes');
  assert.equal(E.score(E.preview(S, S.players[1].sheet, thebes).sheet).total, 6); assert.equal(S.players[1].sheet.pos.assyria, -1);   // looking changes nothing
  E.white(S, 1, thebes); E.white(S, 2, thebes); E.white(S, 0, null);
  assert.deepEqual(S.awards, [{ k: 'assyria', who: [1, 2] }]);
  E.color(S, thebes); assert.deepEqual(S.awards, []);                             // the roller gets there with a colored die: too late
  assert.deepEqual(S.players.map((P) => E.score(P.sheet).first), [0, 5, 5]); assert.deepEqual(S.players.map((P) => E.score(P.sheet).total), [1, 6, 6]);
  const N = start(false); E.white(N, 1, thebes); E.white(N, 0, null); E.white(N, 2, null); assert.equal(E.score(N.players[1].sheet).total, 1);
});
