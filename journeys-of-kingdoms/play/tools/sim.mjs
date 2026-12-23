// Computer-only games, for balance questions.   node tools/sim.mjs [games=1000] [levels=sharp,sharp,sharp] [crossroads=land|brief|chain] [nobonus]
import * as E from '../js/engine.js';
import { autoRoll } from '../js/ai.js';
import { KEYS } from '../js/board-data.js';
const games = Number(process.argv[2]) || 1000, levels = (process.argv[3] || 'sharp,sharp,sharp').split(','), cross = process.argv[4] || 'land';
const rnd = E.rngFrom(42), med = (a) => a.sort((x, y) => x - y)[a.length >> 1];
const rolls = [], scores = [], ends = {}, wins = levels.map(() => 0), sums = levels.map(() => 0), by = Object.fromEntries(KEYS.map((k) => [k, 0])), fin = { ...by };
let fails = 0;
for (let g = 0; g < games; g++) {
  const S = E.newGame({ seed: g, players: levels.map((level, i) => ({ name: 'P' + i, level })), first: g % levels.length, cross, bonus: process.argv[5] !== 'nobonus' });
  while (!S.over) { autoRoll(S, rnd); if (S.rolls > 2000) throw new Error('game did not end'); }
  rolls.push(S.rolls); ends[S.endedBy] = (ends[S.endedBy] || 0) + 1;
  const st = E.standings(S), top = st.filter((r) => r.rank === 1); top.forEach((r) => { wins[r.i] += 1 / top.length; });
  st.forEach((r) => { sums[r.i] += r.total; scores.push(r.total); fails += S.players[r.i].sheet.fails; KEYS.forEach((k) => { by[k] += r.by[k]; fin[k] += E.finished(S.players[r.i].sheet, k); }); });
}
const n = games * levels.length, pc = (o) => KEYS.map((k) => `${k} ${o(k)}`).join(', ');
console.log(`${games} games, ${levels.join('/')}, crossroads: ${cross}
rolls: median ${med(rolls)}, over on the first roll ${(100 * rolls.filter((r) => r === 1).length / games).toFixed(1)}%, ${rolls[Math.floor(games * 0.05)]}-${rolls[Math.floor(games * 0.95)]} (90%); ended by ${JSON.stringify(ends)}; failures per player ${(fails / n).toFixed(2)}
wins by seat ${wins.map((w) => (100 * w / games).toFixed(0) + '%').join(' / ')}; average score ${sums.map((s) => (s / games).toFixed(1)).join(' / ')}; median ${med(scores)}
points per journey: ${pc((k) => (by[k] / n).toFixed(1))}; finished: ${pc((k) => (100 * fin[k] / n).toFixed(0) + '%')}`);
