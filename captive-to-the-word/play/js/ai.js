// Captive to the Word: the computer players. Each looks at the three cards, its own sheet, everyone's progress and which cards are still to come
// (anyone at the table could count those), and values each space it could fill.
import { CARDS } from './cards-data.js';
import { LINES, EMPTY_POINTS, linesOf, options } from './engine.js';

export const LEVELS = { casual: { noise: 6, lapse: 0.15, plan: 0 }, steady: { noise: 4, lapse: 0.03, plan: 0.3 }, sharp: { noise: 1.5, lapse: 0, plan: 1 } };
const missing = (sheet, l) => LINES[l].spaces.filter((s) => sheet.got[s] === null);

// The chance of filling each space later on, from the number of its cards still in the deck.
export function chances(S) {
  const left = Array(16).fill(0); S.deck.forEach((c) => { left[CARDS[c].space] += 1; });
  return left.map((n) => (n + 0.25) / (n + 1.5));
}
// What a line is worth to this player with these spaces missing: its bonus times the chance of getting there, and of getting there first.
function worth(S, p, l, gaps, odds, plan) {
  const L = LINES[l], reach = (list) => list.reduce((a, s) => a * odds[s], 1), mine = reach(gaps);
  let first = S.done[l] ? 0 : 1;
  if (first && plan) S.players.forEach((P, q) => { if (q !== p) { const theirs = reach(missing(P.sheet, l)); first *= (mine / (mine + theirs * 0.7)) ** plan; } });
  return (first * L.first + (1 - first) * L.later) * mine;
}
export function value(S, p, card, plan = 1, odds = chances(S)) {
  const { space } = CARDS[card], sheet = S.players[p].sheet;
  return EMPTY_POINTS * (1 - odds[space]) + linesOf(space).reduce((a, l) => { const gaps = missing(sheet, l); return a + worth(S, p, l, gaps.filter((s) => s !== space), odds, plan) - worth(S, p, l, gaps, odds, plan); }, 0);
}
export function pick(S, p, level = 'steady', rand = Math.random) {
  const k = LEVELS[level], opts = options(S, p);
  if (!opts.length || rand() < k.lapse) return null;
  const odds = chances(S);
  return opts.map((c) => ({ c, v: value(S, p, c, k.plan, odds) + rand() * k.noise })).sort((a, b) => b.v - a.v)[0].c;
}
