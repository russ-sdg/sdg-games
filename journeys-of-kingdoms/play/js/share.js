// Shareable result picture: a PNG of your finished map and everyone's scores, with the link to play. You are player 0.
import * as E from './engine.js';
import { KEYS, KINGDOMS } from './board-data.js';
import { boardSvg, BASEMAP, VIEW } from './board.js';

export const SHARE_URL = 'https://sdggames.fun/journeys-of-kingdoms/play/';
const SERIF = 'Georgia, "Times New Roman", serif', SANS = '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';
const ORD = (n) => `${n}${['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : Math.min(n % 10, 4) % 4] || 'th'}`;
const points = (n) => `${n} point${Math.abs(n) === 1 ? '' : 's'}`;

export function headline(S) {
  const st = E.standings(S), me = st.find((r) => r.i === 0), tied = st.filter((r) => r.rank === me.rank).length > 1;
  if (me.rank === 1) return tied ? `I shared the win with ${points(me.total)}!` : `I won with ${points(me.total)}!`;
  return `I scored ${points(me.total)} and ${tied ? 'tied for' : 'finished'} ${ORD(me.rank)} of ${st.length}.`;
}
export function shareMessage(S) {
  const n = S.players.length - 1;
  return `${headline(S)} Journeys of Kingdoms: Crown & Captivity, against ${n} computer player${n === 1 ? '' : 's'}. ${SHARE_URL}`;
}
// The link lives in the text only. Passing it again as `url` makes many messaging apps paste it twice.
export const nativeShareData = (file, S) => ({ files: [file], text: shareMessage(S) });

// The parts of play.css the map needs, because a picture cannot see the page's styles.
const MAP_CSS = `.jk-lab{font:700 11.5px 'Trebuchet MS','Gill Sans',sans-serif;letter-spacing:.04em;fill:#2b2118;paint-order:stroke;stroke:#f7ebca;stroke-width:3.5px;stroke-linejoin:round}
.jk-reg{font:600 15px Georgia,serif;letter-spacing:.12em;fill:#5a4528;paint-order:stroke;stroke:#f7ebca;stroke-width:2px}.jk-reg.mt{font:italic 13px Georgia,serif;letter-spacing:.03em}.jk-reg.rv{font:italic 11px Georgia,serif;letter-spacing:.03em;fill:#2f6275}
.jk-num{font-family:Georgia,serif;font-weight:700;text-anchor:middle}.gone{opacity:.32}.jk-x{fill:none;stroke:#1d1712;stroke-width:5.5;stroke-linecap:round;opacity:.86}`;
const load = (src) => new Promise((ok, no) => { const im = new Image(); im.onload = () => ok(im); im.onerror = () => no(new Error('could not load a picture')); im.src = src; });
function fit(ctx, text, maxW, size, font) { let s = size; do { ctx.font = `700 ${s}px ${font}`; s -= 1; } while (s > 14 && ctx.measureText(text).width > maxW); }

export async function drawShareImage(canvas, S) {
  const [vx, vy, vw, vh] = VIEW.split(' ').map(Number), W = 1200, MX = 40, MW = W - 2 * MX, MH = Math.round(MW * vh / vw), MY = 180;
  const svg = boardSvg(S.players[0].sheet, { bare: true }).replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${MW}" height="${MH}" `).replace('>', `><style>${MAP_CSS}</style>`);
  const [base, over] = await Promise.all([load(BASEMAP), load(`data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`)]);
  const st = E.standings(S), RH = 56, TY = MY + MH + 38, H = TY + 44 + st.length * RH + 76;
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d'), bg = c.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#2a1d15'); bg.addColorStop(1, '#4a3425'); c.fillStyle = bg; c.fillRect(0, 0, W, H);
  c.fillStyle = '#f0b93a'; c.font = `700 54px ${SERIF}`; c.fillText('Journeys of Kingdoms', MX, 78);
  c.textAlign = 'right'; c.fillStyle = '#ecdcbc'; c.font = `italic 30px ${SERIF}`; c.fillText('Crown & Captivity', W - MX, 76); c.textAlign = 'left';
  c.fillStyle = '#fff'; fit(c, headline(S), MW, 40, SANS); c.fillText(headline(S), MX, 142);

  c.fillStyle = '#b99a5e'; c.fillRect(MX - 5, MY - 5, MW + 10, MH + 10);
  c.drawImage(base, vx, vy, vw, vh, MX, MY, MW, MH); c.drawImage(over, MX, MY, MW, MH);

  const col = (j) => (S.bonus ? 435 + j * 114 : 500 + j * 118), BX = 890, FX = 1000, TX = W - MX - 20;
  c.font = `700 22px ${SANS}`; c.textAlign = 'center';
  KEYS.forEach((k, j) => { c.fillStyle = KINGDOMS[k].color; c.beginPath(); c.roundRect ? c.roundRect(col(j) - 53, TY - 20, 106, 36, 8) : c.rect(col(j) - 53, TY - 20, 106, 36); c.fill(); c.fillStyle = '#fff'; c.fillText(KINGDOMS[k].name, col(j), TY + 6); });
  c.fillStyle = '#ecdcbc'; if (S.bonus) c.fillText('First', BX, TY + 6); c.fillText('Failures', FX, TY + 6); c.textAlign = 'right'; c.fillText('Total', TX, TY + 6);
  st.forEach((r, n) => {
    const y = TY + 34 + n * RH, sheet = S.players[r.i].sheet;
    c.fillStyle = r.i === 0 ? 'rgba(240,185,58,.26)' : 'rgba(255,255,255,.08)'; c.fillRect(MX, y, MW, RH - 8);
    c.fillStyle = '#fff'; c.textAlign = 'left'; c.font = `700 28px ${SANS}`; c.fillText(`${r.rank}.  ${r.i === 0 ? 'Me' : r.name}`, MX + 20, y + 34);
    c.textAlign = 'center'; c.font = `600 26px ${SANS}`; KEYS.forEach((k, j) => c.fillText(`${r.by[k]}${E.finished(sheet, k) ? ' ★' : ''}`, col(j), y + 34));
    if (S.bonus) c.fillText(r.first ? `+${r.first}` : '0', BX, y + 34);
    c.fillText(String(r.fails || 0), FX, y + 34); c.textAlign = 'right'; c.fillStyle = '#f0b93a'; c.font = `700 32px ${SERIF}`; c.fillText(String(r.total), TX, y + 35);
  });
  c.textAlign = 'center'; c.fillStyle = '#ecdcbc'; c.font = `600 24px ${SANS}`; c.fillText('★ journey completed   ·   Play free at sdggames.fun/journeys-of-kingdoms/play', W / 2, H - 32);
  return canvas;
}
export const canvasToBlob = (canvas) => new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('could not draw the picture'))), 'image/png'));
