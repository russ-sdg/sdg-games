// The computer players. They play in real time, like the people at the table: each "tick" they make ONE move (or flip their
// Search cards), and only use what a person could see (their own piles and the Foundation). Three levels:
//   casual  overlooks plays now and then, and is slow
//   steady  takes nearly every play it sees, best first
//   sharp   takes every play, and is quick
import * as E from './engine.js';

export const LEVELS = {
  casual: { miss: 0.3, ms: 5200 },
  steady: { miss: 0.06, ms: 3200 },
  sharp: { miss: 0, ms: 2000 },
};

// How much each kind of move is worth (higher goes first).
function weight(m) {
  if (m.t === 'found') return m.src.z === 'store' ? 1000 : m.src.z === 'work' ? (m.frees ? 930 : 900) : 850;
  if (m.src.z === 'store') return 800 + (m.onto ? 20 : 0);
  if (m.src.z === 'search') return 600 + (m.onto ? 20 : 0);
  return m.empties ? 400 : 700;                      // moving a Work stack: only listed when it empties a pile or shows a card that can go up
}

// Choose what player p does next: a move from E.listMoves, or { t: 'flip' }.
export function choose(S, p, level, rnd = Math.random, memory = {}) {
  const L = LEVELS[level] || LEVELS.steady;
  let moves = E.listMoves(S, p);
  // Don't undo the last tidy-up (it would go back and forth for ever).
  if (memory.last) moves = moves.filter((m) => !(m.t === 'work' && m.src.z === 'work' && memory.last === `${m.dst}<${m.src.i}`));
  if (!moves.length) return { t: 'flip' };
  if (rnd() < L.miss) return rnd() < 0.5 ? { t: 'flip' } : moves[Math.floor(rnd() * moves.length)];
  let best = null, bw = -1;
  for (const m of moves) { const w = weight(m) + rnd() * 5; if (w > bw) { bw = w; best = m; } }
  return best;
}

// Do it. Returns the engine's result (with .ok), and remembers a Work-to-Work tidy-up so it is not immediately undone.
export function act(S, p, a, memory = {}) {
  memory.last = null;
  if (a.t === 'flip') return E.flipSearch(S, p);
  if (a.t === 'found') return E.playFoundation(S, p, a.src);
  const r = E.moveWork(S, p, a.src, a.dst);
  if (r.ok && a.src.z === 'work') memory.last = `${a.src.i}<${a.dst}`;
  return r;
}

// How long a computer player waits before its next move (ms): a little different each time, and flips are quicker than plays.
export function pause(level, a, rnd = Math.random) {
  const L = LEVELS[level] || LEVELS.steady;
  return L.ms * (a && a.t === 'flip' ? 0.55 : 1) * (0.65 + rnd() * 0.7);
}
