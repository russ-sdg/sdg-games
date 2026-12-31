// Shareable result picture: your finished sheet and everyone's scores. You are player 0.
import * as E from './engine.js';
import { PERIODS, CATEGORIES, CARDS } from './cards-data.js';

export const SHARE_URL = 'https://sdggames.fun/captive-to-the-word/play/';
const SERIF = 'Georgia, "Times New Roman", serif';
const points = (n) => `${n} point${Math.abs(n) === 1 ? '' : 's'}`;
const ORD = ['', '1st', '2nd', '3rd', '4th', '5th', '6th'];
export function headline(S) {
  const st = E.standings(S), me = st.find((r) => r.i === 0), tied = st.filter((r) => r.rank === me.rank).length > 1;
  if (S.table) return `I scored ${points(me.total)}.`;
  if (st.length === 1) return `I scored ${points(me.total)}, playing solo.`;
  if (me.rank === 1) return tied ? `I shared the win with ${points(me.total)}!` : `I won with ${points(me.total)}!`;
  return `I scored ${points(me.total)} and ${tied ? 'tied for' : 'finished'} ${ORD[me.rank]} of ${st.length}.`;
}
export const shareMessage = (S) => `${headline(S)} Captive to the Word, a flip-and-write game about the life of Martin Luther. ${SHARE_URL}`;
export const nativeShareData = (file, S) => ({ files: [file], text: shareMessage(S) });       // the link is in the text only, so it is not pasted twice

function wrap(c, text, w) { const out = []; let line = ''; text.split(' ').forEach((t) => { if (line && c.measureText(`${line} ${t}`).width > w) { out.push(line); line = t; } else line = line ? `${line} ${t}` : t; }); return [...out, line]; }
export function drawShareImage(canvas, S) {
  const st = E.standings(S), W = 1200, M = 40, X = 230, CW = 205, RH = 104, Y = 215, SY = Y + 4 * RH + 80, H = SY + st.length * 50 + 70, sheet = S.players[0].sheet;
  canvas.width = W; canvas.height = H;
  const c = canvas.getContext('2d');
  c.fillStyle = '#231a14'; c.fillRect(0, 0, W, H);
  c.fillStyle = '#e9c46a'; c.font = `700 58px ${SERIF}`; c.fillText('Captive to the Word', M, 82);
  c.textAlign = 'right'; c.fillStyle = '#e8dcc4'; c.font = `italic 28px ${SERIF}`; c.fillText('The Life of Martin Luther', W - M, 80); c.textAlign = 'left';
  c.fillStyle = '#fff'; c.font = `700 34px ${SERIF}`; c.fillText(headline(S), M, 140);
  c.textAlign = 'center'; c.font = `700 24px ${SERIF}`; c.fillStyle = '#e8dcc4'; CATEGORIES.forEach((k, i) => c.fillText(k.name, X + CW * (i + .5), Y - 18));
  const bon = (l, x, y) => { const h = sheet.bonus[l]; c.fillStyle = h ? '#e9c46a' : '#8d7f6c'; c.font = `700 30px ${SERIF}`; c.fillText(h ? `+${E.LINES[l][h]}` : '–', x, y); };
  PERIODS.forEach((p, r) => {
    const y = Y + r * RH; c.fillStyle = p.color; c.fillRect(M, y, X - M - 6, RH - 6);
    c.fillStyle = '#fff'; c.font = `700 27px ${SERIF}`; c.fillText(p.name, (M + X - 6) / 2, y + 44); c.font = `20px ${SERIF}`; c.fillText(p.until, (M + X - 6) / 2, y + 74);
    CATEGORIES.forEach((_, i) => {
      const got = sheet.got[r * 4 + i], x = X + i * CW; c.fillStyle = got === null ? '#4a3d33' : p.light; c.fillRect(x, y, CW - 6, RH - 6);
      if (got === null) return;
      c.fillStyle = p.color; c.font = `700 22px ${SERIF}`; const ls = wrap(c, CARDS[got].name, CW - 26); ls.forEach((t, n) => c.fillText(t, x + (CW - 6) / 2, y + RH / 2 + 5 + (n - (ls.length - 1) / 2) * 27));
    });
    bon(r, X + 4 * CW + 55, y + RH / 2 + 6);
  });
  CATEGORIES.forEach((_, i) => bon(4 + i, X + CW * (i + .5), Y + 4 * RH + 32));
  st.forEach((r, n) => { const y = SY + n * 50; c.fillStyle = r.i === 0 ? '#5a4630' : '#33271e'; c.fillRect(M, y, W - 2 * M, 44); c.fillStyle = '#fff'; c.font = `700 25px ${SERIF}`; c.textAlign = 'left'; c.fillText(`${r.rank}.  ${r.i === 0 ? 'Me' : r.name}`, M + 18, y + 31); c.textAlign = 'right'; c.fillStyle = '#e9c46a'; c.fillText(String(r.total), W - M - 18, y + 31); });
  c.textAlign = 'center'; c.fillStyle = '#e8dcc4'; c.font = `22px ${SERIF}`; c.fillText('Play free at sdggames.fun/captive-to-the-word/play', W / 2, H - 26);
  return canvas;
}
export const canvasToBlob = (canvas) => new Promise((ok, no) => canvas.toBlob((b) => (b ? ok(b) : no(new Error('could not draw the picture'))), 'image/png'));
