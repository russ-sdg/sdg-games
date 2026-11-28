// Roman Road: the rules, as plain functions on plain JSON state (no screen, no clock). Everyone plays at once, so a move is
// just "player p does this now"; the page (and the computer players) decide when.
//
// A hand: every player shuffles their own 32-card deck (4 verses x 8 words) and deals 3 Work piles of 1 card and a Store of
// 10. The other 19 cards are their Search deck. Foundation piles (shared) build up 1 to 8 within one verse; Work piles
// (private) build down 8 to 1, a different verse on each card. Empty your Store to call "Amen" and end the hand.
import { SUITS } from './verses.js';

export const STORE_SIZE = 10, WORK_PILES = 3, DECK_SIZE = 32, TOP = 8;
export const FLIP = 3;

// ---- random numbers: a seeded shuffle, so a deal can be replayed -------------------------------------------------------------------
export function rngFrom(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffle(arr, rnd) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
export const fullDeck = () => SUITS.flatMap((_, s) => Array.from({ length: TOP }, (_, i) => ({ s, n: i + 1 })));

// ---- a match ---------------------------------------------------------------------------------------------------------------------
// players: [{ name, deck, bot, level }]. cfg: goal (points to win), amen (bonus for calling Amen), neg (allow a negative hand).
export function newMatch({ seed = 1, players, goal = 40, amen = false, neg = false }) {
  const S = { v: 1, seed: seed >>> 0, cfg: { goal, amen, neg }, players: players.map((p) => ({ ...p })), scores: players.map(() => 0), tally: { reach: SUITS.map(() => 0), completed: SUITS.map(() => 0) }, hand: 0, H: null, over: false, winners: [] };
  dealHand(S);
  return S;
}

export function dealHand(S) {
  S.hand += 1;
  const rnd = rngFrom((S.seed + S.hand * 7919) >>> 0);
  const H = { p: [], found: [], reach: SUITS.map(() => 0), completed: SUITS.map(() => 0), told: SUITS.map(() => 0), epoch: 0, rot: 0, over: false, caller: -1, result: null };
  for (let i = 0; i < S.players.length; i++) {
    const d = shuffle(fullDeck(), rnd);
    H.p.push({
      work: Array.from({ length: WORK_PILES }, () => [d.pop()]),
      store: d.splice(d.length - STORE_SIZE, STORE_SIZE),            // the top of a pile is its LAST card
      deck: d, pile: [], played: 0, passes: 0,
    });
  }
  S.H = H;
  return H;
}

// ---- looking ---------------------------------------------------------------------------------------------------------------------
const last = (a) => a[a.length - 1];
export const top = (a) => (a.length ? a[a.length - 1] : null);

// src: { z: 'store' } | { z: 'search' } | { z: 'work', i, k }   (k: where in Work pile i the card sits; omitted = its top card)
export function srcCards(H, p, src) {
  const P = H.p[p];
  if (src.z === 'store') return P.store.length ? [last(P.store)] : [];
  if (src.z === 'search') return P.pile.length ? [last(P.pile)] : [];
  const w = P.work[src.i], k = src.k == null ? w.length - 1 : src.k;
  return k >= 0 && k < w.length ? w.slice(k) : [];
}
function takeCards(H, p, src) {
  const P = H.p[p];
  if (src.z === 'store') return [P.store.pop()];
  if (src.z === 'search') return [P.pile.pop()];
  const w = P.work[src.i], k = src.k == null ? w.length - 1 : src.k;
  return w.splice(k);
}

// Where would this card go on the Foundation? { pile } (an existing pile), { start: true } (a "1" starts a new pile) or null.
export function foundationFor(H, c) {
  if (!c) return null;
  if (c.n === 1) return { start: true };
  const i = H.found.findIndex((f) => f.s === c.s && last(f.cards).n === c.n - 1);
  return i < 0 ? null : { pile: i };
}
// May the card (the first of a stack) go onto Work pile `dst` of player p? A different verse and one lower, or any card on an empty pile.
export function workFits(H, p, c, dst) {
  const w = H.p[p].work[dst];
  if (!w.length) return true;
  const t = last(w);
  return t.s !== c.s && t.n === c.n + 1;
}

// ---- moving ----------------------------------------------------------------------------------------------------------------------
const progress = (H) => { H.epoch++; H.rot = 0; H.p.forEach((q) => { q.passes = 0; }); };

// Play the card at `src` onto the Foundation. The words on it are "read aloud" by whoever hears the result.
export function playFoundation(S, p, src) {
  const H = S.H;
  if (H.over) return { ok: false, why: 'The hand is over.' };
  const cs = srcCards(H, p, src);
  if (cs.length !== 1 || (src.z === 'work' && src.k != null && src.k !== H.p[p].work[src.i].length - 1)) return { ok: false, why: 'Only the top card goes to the Foundation.' };
  const c = cs[0], t = foundationFor(H, c);
  if (!t) return { ok: false, why: 'That card does not fit on any Foundation pile.' };
  takeCards(H, p, src);
  let idx = t.pile;
  if (t.start) { H.found.push({ s: c.s, cards: [] }); idx = H.found.length - 1; }
  const f = H.found[idx];
  f.cards.push({ n: c.n, p });
  H.p[p].played++;
  H.reach[c.s] = Math.max(H.reach[c.s], c.n);
  H.told[c.s] = Math.max(H.told[c.s], c.n);
  const complete = f.cards.length === TOP;
  if (complete) { H.found.splice(idx, 1); H.completed[c.s]++; }
  progress(H);
  const res = { ok: true, p, s: c.s, n: c.n, words: SUITS[c.s].words[c.n - 1], complete, from: src.z, handOver: false };
  if (!H.p[p].store.length) { endHand(S, p); res.handOver = true; }
  return res;
}

// Move a card (and, from a Work pile, everything lying on it) onto one of your Work piles.
export function moveWork(S, p, src, dst) {
  const H = S.H;
  if (H.over) return { ok: false, why: 'The hand is over.' };
  const cs = srcCards(H, p, src);
  if (!cs.length) return { ok: false, why: 'Nothing there to move.' };
  if (src.z === 'work' && src.i === dst) return { ok: false, why: 'It is already on that pile.' };
  if (dst < 0 || dst >= WORK_PILES) return { ok: false, why: 'No such pile.' };
  if (!workFits(H, p, cs[0], dst)) return { ok: false, why: 'On a Work pile you build down, one lower, in a different verse.' };
  if (src.z === 'work' && !H.p[p].work[dst].length && (src.k == null ? H.p[p].work[src.i].length - 1 : src.k) === 0) return { ok: false, why: 'That pile is already on its own.' };
  const moved = takeCards(H, p, src);
  H.p[p].work[dst].push(...moved);
  if (src.z !== 'work') progress(H);                 // a Store or Search card left its pile: that is real progress (shuffling Work piles is not)
  const res = { ok: true, p, from: src.z, count: moved.length, handOver: false };
  if (!H.p[p].store.length) { endHand(S, p); res.handOver = true; }
  return res;
}

// Search: turn over the next 3 cards from your deck onto your Search pile; with the deck used up, pick the pile up and turn it over.
export function flipSearch(S, p) {
  const H = S.H, P = H.p[p];
  if (H.over) return { ok: false };
  if (P.deck.length) {
    const n = Math.min(FLIP, P.deck.length);
    for (let i = 0; i < n; i++) P.pile.push(P.deck.pop());
    return { ok: true, kind: 'flip', n };
  }
  if (P.pile.length) {
    P.deck = P.pile.slice().reverse(); P.pile = []; P.passes++;
    return { ok: true, kind: 'recycle', stuck: checkStuck(S) };
  }
  return { ok: false };
}

// ---- what can be done ------------------------------------------------------------------------------------------------------------
// Every useful move for player p: onto the Foundation, or onto a Work pile. (Not Search flips, and not shuffling Work piles about
// unless that frees something: emptying a pile, or showing a card that can go up.)
export function listMoves(S, p) {
  const H = S.H, P = H.p[p], out = [];
  const found = (src, c, extra = {}) => { if (foundationFor(H, c)) out.push({ t: 'found', src, card: c, ...extra }); };
  const sources = [];
  if (P.store.length) sources.push({ src: { z: 'store' }, c: last(P.store) });
  if (P.pile.length) sources.push({ src: { z: 'search' }, c: last(P.pile) });
  for (const s of sources) {
    found(s.src, s.c);
    for (let d = 0; d < WORK_PILES; d++) if (workFits(H, p, s.c, d)) out.push({ t: 'work', src: s.src, dst: d, card: s.c, onto: P.work[d].length ? last(P.work[d]) : null });
  }
  for (let i = 0; i < WORK_PILES; i++) {
    const w = P.work[i];
    if (!w.length) continue;
    found({ z: 'work', i }, last(w), { frees: w.length === 1 });
    for (let k = 0; k < w.length; k++) for (let d = 0; d < WORK_PILES; d++) {
      if (d === i || !workFits(H, p, w[k], d)) continue;
      if (!P.work[d].length && k === 0) continue;
      const empties = k === 0, shows = k > 0 ? w[k - 1] : null;
      const useful = empties || (shows && (foundationFor(H, shows) || false));
      if (useful) out.push({ t: 'work', src: { z: 'work', i, k }, dst: d, card: w[k], empties, shows });
    }
  }
  return out;
}

// ---- stuck ------------------------------------------------------------------------------------------------------------------------
// When nobody can play, everyone takes their whole Search deck back, moves its top card to the bottom, and starts again.
const noSearch = (q) => !q.deck.length && !q.pile.length;
export function playerStuck(S, p) {
  const q = S.H.p[p];
  if (!(noSearch(q) || q.passes >= 1)) return false;
  return !listMoves(S, p).length;
}
export function checkStuck(S) {
  const H = S.H;
  if (H.over || !S.players.every((_, p) => playerStuck(S, p))) return false;
  H.rot++;
  if (H.rot > 5) { endHand(S, -1); return 'deadlock'; }
  H.p.forEach((q) => {
    while (q.deck.length) q.pile.push(q.deck.pop());
    q.deck = q.pile.slice().reverse(); q.pile = [];
    if (q.deck.length) q.deck.unshift(q.deck.pop());
    q.passes = 0;
  });
  return 'shifted';
}

// ---- the end of a hand -----------------------------------------------------------------------------------------------------------
export function endHand(S, caller) {
  const H = S.H, { amen, neg, goal } = S.cfg;
  H.over = true; H.caller = caller;
  const rows = H.p.map((q, p) => {
    const left = q.store.length, raw = q.played - 2 * left, bonus = amen && p === caller ? 10 : 0;
    const pts = (neg ? raw : Math.max(0, raw)) + bonus;
    S.scores[p] += pts;
    return { p, played: q.played, left, raw, bonus, pts, total: S.scores[p] };
  });
  SUITS.forEach((_, i) => { S.tally.reach[i] = Math.max(S.tally.reach[i], H.told[i]); S.tally.completed[i] += H.completed[i]; });
  H.result = { caller, rows, deadlock: caller < 0 };
  const best = Math.max(...S.scores), leaders = S.scores.map((s, p) => (s === best ? p : -1)).filter((p) => p >= 0);
  if (best >= goal && leaders.length === 1) { S.over = true; S.winners = leaders; }
  return H.result;
}
