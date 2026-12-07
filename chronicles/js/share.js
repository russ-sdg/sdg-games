// Shareable result picture: a PNG of the finished game (your timeline and everyone's place), with the link to play.
import * as E from './engine.js?v=20261215';
import { CARDS, THEMES } from './deck-data.js?v=20261215';

export const SHARE_URL = 'https://sdggames.fun/chronicles/';
export const SHARE_W = 1200;
const PARCH = '../assets/chronicles/web/parchment.webp';     // relative to the page (chronicles/index.html)
const SANS = '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';
export const ORD = (n) => `${n}${['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : Math.min(n % 10, 4) % 4] || 'th'}`;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;

// You are player 0. Rows are in final order, with a place number.
export function result(S) {
  const rows = E.standings(S).map((r, k) => ({ ...r, rank: k + 1, name: S.players[r.i].name }));
  const you = rows.find((r) => r.i === 0);
  return { rows, you, cards: S.players[0].line.length, place: you.rank, of: rows.length, won: S.winner === 0 };
}
export function headline(S) {
  if (S.solo) return `I scored ${S.solo.score} points building a ${S.target}-card Bible timeline!`;
  const r = result(S);
  if (r.won) return `I built a ${S.target}-card Bible timeline first!`;
  return `I built ${r.cards} of ${S.target} cards and finished ${ORD(r.place)} of ${r.of}.`;
}
export function shareMessage(S) {
  if (S.solo) return `${headline(S)} Chronicles, the Biblical timeline game, played solo. ${SHARE_URL}`;
  const n = S.players.length - 1;
  return `${headline(S)} Chronicles, the Biblical timeline game, against ${plural(n, 'computer player')}. ${SHARE_URL}`;
}
// The link lives in the text only. Passing it again as `url` makes many messaging apps paste it twice.
export const nativeShareData = (file, S) => ({ files: [file], text: shareMessage(S) });

const roundRect = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
function fit(ctx, text, maxW, size, weight, family) { let s = size; for (; s > 12; s -= 1) { ctx.font = `${weight} ${s}px ${family}`; if (ctx.measureText(text).width <= maxW) break; } return s; }
const load = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
// Split text into at most `max` lines that fit; the last line ends in an ellipsis if it was cut.
export function wrap(ctx, text, maxW, max) {
  const words = text.split(' '), lines = []; let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width <= maxW || !cur) cur = t; else { lines.push(cur); cur = w; }
  }
  if (cur) lines.push(cur);
  if (lines.length > max) { const keep = lines.slice(0, max); let last = keep[max - 1] + '…'; while (ctx.measureText(last).width > maxW && last.length > 2) last = last.slice(0, -2) + '…'; keep[max - 1] = last; return keep; }
  return lines;
}

export async function drawShareImage(canvas, S) {
  const parch = await load(PARCH);
  const r = result(S), line = S.players[0].line, solo = S.solo;
  // the list under the timeline: everyone's place, or (solo) the scorecard
  const list = solo
    ? [['Placed correctly', String(solo.right)], ['Misses', String(solo.wrong)], ['Clues used', String(solo.clues)], ...(solo.best != null ? [['Personal best', `${solo.best} points`]] : [])].map(([a, b]) => ({ rank: '', name: a, text: b, me: false }))
    : r.rows.map((row) => ({ rank: String(row.rank), name: row.name, text: `${row.n} of ${S.target} cards · ${plural(row.misses, 'miss')}`.replace('misss', 'misses'), me: row.i === 0 }));
  const n = list.length;
  const COLS = 4, CW = 255, CH = 144, GAP = 20;
  const gridTop = 330, gridRows = Math.ceil(line.length / COLS);
  const placesTop = gridTop + gridRows * (CH + GAP) + 30;
  const H = placesTop + 40 + n * 76 + 110;
  canvas.width = SHARE_W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#0b2f38'); bg.addColorStop(0.6, '#14505e'); bg.addColorStop(1, '#1b6674');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, SHARE_W, H);
  const glow = ctx.createRadialGradient(1040, 120, 10, 1040, 120, 340);
  glow.addColorStop(0, 'rgba(255,201,77,.45)'); glow.addColorStop(1, 'rgba(255,201,77,0)');
  ctx.fillStyle = glow; ctx.fillRect(600, 0, 600, 420);

  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  ctx.fillStyle = '#ffc94d'; ctx.font = `800 62px ${SERIF}`; ctx.fillText('CHRONICLES', 60, 104);
  ctx.fillStyle = 'rgba(255,255,255,.82)'; ctx.font = `500 24px ${SANS}`; ctx.fillText('A Biblical timeline game · put each event where it belongs', 64, 144);
  ctx.fillStyle = '#fff'; const hl = headline(S); ctx.font = `800 ${fit(ctx, hl, 820, 46, 800, SANS)}px ${SANS}`; ctx.fillText(hl, 60, 214);
  ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = `500 22px ${SANS}`; ctx.fillText(solo ? `Solo · ${S.target}-card timeline · ${solo.right} right · ${solo.wrong} wrong · ${plural(solo.clues, 'clue')} used` : `${n} players · ${plural(n - 1, 'computer opponent')} · first to ${S.target}`, 62, 248);

  ctx.beginPath(); ctx.arc(1040, 120, 78, 0, 7); ctx.fillStyle = r.won ? '#ffc94d' : 'rgba(255,255,255,.92)'; ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.stroke();
  const big = solo ? String(solo.score) : ORD(r.place);
  ctx.textAlign = 'center'; ctx.fillStyle = '#0b2f38'; ctx.font = `800 ${solo ? fit(ctx, big, 120, 64, 800, SANS) : 64}px ${SANS}`; ctx.fillText(big, 1040, 134);
  ctx.font = `700 20px ${SANS}`; ctx.fillText(solo ? 'POINTS' : 'PLACE', 1040, 166);

  // your timeline, earliest first, as little cards
  ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = `800 28px ${SANS}`; ctx.fillText('My timeline', 60, gridTop - 16);
  line.forEach((id, k) => {
    const c = CARDS[id], t = THEMES[c.t], x = 60 + (k % COLS) * (CW + GAP), y = gridTop + Math.floor(k / COLS) * (CH + GAP);
    ctx.save(); roundRect(ctx, x, y, CW, CH, 12); ctx.clip();
    ctx.fillStyle = '#e4cfa6'; ctx.fillRect(x, y, CW, CH);
    if (parch) ctx.drawImage(parch, x, y, CW, CH);
    ctx.fillStyle = t.color; ctx.fillRect(x, y, CW, 14);
    ctx.restore();
    ctx.textAlign = 'left'; ctx.fillStyle = '#111'; ctx.font = `800 30px ${SANS}`; const yt = `${c.year} ${c.era}`; ctx.fillText(yt, x + 14, y + 52);
    if (c.letter) { const lx = x + 22 + ctx.measureText(yt).width; roundRect(ctx, lx, y + 29, 30, 30, 6); ctx.fillStyle = t.color; ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = `800 22px ${SANS}`; ctx.textAlign = 'center'; ctx.fillText(c.letter, lx + 15, y + 52); ctx.textAlign = 'left'; }
    ctx.fillStyle = '#2b2118'; ctx.font = `700 20px ${SERIF}`;
    wrap(ctx, c.title, CW - 28, 2).forEach((ln, i) => ctx.fillText(ln, x + 14, y + 82 + i * 24));
    ctx.fillStyle = 'rgba(60,45,30,.7)'; ctx.font = `700 13px ${SANS}`; ctx.fillText(t.short.toUpperCase(), x + 14, y + CH - 10);
  });

  // everyone's place
  ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = `800 28px ${SANS}`; ctx.fillText(solo ? 'Scorecard' : 'Final places', 60, placesTop);
  list.forEach((row, k) => {
    const y = placesTop + 24 + k * 76, me = row.me;
    roundRect(ctx, 60, y, 1080, 64, 14); ctx.fillStyle = me ? 'rgba(255,201,77,.22)' : 'rgba(255,255,255,.1)'; ctx.fill();
    ctx.textAlign = 'left'; ctx.fillStyle = '#ffc94d'; ctx.font = `800 36px ${SERIF}`; ctx.fillText(row.rank, 86, y + 45);
    ctx.fillStyle = '#fff'; ctx.font = `${me ? 800 : 600} 28px ${SANS}`; ctx.fillText(row.name, row.rank ? 150 : 86, y + 43);
    ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.font = `600 24px ${SANS}`;
    ctx.fillText(row.text, solo ? 560 : 560, y + 42);
  });
  ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.font = '700 26px Arial, Helvetica, sans-serif';
  ctx.fillText('Play free at sdggames.fun/chronicles', SHARE_W / 2, H - 40);
  return canvas;
}
export const canvasToBlob = (canvas) => new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('could not draw the picture'))), 'image/png'));
