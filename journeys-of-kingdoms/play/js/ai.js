// The computer players. They see only what a person sees: the dice on the table and everyone's sheets.
// A sheet is worth its score now plus a guess at what its journeys can still earn; the best move is the one that leaves the best sheet.
import { KEYS, ROUTES } from './board-data.js';
import * as E from './engine.js';

const WAYS = [0, 0, 1, 2, 3, 4, 5, 6, 5, 4, 3, 2, 1];             // ways to roll 2..12 with two dice
const LEVEL = {                                                    // rate: how much of what lies ahead it expects to reach; noise and lapses: mistakes
  casual: { rate: 0.25, noise: 7, lapse: 0.2 },
  steady: { rate: 0.4, noise: 4, lapse: 0.04 },
  sharp:  { rate: 0.5, noise: 0, lapse: 0, endgame: true },
};
const RATE = { land: 0.5, brief: 0.6, chain: 0.65 };               // the sharp player's rate for each crossroad rule, found by trial games
const levelFor = (S, level) => (level === 'sharp' ? { ...LEVEL.sharp, rate: RATE[S.cross] } : LEVEL[level]);

export function worth(sheet, rate, S) {
  let v = E.score(sheet).total;
  for (const k of KEYS) {
    const have = E.count(sheet, k); let ahead = 0;
    if (!E.finished(sheet, k) && E.firstOpen(S, k)) v += E.FIRST_POINTS * (0.22 + 0.15 * sheet.pos[k] / (ROUTES[k].length - 1));   // a fair chance of being first there
    for (let i = sheet.pos[k] + 1; i < ROUTES[k].length; i++) if (!E.isMarked(sheet, k, i)) ahead += rate * (0.55 + 0.45 * (WAYS[ROUTES[k][i][0]] / 6));
    v += E.points(have + ahead) - E.points(have);
  }
  return v;
}

function value(S, p, sheet, L, rnd) {
  let v = worth(sheet, L.rate, S) + (rnd() - 0.5) * 2 * L.noise;
  if (L.endgame && (E.allFinished(sheet) || sheet.fails >= E.MAX_FAILS)) {   // this would end the game: good only if it wins
    const best = Math.max(...S.players.filter((_, i) => i !== p).map((q) => E.score(q.sheet).total));
    v += E.score(sheet).total > best ? 60 : -60;
  }
  return v;
}
const after = (S, sheet, m) => E.preview(S, sheet, m).sheet;
function best(options) { return options.reduce((a, b) => (b.v > a.v ? b : a)).m; }

export function pickColor(S, p, level, rnd = Math.random) {
  const L = levelFor(S, level), sheet = S.players[p].sheet, moves = E.colorMoves(sheet, S.dice);
  if (moves.length && rnd() < L.lapse) return moves[Math.floor(rnd() * moves.length)];
  const pass = E.copySheet(sheet); if (!S.marked) pass.fails++;
  return best([{ m: null, v: value(S, p, pass, L, rnd) }, ...moves.map((m) => ({ m, v: value(S, p, after(S, sheet, m), L, rnd) }))]);
}
export function pickWhite(S, p, level, rnd = Math.random) {
  const L = levelFor(S, level), sheet = S.players[p].sheet, moves = E.whiteMoves(sheet, S.dice);
  if (!moves.length) return null;
  if (rnd() < L.lapse) return moves[Math.floor(rnd() * moves.length)];
  const look = (m) => {                                            // the roller can see the colored dice too, so plans both marks together
    const s = after(S, sheet, m);
    if (p !== S.turn) return value(S, p, s, L, rnd);
    const stop = E.copySheet(s); if (!m) stop.fails++;
    return Math.max(value(S, p, stop, L, rnd), ...E.colorMoves(s, S.dice).map((c) => value(S, p, after(S, s, c), L, rnd)));
  };
  return best([null, ...moves].map((m) => ({ m, v: look(m) })));
}

// Play one whole roll for a table of computer players (tests and the simulator).
export function autoRoll(S, rnd) {
  E.roll(S, rnd);
  const picks = S.players.map((P, p) => pickWhite(S, p, P.level, rnd));
  picks.forEach((m, p) => E.white(S, p, m));
  E.color(S, pickColor(S, S.turn, S.players[S.turn].level, rnd));
}
