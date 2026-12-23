// Journeys of Kingdoms rules as plain functions on JSON state (no page, no timers).
//   newGame -> roll(S) -> white(S, p, move|null) for every player -> color(S, move|null) for the roller -> next roll...
// A move is { k: kingdom, i: index along that journey }.
import { KEYS, ROUTES, ON, isCrossroad, lastOf } from './board-data.js';

export const FAIL_POINTS = 5, MAX_FAILS = 4, FIRST_POINTS = 5;
// Points for n marked spaces on a journey: 1, 3, 6, 10, 15, 21, 28, 36... (the design brief's table)
export const points = (n) => (n * (n + 1)) / 2;

export function rngFrom(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

export const newSheet = () => ({ marks: {}, pos: Object.fromEntries(KEYS.map((k) => [k, -1])), first: {}, fails: 0 });
export const copySheet = (s) => ({ marks: { ...s.marks }, pos: { ...s.pos }, first: { ...s.first }, fails: s.fails });

// How crossroads work (the brief leaves this to playtesting):
//   pass: moving past a crossroad marks it, not only landing on it.   pull: marking one advances the other journeys there.
//   chain: a journey pulled forward also marks the crossroads it jumped over, which can pull others, and so on.
export const CROSSROADS = {
  brief: { pass: true, pull: true, chain: false },      // the rule first written in the design brief
  chain: { pass: true, pull: true, chain: true },       // the brief's rule, with a chain reaction
  land:  { pass: false, pull: true, chain: false },     // only a crossroad you land on is marked (the default, chosen after the first playtest)
};
export function newGame({ seed, players, first = 0, cross = 'land', bonus = true }) {
  return { seed, rolls: 0, cross, bonus, firsts: {}, awards: [], turn: first, first, phase: 'roll', dice: null, done: [], marked: false, over: false, endedBy: null,
    players: players.map((p) => ({ ...p, sheet: newSheet() })) };
}

// A journey's last space (its star) is marked only by rolling that journey's own number: marks['*egypt'] and so on.
// The crossroad it stands on is marked separately, and marking that never finishes, moves or counts for the journey that ends there.
export const isMarked = (sheet, k, i) => !!sheet.marks[i === lastOf(k) ? `*${k}` : ROUTES[k][i][1]];

// Mark a space on a sheet. Changes the sheet; returns what happened: { marked: [place ids], pulled: [kingdoms], finished: [kingdoms] }.
export function mark(sheet, { k, i }, cross = 'land') {
  const rule = CROSSROADS[cross];
  const before = { ...sheet.pos }, marked = [], queue = [];
  const put = (id) => { if (!sheet.marks[id]) { sheet.marks[id] = true; marked.push(id); if (isCrossroad(id)) queue.push(id); } };
  const advance = (kk, to, marksPassed) => {
    const from = sheet.pos[kk]; if (to <= from) return;
    sheet.pos[kk] = to;
    if (marksPassed) for (let j = from + 1; j < to; j++) if (isCrossroad(ROUTES[kk][j][1])) put(ROUTES[kk][j][1]);
  };
  advance(k, i, rule.pass);
  put(ROUTES[k][i][1]);
  if (i === lastOf(k)) { sheet.marks[`*${k}`] = true; if (!marked.includes(ROUTES[k][i][1])) marked.push(ROUTES[k][i][1]); }
  while (rule.pull && queue.length) { const id = queue.shift(); for (const kk of Object.keys(ON[id])) if (ON[id][kk] !== lastOf(kk)) advance(kk, ON[id][kk], rule.chain); }
  return { marked, pulled: KEYS.filter((kk) => kk !== k && sheet.pos[kk] > before[kk]), finished: KEYS.filter((kk) => sheet.pos[kk] === lastOf(kk) && before[kk] < lastOf(kk)) };
}

// The first player to complete a journey earns FIRST_POINTS (setup option). Players who complete it on the same white dice all earn it;
// a later finish, even with the colored die of the same roll, does not. S.firsts = { kingdom: [players] }; S.awards = the latest ones.
export const firstOpen = (S, k) => S.bonus && !S.firsts[k];
function award(S) {
  S.awards = KEYS.filter((k) => firstOpen(S, k)).map((k) => ({ k, who: S.players.flatMap((P, p) => (finished(P.sheet, k) ? [p] : [])) })).filter((a) => a.who.length);
  S.awards.forEach(({ k, who }) => { S.firsts[k] = who; who.forEach((p) => { S.players[p].sheet.first[k] = true; }); });
}
// What a move would do, without doing it: { sheet, result }, counting any first-to-finish bonus it would earn.
export function preview(S, from, m) {
  const sheet = copySheet(from), result = m ? mark(sheet, m, S.cross) : { marked: [], pulled: [], finished: [] };
  result.finished.forEach((k) => { if (firstOpen(S, k)) sheet.first[k] = true; });
  return { sheet, result };
}

export const finished = (sheet, k) => sheet.pos[k] === lastOf(k);
export const allFinished = (sheet) => KEYS.every((k) => finished(sheet, k));
export const count = (sheet, k) => ROUTES[k].filter((_, i) => isMarked(sheet, k, i)).length;
export function score(sheet) {
  const by = Object.fromEntries(KEYS.map((k) => [k, points(count(sheet, k))]));
  const first = FIRST_POINTS * KEYS.filter((k) => sheet.first[k]).length, fails = -FAIL_POINTS * sheet.fails;
  return { by, first, fails, total: KEYS.reduce((a, k) => a + by[k], 0) + first + fails };
}

// The space with number n on journey k, if it is still ahead on this sheet.
export function moveFor(sheet, k, n) {
  const i = ROUTES[k].findIndex(([m]) => m === n);
  return i > sheet.pos[k] && !isMarked(sheet, k, i) ? { k, i } : null;
}
export const whiteMoves = (sheet, dice) => KEYS.map((k) => moveFor(sheet, k, dice.w[0] + dice.w[1])).filter(Boolean);
export function colorMoves(sheet, dice) {
  return KEYS.flatMap((k) => [...new Set(dice.w)].map((w) => moveFor(sheet, k, w + dice[k])).filter(Boolean));
}
const same = (a, b) => a.k === b.k && a.i === b.i;

export function roll(S, rnd) {
  if (S.phase !== 'roll') throw new Error('not time to roll');
  const r = rnd || rngFrom(S.seed + S.rolls * 7919), d = () => 1 + Math.floor(r() * 6);
  S.dice = { w: [d(), d()] }; KEYS.forEach((k) => { S.dice[k] = d(); });
  S.rolls++; S.phase = 'white'; S.done = []; S.marked = false;
  return S.dice;
}

// Every player, in any order: use the two white dice on any one journey, or pass (null).
export function white(S, p, move) {
  if (S.phase !== 'white' || S.done.includes(p)) throw new Error('not time for the white dice');
  const sheet = S.players[p].sheet; let r = null;
  if (move) {
    if (!whiteMoves(sheet, S.dice).some((m) => same(m, move))) throw new Error('not a legal white move');
    r = mark(sheet, move, S.cross); if (p === S.turn) S.marked = true;
  }
  S.done.push(p);
  if (S.done.length === S.players.length) { award(S); S.phase = 'color'; }
  return r;
}

// Only the roller, afterwards: one white die plus one colored die on that color's journey, or pass (null).
// The roll is always played out before the game can end. A roller who marked nothing takes a failure.
export function color(S, move) {
  if (S.phase !== 'color') throw new Error('not time for a colored die');
  const P = S.players[S.turn]; let r = null, failed = false;
  if (move) {
    if (!colorMoves(P.sheet, S.dice).some((m) => same(m, move))) throw new Error('not a legal colored move');
    r = mark(P.sheet, move, S.cross); S.marked = true;
  }
  award(S);
  if (!S.marked) { P.sheet.fails++; failed = true; }
  const journeys = S.players.findIndex((q) => allFinished(q.sheet)), fails = S.players.findIndex((q) => q.sheet.fails >= MAX_FAILS);
  if (journeys >= 0 || fails >= 0) { S.over = true; S.phase = 'over'; S.endedBy = journeys >= 0 ? 'journeys' : 'fails'; S.endedWho = journeys >= 0 ? journeys : fails; }
  else { S.turn = (S.turn + 1) % S.players.length; S.phase = 'roll'; }
  return { result: r, failed };
}

// Best score first; equal scores share a place.
export function standings(S) {
  const rows = S.players.map((P, i) => ({ i, name: P.name, ...score(P.sheet) })).sort((a, b) => b.total - a.total);
  rows.forEach((r) => { r.rank = 1 + rows.filter((q) => q.total > r.total).length; });
  return rows;
}
