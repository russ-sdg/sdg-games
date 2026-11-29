// The computer players choose which card to discard and which to pass. Every card in their hand is useless to them (a fruit
// they need is laid down at once), so the choice is about the player on their right: do not pass them what they need.
//   casual  chooses at random
//   steady  usually avoids passing a card the next player needs
//   sharp   always does, and passes to the player furthest from finishing when it has no choice
import * as E from './engine.js';

export const LEVELS = { casual: { avoid: 0.25, ms: 1500 }, steady: { avoid: 0.8, ms: 1100 }, sharp: { avoid: 1, ms: 800 } };

// Index of the card in player p's hand to use for the pending choice.
export function pick(S, p, level, rnd = Math.random) {
  const P = S.players[p], L = LEVELS[level] || LEVELS.steady, kind = S.need && S.need.kind;
  const q = E.rightOf(S, p), Q = q >= 0 ? S.players[q] : null;
  const helps = (f) => !!Q && E.needs(Q, f);
  const idx = P.hand.map((_, i) => i);
  const random = () => idx[Math.floor(rnd() * idx.length)];
  if (!Q || rnd() > L.avoid) return random();
  const helpful = idx.filter((i) => helps(P.hand[i])), plain = idx.filter((i) => !helps(P.hand[i]));
  if (kind === 'discard') return helpful.length ? helpful[Math.floor(rnd() * helpful.length)] : random();          // bin what would help them, so it cannot be passed on
  if (plain.length) return plain[Math.floor(rnd() * plain.length)];
  return L.avoid === 1 ? helpful[0] : random();
}
export const pause = (level, rnd = Math.random) => (LEVELS[level] || LEVELS.steady).ms * (0.75 + rnd() * 0.5);
