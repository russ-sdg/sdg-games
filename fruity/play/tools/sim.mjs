// Computer-only games: checks the rules never break and shows how long games last.   node tools/sim.mjs [games=200] [players=4] [level=steady]
import * as E from '../js/engine.js';
import * as AI from '../js/ai.js';
const games = Number(process.argv[2]) || 200, n = Number(process.argv[3]) || 4, level = process.argv[4] || 'steady';
const rnd = E.rngFrom(77);
let rounds = [], ends = {}, firstWins = Array(n).fill(0);
for (let g = 0; g < games; g++) {
  const S = E.newGame({ seed: 500 + g, players: Array.from({ length: n }, (_, i) => ({ name: 'P' + i, bot: true, level })), first: g % n });
  let guard = 0;
  while (!S.over && guard++ < 20000) {
    const ev = E.step(S);
    if (ev.t === 'need') E.choose(S, ev.p, AI.pick(S, ev.p, level, rnd));
    const cards = S.draw.length + S.discard.length + S.players.reduce((a, P) => a + P.hand.length + P.got.length, 0) + (S.inbox ? 1 : 0);
    if (cards !== 36) throw new Error('lost a card: ' + cards);
  }
  if (!S.over) throw new Error('game did not end');
  rounds.push(S.round); ends[S.endedBy] = (ends[S.endedBy] || 0) + 1;
  const w = E.standings(S)[0]; if (w.done) firstWins[w.p]++;
}
rounds.sort((a, b) => a - b);
console.log(`${games} games, ${n} ${level} players: rounds median ${rounds[rounds.length >> 1]}, max ${rounds[rounds.length - 1]}; ended ${JSON.stringify(ends)}; first to finish by seat ${firstWins.join('/')}`);
