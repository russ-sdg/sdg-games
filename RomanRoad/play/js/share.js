// Shareable result picture: a PNG of the finished game (the gospel as you told it, and everyone's score), with the link to play.
import { SUITS, DECKS } from './verses.js';

export const SHARE_URL = 'https://sdggames.fun/RomanRoad/play/';
export const SHARE_W = 1200;
const SANS = '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';
const ORD = (n) => `${n}${['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : Math.min(n % 10, 4) % 4] || 'th'}`;

// You are player 0. Place = 1 + the players with a higher score.
export function result(S) {
  const mine = S.scores[0], rest = S.scores.slice(1);
  return { mine, best: Math.max(...rest), won: S.winners.includes(0), place: 1 + rest.filter((x) => x > mine).length };
}
export function headline(S) {
  const r = result(S);
  return r.won ? `I won Roman Road, ${r.mine} to ${r.best}!` : `I scored ${r.mine} and finished ${ORD(r.place)} in Roman Road.`;
}
export function shareMessage(S) {
  const n = S.players.length - 1;
  return `${headline(S)} I read the gospel aloud from Romans, word by word, against ${n} computer player${n > 1 ? 's' : ''}. ${SHARE_URL}`;
}
// The link lives in the text only. Passing it again as `url` makes many messaging apps paste it twice.
export const nativeShareData = (file, S) => ({ files: [file], text: shareMessage(S) });

// What the whole game told: per verse, the furthest word reached and how many times it was finished.
export const tally = (S) => S.tally || { reach: [0, 0, 0, 0], completed: [0, 0, 0, 0] };

const roundRect = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
function fit(ctx, text, maxW, size, weight, family) { let s = size; for (; s > 12; s -= 1) { ctx.font = `${weight} ${s}px ${family}`; if (ctx.measureText(text).width <= maxW) break; } return s; }
// Lay a verse's words out in lines no wider than maxW.
function layout(ctx, words, maxW) {
  ctx.font = `700 30px ${SERIF}`;
  const lines = [[]]; let x = 0;
  words.forEach((w, i) => {
    const wd = ctx.measureText(w).width + 12;
    if (x + wd > maxW && lines[lines.length - 1].length) { lines.push([]); x = 0; }
    lines[lines.length - 1].push({ w, i, x, wd }); x += wd;
  });
  return lines;
}

export function drawShareImage(canvas, S) {
  canvas.width = SHARE_W;
  const ctx = canvas.getContext('2d'), T = tally(S), r = result(S), n = S.players.length;
  const TX = 250, TW = 900, LH = 40;
  const blocks = SUITS.map((s) => layout(ctx, s.words, TW));
  const versesH = blocks.reduce((a, l) => a + l.length * LH + 26, 0);
  const top = 290, standTop = top + versesH + 50, H = standTop + 40 + n * 56 + 110;
  canvas.height = H;
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0e1733'); bg.addColorStop(0.6, '#131f3d'); bg.addColorStop(1, '#2a5a6a');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, SHARE_W, H);
  const glow = ctx.createRadialGradient(1040, 120, 10, 1040, 120, 340);
  glow.addColorStop(0, 'rgba(247,190,80,.5)'); glow.addColorStop(1, 'rgba(247,190,80,0)');
  ctx.fillStyle = glow; ctx.fillRect(600, 0, 600, 420);

  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  ctx.fillStyle = '#f7be50'; ctx.font = `800 62px ${SERIF}`; ctx.fillText('ROMAN ROAD', 60, 104);
  ctx.fillStyle = 'rgba(255,255,255,.82)'; ctx.font = `500 24px ${SANS}`; ctx.fillText('A fast-paced gospel card game · four verses from Romans', 64, 144);
  ctx.fillStyle = '#fff'; const hl = headline(S); ctx.font = `800 ${fit(ctx, hl, 820, 46, 800, SANS)}px ${SANS}`; ctx.fillText(hl, 60, 214);
  ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = `500 22px ${SANS}`; ctx.fillText(`${n} players · ${n - 1} computer opponent${n > 2 ? 's' : ''} · ${S.hand} hand${S.hand === 1 ? '' : 's'}`, 62, 248);

  ctx.beginPath(); ctx.arc(1040, 120, 78, 0, 7); ctx.fillStyle = r.won ? '#f7be50' : 'rgba(255,255,255,.92)'; ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#1b2238'; ctx.font = `800 ${r.mine > 99 ? 54 : 64}px ${SANS}`; ctx.fillText(String(r.mine), 1040, 134);
  ctx.font = `700 20px ${SANS}`; ctx.fillText(r.won ? 'WINNER' : 'POINTS', 1040, 166);

  // the gospel as it was told: words reached are lit, the rest are ghosts
  let y = top;
  SUITS.forEach((s, si) => {
    const lines = blocks[si];
    ctx.textAlign = 'center'; roundRect(ctx, 60, y - 26, 150, 38, 19); ctx.fillStyle = s.glow; ctx.fill();
    ctx.fillStyle = '#0e1530'; ctx.font = `800 20px ${SANS}`; ctx.fillText(s.short, 135, y);
    ctx.textAlign = 'left';
    lines.forEach((line, li) => line.forEach(({ w, i, x, wd }) => {
      const px = TX + x, py = y + li * LH;
      if (i < T.reach[si]) { ctx.fillStyle = s.glow; ctx.font = `700 30px ${SERIF}`; ctx.shadowColor = s.glow; ctx.shadowBlur = T.completed[si] ? 14 : 0; ctx.fillText(w, px, py); ctx.shadowBlur = 0; }
      else { ctx.fillStyle = 'rgba(255,255,255,.12)'; roundRect(ctx, px, py - 24, wd - 14, 30, 8); ctx.fill(); }
    }));
    if (T.completed[si]) { ctx.fillStyle = '#fff'; ctx.font = `700 20px ${SANS}`; ctx.textAlign = 'right'; ctx.fillText(`told in full ×${T.completed[si]}`, SHARE_W - 50, y + (lines.length - 1) * LH + 28); }
    y += lines.length * LH + 26;
  });

  // everyone's score, as bars against the goal
  ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = `800 28px ${SANS}`; ctx.fillText('Final scores', 60, standTop);
  const order = S.players.map((p, i) => i).sort((a, b) => S.scores[b] - S.scores[a]), goal = Math.max(S.cfg.goal, ...S.scores);
  order.forEach((i, k) => {
    const yy = standTop + 22 + k * 56, win = S.winners.includes(i), col = (DECKS.find((d) => d.id === S.players[i].deck) || {}).color || '#888';
    ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = `${i === 0 ? 800 : 600} 24px ${SANS}`; ctx.fillText(`${win ? '★ ' : ''}${S.players[i].name}`, 60, yy + 30);
    roundRect(ctx, 250, yy + 8, 700, 30, 15); ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fill();
    if (S.scores[i] > 0) { roundRect(ctx, 250, yy + 8, Math.max(30, 700 * S.scores[i] / goal), 30, 15); ctx.fillStyle = col; ctx.fill(); }
    ctx.fillStyle = '#fff'; ctx.font = `800 26px ${SANS}`; ctx.fillText(`${S.scores[i]}`, 975, yy + 32);
  });
  ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.font = '700 26px Arial, Helvetica, sans-serif';
  ctx.fillText('Play free at sdggames.fun/RomanRoad/play', SHARE_W / 2, H - 42);
  return canvas;
}
export const canvasToBlob = (canvas) => new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('could not draw the picture'))), 'image/png'));
