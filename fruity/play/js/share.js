// Shareable result picture: a PNG of the finished game (your basket and everyone's place), with the link to play.
import * as E from './engine.js';
import { NAME, COLOR, iconSrc } from './deck-data.js';

export const SHARE_URL = 'https://sdggames.fun/fruity/play/';
export const SHARE_W = 1200;
const SANS = '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
const SERIF = 'Georgia, "Times New Roman", serif';
const ORD = (n) => `${n}${['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : Math.min(n % 10, 4) % 4] || 'th'}`;

// You are player 0.
export function result(S) {
  const rows = E.standings(S), you = rows.find((r) => r.p === 0), P = S.players[0];
  return { rows, you, done: P.done, got: P.got.length, place: you.rank, of: rows.length };
}
export function headline(S) {
  const r = result(S);
  if (r.done) return r.place === 1 ? 'I filled my basket first!' : `I filled my basket and finished ${ORD(r.place)} of ${r.of}.`;
  return `I collected ${r.got} of 3 fruit and finished ${ORD(r.place)} of ${r.of}.`;
}
export function shareMessage(S) {
  const n = S.players.length - 1;
  return `${headline(S)} Fruity, the fruit of the Spirit card game, against ${n} computer player${n > 1 ? 's' : ''}. ${SHARE_URL}`;
}
// The link lives in the text only. Passing it again as `url` makes many messaging apps paste it twice.
export const nativeShareData = (file, S) => ({ files: [file], text: shareMessage(S) });

const roundRect = (ctx, x, y, w, h, r) => { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); };
function fit(ctx, text, maxW, size, weight, family) { let s = size; for (; s > 12; s -= 1) { ctx.font = `${weight} ${s}px ${family}`; if (ctx.measureText(text).width <= maxW) break; } return s; }
const load = (src) => new Promise((res) => { const im = new Image(); im.onload = () => res(im); im.onerror = () => res(null); im.src = src; });
const drawIcon = (ctx, im, cx, cy, box) => { if (!im) return; const k = Math.min(box / im.width, box / im.height); ctx.drawImage(im, cx - im.width * k / 2, cy - im.height * k / 2, im.width * k, im.height * k); };

export async function drawShareImage(canvas, S) {
  const icons = {};
  await Promise.all(S.players.flatMap((P) => P.basket).filter((f, i, a) => a.indexOf(f) === i).map(async (f) => { icons[f] = await load(iconSrc(f)); }));
  const r = result(S), you = S.players[0], n = r.rows.length;
  const top = 330, H = top + 70 + n * 78 + 150;
  canvas.width = SHARE_W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  const bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1b1058'); bg.addColorStop(0.6, '#3a1f93'); bg.addColorStop(1, '#8a2a78');
  ctx.fillStyle = bg; ctx.fillRect(0, 0, SHARE_W, H);
  const glow = ctx.createRadialGradient(1040, 120, 10, 1040, 120, 340);
  glow.addColorStop(0, 'rgba(255,201,77,.5)'); glow.addColorStop(1, 'rgba(255,201,77,0)');
  ctx.fillStyle = glow; ctx.fillRect(600, 0, 600, 420);

  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  ctx.fillStyle = '#ffc94d'; ctx.font = `800 62px ${SERIF}`; ctx.fillText('FRUITY', 60, 104);
  ctx.fillStyle = 'rgba(255,255,255,.82)'; ctx.font = `500 24px ${SANS}`; ctx.fillText('A simple card game about the fruit of the Spirit · Galatians 5:22–23', 64, 144);
  ctx.fillStyle = '#fff'; const hl = headline(S); ctx.font = `800 ${fit(ctx, hl, 820, 46, 800, SANS)}px ${SANS}`; ctx.fillText(hl, 60, 214);
  ctx.fillStyle = 'rgba(255,255,255,.75)'; ctx.font = `500 22px ${SANS}`; ctx.fillText(`${n} players · ${n - 1} computer opponent${n > 2 ? 's' : ''}`, 62, 248);

  ctx.beginPath(); ctx.arc(1040, 120, 78, 0, 7); ctx.fillStyle = r.done && r.place === 1 ? '#ffc94d' : 'rgba(255,255,255,.92)'; ctx.fill();
  ctx.lineWidth = 6; ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#24135f'; ctx.font = `800 64px ${SANS}`; ctx.fillText(ORD(r.place), 1040, 134);
  ctx.font = `700 20px ${SANS}`; ctx.fillText('PLACE', 1040, 166);

  // your basket
  const bx = 60, bw = 1080, bh = 120, by = 272;
  roundRect(ctx, bx, by, bw, bh, 18); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = '#d0121b'; ctx.stroke();
  you.basket.forEach((f, i) => {
    const x = bx + 30 + i * 350, got = you.got.includes(f), cy = by + bh / 2;
    ctx.globalAlpha = got ? 1 : 0.3; drawIcon(ctx, icons[f], x + 44, cy, 88);
    ctx.textAlign = 'left'; ctx.fillStyle = COLOR[f]; ctx.font = `800 ${fit(ctx, NAME[f], 190, 38, 800, SERIF)}px ${SERIF}`; ctx.fillText(NAME[f], x + 104, cy + 13);
    ctx.globalAlpha = 1;
    if (got) { ctx.fillStyle = '#198754'; ctx.font = `800 44px ${SANS}`; ctx.fillText('✓', x + 304, cy + 14); }
  });

  // everyone's place
  const sy = by + bh + 50;
  ctx.textAlign = 'left'; ctx.fillStyle = '#fff'; ctx.font = `800 28px ${SANS}`; ctx.fillText('Final places', 60, sy);
  r.rows.forEach((row, k) => {
    const y = sy + 24 + k * 78, P = S.players[row.p], me = row.p === 0;
    roundRect(ctx, 60, y, 1080, 66, 14); ctx.fillStyle = me ? 'rgba(255,201,77,.22)' : 'rgba(255,255,255,.1)'; ctx.fill();
    ctx.textAlign = 'left'; ctx.fillStyle = '#ffc94d'; ctx.font = `800 36px ${SERIF}`; ctx.fillText(String(row.rank), 86, y + 46);
    ctx.fillStyle = '#fff'; ctx.font = `${me ? 800 : 600} 28px ${SANS}`; ctx.fillText(P.name, 150, y + 44);
    P.basket.forEach((f, i) => { ctx.globalAlpha = P.got.includes(f) ? 1 : 0.28; drawIcon(ctx, icons[f], 400 + i * 62, y + 33, 50); });
    ctx.globalAlpha = 1; ctx.fillStyle = 'rgba(255,255,255,.9)'; ctx.font = `600 24px ${SANS}`;
    ctx.fillText(row.done ? `basket full in round ${row.round}` : `${row.got} of 3 fruit`, 640, y + 43);
  });
  ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.font = '700 26px Arial, Helvetica, sans-serif';
  ctx.fillText('Play free at sdggames.fun/fruity/play', SHARE_W / 2, H - 40);
  return canvas;
}
export const canvasToBlob = (canvas) => new Promise((resolve, reject) => canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('could not draw the picture'))), 'image/png'));
