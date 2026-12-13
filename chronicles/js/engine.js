// Chronicles: the rules, as plain functions on plain JSON state (no screen, no clock).
//
// Every player builds a timeline in front of them and starts with one card on it. A card is read out (its event and Bible
// verse, not its year) and the player whose turn it is decides where it goes on their own timeline. Right: it joins their
// timeline. Wrong: the next player tries it on their own timeline, and so on round the table. The first to `target` cards wins.
//
// Order: BC years count down to AD years count up. Events in the same year carry a letter (1491 BC has A to Q) that puts them
// in order. Two cards with the same year and the same letter are the same event under two themes: either goes on either side
// of the other (a gimme). With `strict: false` the letters are ignored and any order within a year is right.
import { CARDS } from './deck-data.js?v=20261216';

export const TARGETS = [7, 10, 12], DEFAULT_TARGET = 10;
export const card = (id) => CARDS[id];
export const val = (id) => (CARDS[id].era === 'BC' ? -CARDS[id].year : CARDS[id].year);   // position on the line of years
export const letterOf = (id) => CARDS[id].letter;
export const sameEvent = (a, b) => val(a) === val(b) && letterOf(a) === letterOf(b);
export const yearText = (id) => `${CARDS[id].year} ${CARDS[id].era}`;

function rnd(S) { S.rs = (S.rs + 0x6d2b79f5) >>> 0; let t = S.rs; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
export { rnd };
function shuffle(S, arr) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd(S) * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// May card a sit at or before card b on a timeline?
export function before(a, b, strict = true) {
  const va = val(a), vb = val(b);
  if (va !== vb) return va < vb;
  if (!strict) return true;
  const la = letterOf(a), lb = letterOf(b);
  return !la || !lb || la <= lb;
}
// Would `id` be right at position idx (0 = before everything) in `line`?
export const fitsAt = (line, id, idx, strict = true) => (idx === 0 || before(line[idx - 1], id, strict)) && (idx === line.length || before(id, line[idx], strict));
export const slots = (line, id, strict = true) => { const r = []; for (let i = 0; i <= line.length; i++) if (fitsAt(line, id, i, strict)) r.push(i); return r; };

// players: [{ name, bot, level, manual }]. `asker`: with real people, the seat that is reading the cards out; a card stops going
// round when it gets back to them (null online: a card goes round everyone).
// themes: which theme packs are in the deck (indexes into THEMES); null/empty means all of them.
export function newGame({ seed = 1, players, target = DEFAULT_TARGET, strict = true, first = 0, asker = null, themes = null }) {
  const pick = themes && themes.length ? new Set(themes) : null;
  const S = { v: 1, seed: seed >>> 0, rs: seed >>> 0, target, strict, asker, themes: pick ? [...pick].sort((a, b) => a - b) : null, turn: first, first, cur: first, card: null, tried: [], cardNo: 0,
    players: players.map((p) => ({ ...p, manual: !!p.manual, line: [], misses: 0 })), deck: [], discard: [], over: false, winner: null };
  S.deck = shuffle(S, CARDS.filter((c) => !pick || pick.has(c.t)).map((c) => c.id));
  if (S.deck.length < players.length + 1) throw new Error('not enough cards in the chosen themes');
  S.players.forEach((P) => { P.line.push(S.deck.pop()); });
  return S;
}

// Read out the next card. The player whose turn it is tries first.
export function deal(S) {
  if (S.over) return null;
  if (!S.deck.length) { S.deck = shuffle(S, S.discard); S.discard = []; }
  S.card = S.deck.pop(); S.cardNo++; S.first = S.turn; S.cur = S.turn; S.tried = [];
  return S.card;
}

// Player p (whose try it is) puts the card at position idx on their timeline. Returns what happened.
export function place(S, p, idx) {
  if (S.over || S.card == null || p !== S.cur) throw new Error('not your try');
  const P = S.players[p], line = P.line, id = S.card, n = S.players.length;
  const ok = fitsAt(line, id, idx, S.strict);
  const res = { t: 'place', p, id, idx, ok, left: idx > 0 ? line[idx - 1] : null, right: idx < line.length ? line[idx] : null,
    gimme: false, why: null, done: false, by: null, won: false, nobody: false };
  if (ok) {
    res.gimme = line.some((x) => sameEvent(x, id));
    line.splice(idx, 0, id);
    res.done = true; res.by = p;
    if (line.length >= S.target) { S.over = true; S.winner = p; res.won = true; }
  } else {
    P.misses++;
    res.why = S.strict && fitsAt(line, id, idx, false) ? 'letter' : 'year';
    S.tried.push(p);
    const nxt = (p + 1) % n;
    if (nxt === S.first || nxt === S.asker) { res.done = true; res.nobody = true; S.discard.push(id); }
    else S.cur = nxt;
  }
  if (res.done) { S.card = null; S.turn = (S.first + 1) % n; }
  return res;
}

// ---- solo play: one player, scored. Every event is tried once. Right: it joins your timeline and you score. Wrong: the card is
// discarded and you lose points. You finish when your timeline reaches `target` cards. Each clue (the theme, the verse reference)
// you ask for on an event takes `perClue` off what a right answer on it is worth.
export const POINTS = { right: 10, perClue: 3, wrong: -5, wrongLetter: -2 };
export const pointsFor = (res, clues = 0) => (res.ok ? Math.max(1, POINTS.right - POINTS.perClue * clues) : res.why === 'letter' ? POINTS.wrongLetter : POINTS.wrong);
export function newSolo({ seed = 1, target = DEFAULT_TARGET, strict = true, themes = null } = {}) {
  const S = newGame({ seed, target, strict, themes, players: [{ name: 'You', manual: true }] });
  S.solo = { score: 0, right: 0, wrong: 0, clues: 0, best: null };
  return S;
}
// Place the card that was just read out (clues: how many of the theme and verse you looked at before placing it).
export function soloPlace(S, idx, clues = 0) {
  const res = place(S, 0, idx);
  res.clues = clues; res.points = pointsFor(res, clues);
  S.solo.score += res.points; S.solo.clues += clues;
  if (res.ok) S.solo.right++; else S.solo.wrong++;
  return res;
}

// Final order: the winner, then by cards on the timeline (fewest misses breaks a tie).
export function standings(S) {
  return S.players.map((P, i) => ({ i, n: P.line.length, misses: P.misses }))
    .sort((a, b) => (b.i === S.winner) - (a.i === S.winner) || b.n - a.n || a.misses - b.misses || a.i - b.i);
}
