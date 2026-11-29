// Fruity: the rules, as plain functions on plain JSON state (no screen, no clock). The game is turn-based, so it moves one
// small step at a time: step(S) does the next thing (receive, discard, draw, pass...) and says what it was, or says that a
// player has to choose a card. The page (or a computer player) then calls choose(S, ...).
//
// Each player has a Fruit Basket card (three fruits to collect). A turn, in order: receive the card the player on your left
// passed, DISCARD one card, DRAW one from the pile, PASS one card to the player on your right. Any card that is a fruit in
// your basket you have not yet collected is laid down at once. First to fill a basket wins; the rest play on until all have.
import { FRUITS, BASKETS } from './deck-data.js';

export const HAND_DEAL = 3, ROUND_LIMIT = 60;

export function rngFrom(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export function shuffle(arr, rnd) { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

// players: [{ name, bot, level }]  (2 to 6). `first` is who takes the first turn.
export function newGame({ seed = 1, players, first = 0 }) {
  const rnd = rngFrom(seed);
  const baskets = shuffle(BASKETS, rnd);
  let deck = shuffle(FRUITS.flatMap((f) => [f, f, f, f]), rnd);
  const S = {
    v: 1, seed: seed >>> 0, first, leader: first, turn: first, round: 1, opening: true, step: 'start', need: null, inbox: null,
    pre: false,
    players: players.map((p, i) => ({ ...p, manual: !!p.manual, basket: baskets[i].slice(), got: [], hand: [], done: false, place: 0, wonRound: 0 })),
    draw: [], discard: [], placed: 0, over: false, endedBy: null, events: 0,
  };
  S.players.forEach((P) => { P.hand = deck.splice(0, HAND_DEAL); });
  S.players.forEach((P, i) => { if (!P.manual) layDown(S, i); });     // matching cards dealt are laid straight down (a person lays their own: see the 'lay' choice)
  S.pre = S.players.some((P) => P.manual);
  S.draw = deck; S.discard = [S.draw.pop()];
  S.players.forEach((P, i) => { if (!P.manual && !P.done && complete(P)) win(S, i); });
  if (S.players.every((P) => P.done)) { S.over = true; S.endedBy = 'all'; }
  return S;
}

// ---- looking ---------------------------------------------------------------------------------------------------------------------
export const needs = (P, f) => !P.done && P.basket.includes(f) && !P.got.includes(f);
export const complete = (P) => P.basket.every((f) => P.got.includes(f));
export const missing = (P) => P.basket.filter((f) => !P.got.includes(f));
export const active = (S) => S.players.map((P, i) => (P.done ? -1 : i)).filter((i) => i >= 0);
// The player to your right: the next one who is still playing.
export function rightOf(S, p) {
  const n = S.players.length;
  for (let k = 1; k < n; k++) { const q = (p + k) % n; if (!S.players[q].done) return q; }
  return -1;
}
// Can player p still ever fill their basket? (Every copy of a fruit they need may already be laid down by others.)
export function canFinish(S, p) {
  const P = S.players[p];
  if (P.done) return true;
  return missing(P).every((f) => {
    let copies = 4;
    S.players.forEach((Q) => { if (Q.got.includes(f)) copies--; });
    return copies > 0;
  });
}

function layDown(S, p) {
  const P = S.players[p], laid = [];
  for (const f of P.basket) {
    if (P.got.includes(f)) continue;
    const i = P.hand.indexOf(f);
    if (i >= 0) { P.hand.splice(i, 1); P.got.push(f); laid.push(f); }
  }
  return laid;
}
function win(S, p) {
  const P = S.players[p];
  P.done = true; P.place = ++S.placed; P.wonRound = S.round;
}

// ---- one step --------------------------------------------------------------------------------------------------------------------
// Returns an event: { t: 'turn' | 'receive' | 'lay' | 'discard' | 'draw' | 'pass' | 'sweep' | 'need' | 'over', p, ... }.
// A computer player's receive and draw also lay down any matching card in the same step. For a person (`manual`) every part of
// the turn is their own doing, so the engine stops and says what it is waiting for (a 'need' event with kind):
//   'lay' (choose a matching card: choose), 'receive' / 'draw' (pick the card up: go), 'discard' / 'pass' (choose a card: choose).
const needLay = (P) => P.manual && !P.done && P.hand.some((f) => needs(P, f));
function drawOne(S, p) {
  let reshuffled = false;
  if (!S.draw.length && S.discard.length) { S.draw = shuffle(S.discard, rngFrom(S.seed + S.round * 131 + p)); S.discard = []; reshuffled = true; }
  if (!S.draw.length) return { t: 'draw', p, card: null, laid: false };
  const card = S.draw.pop(), P = S.players[p];
  P.hand.push(card);
  const ev = { t: 'draw', p, card, laid: false, reshuffled };
  if (!P.manual) { ev.laid = layDown(S, p).includes(card); if (complete(P)) { win(S, p); ev.win = true; } }
  return ev;
}
const ask = (S, p, kind) => { S.need = { p, kind }; return { t: 'need', ...S.need }; };

export function step(S) {
  if (S.over) return { t: 'over', by: S.endedBy };
  if (S.need) return { t: 'need', ...S.need };
  if (S.pre) {                                              // before the first turn: a person lays down the matching cards they were dealt
    const q = S.players.findIndex((P) => needLay(P));
    if (q >= 0) return ask(S, q, 'lay');
    S.pre = false;
    if (S.players.every((P) => P.done)) { S.over = true; S.endedBy = 'all'; return { t: 'over', by: 'all' }; }
  }
  for (;;) {
    const p = S.turn, P = S.players[p];
    if (S.step === 'start') {
      S.step = S.opening ? 'draw' : 'receive';
      return { t: 'turn', p, round: S.round, opening: S.opening };
    }
    if (S.step === 'receive') {
      if (!S.inbox) { S.step = 'discard'; continue; }
      if (P.manual) return ask(S, p, 'receive');
      S.step = 'discard';
      const { card, from } = S.inbox; S.inbox = null;
      P.hand.push(card);
      const laid = layDown(S, p).includes(card);
      const ev = { t: 'receive', p, from, card, laid };
      if (complete(P)) { win(S, p); S.step = 'pass'; ev.win = true; }
      return ev;
    }
    if (S.step === 'lay' || S.step === 'lay2') {
      if (needLay(P)) return ask(S, p, 'lay');
      S.step = S.step === 'lay' ? 'discard' : 'pass'; continue;
    }
    if (S.step === 'discard') {
      if (!P.hand.length) { S.step = 'draw'; continue; }
      if (rightOf(S, p) < 0) { const card = P.hand.pop(); S.discard.push(card); return { t: 'discard', p, card }; }   // the last player left just clears their hand
      return ask(S, p, 'discard');
    }
    if (S.step === 'draw') {
      if (P.manual && (S.draw.length || S.discard.length)) return ask(S, p, 'draw');
      S.step = P.manual ? 'lay2' : 'pass';
      const ev = drawOne(S, p);
      return ev;
    }
    if (S.step === 'pass') {
      if (!P.hand.length) { endTurn(S); continue; }
      if (rightOf(S, p) < 0) {                              // nobody to pass to
        const card = P.hand.pop(); S.discard.push(card); return { t: 'discard', p, card };
      }
      return ask(S, p, 'pass');
    }
    if (S.step === 'sweep') {                              // a winner passes one card; whatever else they hold is put on the discard pile
      if (P.hand.length) { const card = P.hand.pop(); S.discard.push(card); return { t: 'sweep', p, card }; }
      endTurn(S); continue;
    }
    throw new Error('bad step ' + S.step);
  }
}

// A person picks up the card passed to them ('receive'), or draws ('draw').
export function go(S, p) {
  const n = S.need;
  if (!n || n.p !== p || (n.kind !== 'receive' && n.kind !== 'draw')) return { ok: false, why: 'Nothing to pick up right now.' };
  const P = S.players[p];
  S.need = null;
  if (n.kind === 'receive') {
    const { card, from } = S.inbox; S.inbox = null;
    P.hand.push(card); S.step = 'lay';
    return { ok: true, t: 'receive', p, from, card, laid: false };
  }
  S.step = 'lay2';
  return { ok: true, ...drawOne(S, p) };
}

// Player p picks hand[idx] for the step they were asked about: to lay down, to discard, or to pass.
export function choose(S, p, idx) {
  const n = S.need;
  if (!n || n.p !== p) return { ok: false, why: 'It is not your choice.' };
  const P = S.players[p];
  if (idx < 0 || idx >= P.hand.length) return { ok: false, why: 'No such card.' };
  if (n.kind === 'lay') {
    const card = P.hand[idx];
    if (!needs(P, card)) return { ok: false, why: 'That fruit is not in your basket (or you already have it).' };
    P.hand.splice(idx, 1); P.got.push(card); S.need = null;
    const ev = { ok: true, t: 'lay', p, card };
    if (complete(P)) { win(S, p); S.step = 'pass'; ev.win = true; }
    return ev;
  }
  if (n.kind !== 'discard' && n.kind !== 'pass') return { ok: false, why: 'Pick up the card first.' };
  const card = P.hand.splice(idx, 1)[0];
  S.need = null;
  if (n.kind === 'discard') { S.discard.push(card); S.step = 'draw'; return { ok: true, t: 'discard', p, card }; }
  const to = rightOf(S, p);
  S.inbox = { card, from: p };
  S.step = P.done ? 'sweep' : 'end';
  if (S.step === 'end') endTurn(S);
  return { ok: true, t: 'pass', p, to, card };
}

function endTurn(S) {
  const n = S.players.length, cur = S.turn;
  S.opening = false; S.step = 'start';
  if (S.players.every((P) => P.done)) { S.over = true; S.endedBy = 'all'; return; }
  let next = -1, crossed = false;
  for (let k = 1; k <= n; k++) {
    const q = (cur + k) % n;
    if (q === S.leader) crossed = true;
    if (!S.players[q].done) { next = q; break; }
  }
  if (crossed) S.round++;
  S.turn = next;
  // nobody left who can ever finish, or the game has gone on far too long
  if (active(S).every((i) => !canFinish(S, i))) { S.over = true; S.endedBy = 'stuck'; }
  else if (S.round > ROUND_LIMIT) { S.over = true; S.endedBy = 'limit'; }
}

// ---- the result ------------------------------------------------------------------------------------------------------------------
// Everyone, best first: those who filled their basket in the order they did, then the rest by how many fruit they had.
export function standings(S) {
  return S.players.map((P, i) => ({ p: i, name: P.name, done: P.done, place: P.place, round: P.wonRound, got: P.got.length }))
    .sort((a, b) => (a.done && b.done ? a.place - b.place : a.done ? -1 : b.done ? 1 : b.got - a.got || a.p - b.p))
    .map((r, k) => ({ ...r, rank: k + 1 }));
}
