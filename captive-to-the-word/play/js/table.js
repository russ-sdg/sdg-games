// Captive to the Word, same room with your own phones. There is no server: the table code is the shuffle, so every phone with the same code
// deals the same cards. Each phone keeps only its owner's sheet; players say out loud when they finish a row or column.
import * as E from './engine.js';

const LETTERS = 'BCDFGHJKMNPQRTVWXY2346789', LEN = 4;           // no vowels or look-alikes, so codes are easy to read out and never spell a word
export const CODES = LETTERS.length ** LEN;
export function codeOf(seed) { let s = '', n = seed; for (let i = 0; i < LEN; i++) { s = LETTERS[n % LETTERS.length] + s; n = Math.floor(n / LETTERS.length); } return s; }
export function parseCode(text) {
  const t = String(text || '').toUpperCase().replace(/[\s-]/g, '');
  if (t.length !== LEN || [...t].some((c) => !LETTERS.includes(c))) return null;
  return [...t].reduce((n, c) => n * LETTERS.length + LETTERS.indexOf(c), 0);
}
export const newTable = (seed) => ({ ...E.newGame({ seed, players: [{ name: 'You' }] }), table: true, seed });

// Put this phone on a given round, to get back in step with the others. The sheet is left alone.
export function goToRound(S, round) {
  if (S.over || !Number.isInteger(round) || round < 1 || round > 200) throw new Error('bad round');
  const G = newTable(S.seed);
  while (G.round < round) { if (G.phase === 'pick') E.resolve(G, [null]); E.flip(G); }
  Object.assign(S, { rand: G.rand, deck: G.deck, discard: G.discard, tray: G.tray, round: G.round, phase: G.phase, last: null });
}
// Another player says they have finished a line (or take that back). Your own finished lines are changed with setClaim.
export function toggleTaken(S, line) { if (S.players[0].sheet.bonus[line]) throw new Error('you finished this line'); if (S.done[line]) delete S.done[line]; else S.done[line] = true; }
export function setClaim(S, line, how) { if (!S.players[0].sheet.bonus[line] || !['first', 'later'].includes(how)) throw new Error('bad claim'); S.players[0].sheet.bonus[line] = how; if (S.last) S.last.finished.forEach((f) => { if (f.line === line) Object.assign(f, { how, points: E.LINES[line][how] }); }); }
export function endTable(S) { if (S.phase === 'pick') E.resolve(S, [null]); S.over = true; S.phase = 'over'; S.endedBy = 'table'; }
