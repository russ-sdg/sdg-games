// Computer-only games on a virtual clock, to check the rules never break and to see how long hands take.
//   node tools/sim.mjs [games=40] [players=3] [level=steady]
import * as E from '../js/engine.js';
import * as AI from '../js/ai.js';
import { DECKS } from '../js/verses.js';

const games = Number(process.argv[2]) || 40, n = Number(process.argv[3]) || 3, level = process.argv[4] || 'steady';
const levels = level === 'mix' ? ['casual', 'steady', 'sharp', 'steady'] : Array(n).fill(level);
let timeouts = 0, hands = 0, totalSec = 0, deadlocks = 0, wins = Array(n).fill(0), maxSec = 0, shifts = 0;
const rnd = E.rngFrom(12345);
for (let g = 0; g < games; g++) {
  const S = E.newMatch({ seed: 1000 + g, players: Array.from({ length: n }, (_, i) => ({ name: DECKS[i].writer, deck: DECKS[i].id, bot: true, level: levels[i] })), goal: 40 });
  while (!S.over && S.hand < 60) {
    const mem = S.players.map(() => ({}));
    const next = S.players.map((p, i) => AI.pause(p.level, null, rnd) * rnd());
    let t = 0;
    while (!S.H.over && t < 3600e3) {
      const p = next.indexOf(Math.min(...next)); t = next[p];
      const a = AI.choose(S, p, S.players[p].level, rnd, mem[p]);
      const r = AI.act(S, p, a, mem[p]);
      if (r.stuck === 'shifted') shifts++;
      next[p] = t + AI.pause(S.players[p].level, a, rnd);
      check(S);
    }
    hands++; totalSec += t / 1000; maxSec = Math.max(maxSec, t / 1000); if (!S.H.over) { timeouts++; E.endHand(S, -1); } else if (S.H.result.deadlock) deadlocks++;
    if (!S.over) E.dealHand(S);
  }
  if (S.over) S.winners.forEach((w) => wins[w]++);
}
function check(S) {
  S.H.p.forEach((q, i) => {
    const total = q.store.length + q.work.reduce((a, w) => a + w.length, 0) + q.deck.length + q.pile.length + q.played;
    if (total !== E.DECK_SIZE) throw new Error(`player ${i} has ${total} cards`);
  });
}
console.log(`${games} games, ${n} ${level} players: ${hands} hands (${(hands / games).toFixed(1)} per game), avg hand ${(totalSec / hands).toFixed(0)}s, longest ${maxSec.toFixed(0)}s, ${deadlocks} deadlocked, ${timeouts} timed out, ${shifts} search shifts; wins by seat ${wins.join(' / ')}`);
