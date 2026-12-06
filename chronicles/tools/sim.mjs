// Plays computer-only games: node tools/sim.mjs [games] [players] [level] [target] [strict 1|0]
import * as E from '../js/engine.js';
import * as AI from '../js/ai.js';
const [games = 200, n = 4, level = 'steady', target = 10, strict = 1] = process.argv.slice(2);
let turns = 0, wins = Array(Number(n)).fill(0), cards = 0, longest = 0;
for (let g = 1; g <= Number(games); g++) {
  const S = E.newGame({ seed: g, target: Number(target), strict: Number(strict) === 1, players: Array.from({ length: Number(n) }, (_, i) => ({ name: 'P' + i, bot: true, level })) });
  let guard = 0;
  while (!S.over && guard++ < 5000) { E.deal(S); cards++; while (S.card != null) E.place(S, S.cur, AI.pick(S, S.cur, level)); }
  if (!S.over) throw new Error('game ' + g + ' did not finish');
  wins[S.winner]++; longest = Math.max(longest, S.cardNo);
}
console.log({ games: Number(games), level, target: Number(target), avgCardsRead: (cards / Number(games)).toFixed(1), longest, winsBySeat: wins });
