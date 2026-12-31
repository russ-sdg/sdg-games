// Captive to the Word: the rules, as plain functions on a plain state object (no page, no network). Every player uses the same three cards each round.
import { PERIODS, CATEGORIES, CARDS, SPACES } from './cards-data.js';

export const FLIP = 3, EMPTY_POINTS = 2, SOLO_ROUNDS = 16;
// The eight lines that earn a bonus: rows (periods) 0-3, then columns (categories) 4-7.
export const LINES = [
  ...PERIODS.map((p, r) => ({ ...p, kind: 'period', spaces: [0, 1, 2, 3].map((c) => r * 4 + c) })),
  ...CATEGORIES.map((c, i) => ({ ...c, kind: 'category', spaces: [0, 1, 2, 3].map((r) => r * 4 + i) })),
];
export const linesOf = (space) => [Math.floor(space / 4), 4 + (space % 4)];

function random(S) {                                        // mulberry32, with its state kept in the game
  S.rand = (S.rand + 0x6d2b79f5) >>> 0;
  let t = S.rand; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
function shuffle(S, list) { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(random(S) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

export const newSheet = () => ({ got: Array(SPACES).fill(null), bonus: {} });      // got: the card circled in each space; bonus: line -> 'first' | 'later'
export function newGame({ seed = 1, players }) {
  const S = { rand: seed >>> 0, players: players.map((p) => ({ ...p, sheet: newSheet() })), deck: [], discard: [], tray: [], round: 0, phase: 'flip', done: {}, over: false, last: null };
  S.deck = shuffle(S, CARDS.map((_, i) => i));
  return S;
}

// Turn up the next three cards. If too few are left, the used cards are shuffled in underneath.
export function flip(S) {
  if (S.over || S.phase !== 'flip') throw new Error('not time to flip');
  if (S.deck.length < FLIP) { S.deck.push(...shuffle(S, S.discard)); S.discard = []; }
  S.tray = S.deck.splice(0, FLIP); S.round += 1; S.phase = 'pick'; S.last = null;
  return S.tray;
}
export const canTake = (sheet, card) => sheet.got[CARDS[card].space] === null;
export const options = (S, p) => S.tray.filter((c) => canTake(S.players[p].sheet, c));
export const complete = (sheet, line) => LINES[line].spaces.every((s) => sheet.got[s] !== null);
export const empties = (sheet) => sheet.got.filter((c) => c === null).length;

// Everyone's choice at once: a card number, or null to pass. A line finished by several players in the same round is "first" for all of them.
export function resolve(S, picks) {
  if (S.phase !== 'pick') throw new Error('nothing to choose from');
  picks.forEach((c, p) => { if (c !== null && !(S.tray.includes(c) && canTake(S.players[p].sheet, c))) throw new Error('that card cannot be taken'); });
  const finished = [];
  picks.forEach((c, p) => {
    if (c === null) return;
    const s = S.players[p].sheet; s.got[CARDS[c].space] = c;
    linesOf(CARDS[c].space).forEach((l) => { if (complete(s, l)) { s.bonus[l] = S.done[l] ? 'later' : 'first'; finished.push({ p, line: l, how: s.bonus[l], points: LINES[l][s.bonus[l]] }); } });
  });
  finished.forEach((f) => { S.done[f.line] = true; });
  S.discard.push(...S.tray); S.phase = 'flip'; S.last = { picks: [...picks], finished };
  if (S.table) return S.last;                              // same room, own phones: the players say when it is over
  if (S.players.some((P) => empties(P.sheet) === 0)) { S.over = true; S.endedBy = 'complete'; }
  else if (S.players.length === 1 && S.round >= SOLO_ROUNDS) { S.over = true; S.endedBy = 'rounds'; }
  if (S.over) S.phase = 'over';
  return S.last;
}

export function score(sheet) {
  const bonus = LINES.map((L, l) => (sheet.bonus[l] ? L[sheet.bonus[l]] : 0)), empty = empties(sheet);
  const sum = (a) => a.reduce((x, y) => x + y, 0);
  return { bonus, periods: sum(bonus.slice(0, 4)), categories: sum(bonus.slice(4)), empty, lost: empty * EMPTY_POINTS, total: sum(bonus) - empty * EMPTY_POINTS };
}
// Best first. Ties go to the player with more "first" bonuses; if still level they share the place.
export function standings(S) {
  const rows = S.players.map((P, i) => ({ i, name: P.name, ...score(P.sheet), firsts: Object.values(P.sheet.bonus).filter((h) => h === 'first').length }));
  const cmp = (a, b) => b.total - a.total || b.firsts - a.firsts;
  rows.sort((a, b) => cmp(a, b) || a.i - b.i);
  rows.forEach((r, n) => { r.rank = n && cmp(rows[n - 1], r) === 0 ? rows[n - 1].rank : n + 1; });
  return rows;
}
