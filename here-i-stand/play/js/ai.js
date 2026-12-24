// Here I Stand: the computer players. Each looks at the three cards, its own sheet and everyone's progress, and values each space it could fill.
import { CARDS } from './cards-data.js';
import { LINES, EMPTY_POINTS, linesOf, options } from './engine.js';

export const LEVELS = { casual: { noise: 6, lapse: 0.15, plan: 0 }, steady: { noise: 4, lapse: 0.03, plan: 0.3 }, sharp: { noise: 0.7, lapse: 0, plan: 1 } };
const missing = (sheet, l) => LINES[l].spaces.filter((s) => sheet.got[s] === null).length;

// What a line is worth now, with n spaces missing: its bonus times the chance of getting there, and of getting there first.
function worth(S, p, l, n, plan) {
  const L = LINES[l];
  let first = S.done[l] ? 0 : 1;
  if (first && plan) S.players.forEach((P, q) => { if (q !== p) first *= 1 / (1 + Math.exp(-1.3 * (missing(P.sheet, l) - n + 0.6))) ** plan; });
  return (first * L.first + (1 - first) * L.later) * [1, 0.62, 0.36, 0.2, 0.1][n];
}
export function value(S, p, card, plan = 1) {
  const { space } = CARDS[card], sheet = S.players[p].sheet;
  return EMPTY_POINTS * 0.4 + linesOf(space).reduce((a, l) => { const n = missing(sheet, l); return a + worth(S, p, l, n - 1, plan) - worth(S, p, l, n, plan); }, 0);
}
export function pick(S, p, level = 'steady', rand = Math.random) {
  const k = LEVELS[level], opts = options(S, p);
  if (!opts.length || rand() < k.lapse) return null;
  return opts.map((c) => ({ c, v: value(S, p, c, k.plan) + rand() * k.noise })).sort((a, b) => b.v - a.v)[0].c;
}
