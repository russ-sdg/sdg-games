// Plays many games between computer players and prints how long they last and how the points fall.   node tools/sim.mjs [games]
import * as E from '../js/engine.js';
import { pick } from '../js/ai.js';
const N = Number(process.argv[2]) || 3000;
function run(levels) {
  const win = levels.map(() => 0), r = { rounds: [], win: [], lose: [], empty: [], ties: 0, firsts: 0, bon: 0 };
  for (let g = 0; g < N; g++) {
    const S = E.newGame({ seed: g + 1, players: levels.map((l, i) => ({ name: l + i })) });
    while (!S.over) { E.flip(S); E.resolve(S, levels.map((l, p) => pick(S, p, l))); }
    const st = E.standings(S), w = st.filter((x) => x.rank === 1);
    w.forEach((x) => { win[x.i] += 1 / w.length; }); if (w.length > 1) r.ties++;
    r.rounds.push(S.round); r.win.push(st[0].total); r.lose.push(st.at(-1).total); st.slice(1).forEach((x) => r.empty.push(x.empty));
    S.players.forEach((P) => Object.values(P.sheet.bonus).forEach((h) => { r.bon++; if (h === 'first') r.firsts++; }));
  }
  const q = (a, f) => a.sort((x, y) => x - y)[Math.floor(a.length * f)];
  console.log(levels.join(' v ').padEnd(38), 'wins', win.map((x) => `${Math.round(100 * x / N)}%`).join(' '), `| rounds ${q(r.rounds, .1)}/${q(r.rounds, .5)}/${q(r.rounds, .9)} | winner ${q(r.win, .5)}, last ${q(r.lose, .5)}`, r.empty.length ? `| others' empty ${q(r.empty, .5)}` : '', `| shared wins ${Math.round(100 * r.ties / N)}% | first share ${Math.round(100 * r.firsts / r.bon)}%`);
}
[['sharp'], ['sharp', 'sharp'], ['sharp', 'sharp', 'sharp'], ['sharp', 'sharp', 'sharp', 'sharp', 'sharp'], ['sharp', 'steady', 'casual'], ['steady', 'steady', 'steady'], ['sharp', 'casual']].forEach(run);
