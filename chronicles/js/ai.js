// Chronicles: the computer players. A computer player knows roughly when an event happened and puts the card where it thinks
// it goes. How wrong it can be depends on its level (in years; for AD the events are packed together so the error is a tenth).
import { val, letterOf, rnd } from './engine.js?v=20261215';

export const LEVELS = { casual: 350, steady: 110, sharp: 25 };
const gauss = (S) => Math.sqrt(-2 * Math.log(1 - rnd(S))) * Math.cos(2 * Math.PI * rnd(S));
const exact = (id) => val(id) + (letterOf(id) ? (letterOf(id).charCodeAt(0) - 64) * 0.001 : 0);   // letters are minor: they only separate a year

// Where on its timeline does player p put the card that was just read out?
export function pick(S, p, level = 'steady') {
  const line = S.players[p].line, id = S.card;
  const sd = LEVELS[level] ?? LEVELS.steady;
  const v = val(id);
  const guess = exact(id) + gauss(S) * sd * (v > 0 ? 0.1 : 1);
  let idx = 0;
  while (idx < line.length && exact(line[idx]) <= guess) idx++;
  return idx;
}
