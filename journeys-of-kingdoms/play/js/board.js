// Draws the board as SVG (a string) for one sheet. Positions, numbers and labels all come from board-data.js.
import { isMarked } from './engine.js';
import { KEYS, KINGDOMS, ROUTES, PLACES, ON, RIVERS, isCrossroad, lastOf } from './board-data.js';

export const VIEW = '80 178 1142 616';
const R = 20;
const star = (r) => Array.from({ length: 10 }, (_, j) => { const a = -Math.PI / 2 + j * Math.PI / 5, q = j % 2 ? r * 0.52 : r; return `${(q * Math.cos(a)).toFixed(1)},${(q * Math.sin(a)).toFixed(1)}`; }).join(' ');
const spot = (k, i) => { const P = PLACES[ROUTES[k][i][1]], [dx, dy] = (P.at && P.at[k]) || [0, 0]; return [P.x + dx, P.y + dy]; };
const f1 = (n) => n.toFixed(1);

function routes() {
  let under = '', over = '', arrows = '';
  for (const k of KEYS) {
    const pts = ROUTES[k].map((_, i) => spot(k, i)), d = 'M' + pts.map((p) => p.join(' ')).join(' L');
    under += `<path d="${d}" stroke="#fffaf0" stroke-width="7.5" opacity=".8"/>`;
    over += `<path d="${d}" stroke="${KINGDOMS[k].color}" stroke-width="4"/>`;
    for (let i = 0; i + 1 < pts.length; i++) {                   // an arrow half way along the part of the line that shows
      const [a, b] = [pts[i], pts[i + 1]], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L;
      const edge = (id, p, s) => { const P = PLACES[id]; if (!P.r) return R; const cx = P.x - p[0], cy = P.y - p[1], t = cx * ux * s + cy * uy * s; return t + Math.sqrt(Math.max(0, P.r * P.r - (cx * cx + cy * cy - t * t))); };
      const from = edge(ROUTES[k][i][1], a, 1), to = L - edge(ROUTES[k][i + 1][1], b, -1);
      if (to - from < 13) continue;
      const m = (from + to) / 2;
      arrows += `<path d="M-6 -7 L7 0 L-6 7 L-3 0 Z" fill="${KINGDOMS[k].dark}" stroke="#fffaf0" stroke-width="1.2" transform="translate(${f1(a[0] + ux * m)} ${f1(a[1] + uy * m)}) rotate(${f1(Math.atan2(uy, ux) * 180 / Math.PI)})"/>`;
    }
  }
  return `<g fill="none" stroke-linejoin="round" stroke-linecap="round">${under}${over}</g>${arrows}`;
}

function label([lines, dx, dy, anchor], P) {
  return `<text class="jk-lab" text-anchor="${anchor}" x="${P.x + dx}" y="${P.y + dy}">${lines.map((t, i) => `<tspan x="${P.x + dx}" dy="${i ? 12.5 : 0}">${t}</tspan>`).join('')}</text>`;
}
const region = (t, x, y, rot, cls = '') => `<text class="jk-reg ${cls}" text-anchor="middle" transform="translate(${x} ${y}) rotate(${rot})">${t}</text>`;

export const BASEMAP = 'assets/basemap.webp';
const art = `<image href="${BASEMAP}" x="0" y="0" width="1248" height="832"/>`;
const scenery = `<g fill="none" stroke="#5f93a6" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity=".85">${RIVERS.map((d) => `<path d="${d}"/>`).join('')}</g>
  <ellipse cx="480" cy="436" rx="3.2" ry="5" fill="#a9cbd6" stroke="#5f93a6"/><ellipse cx="477" cy="505" rx="4" ry="12" fill="#a9cbd6" stroke="#5f93a6"/>
  ${region('Taurus Mountains', 478, 222, -36, 'mt')}${region('Zagros Mountains', 966, 330, 41, 'mt')}${region('BABYLONIA', 951, 515, 17)}${region('Nile', 262, 742, 52, 'rv')}${region('Euphrates', 700, 361, 24, 'rv')}${region('Tigris', 795, 335, 72, 'rv')}`;

// One number: a circle, a square where a journey starts, a star where it finishes.
function shape(k, i, big) {
  const c = KINGDOMS[k], st = `fill="${c.light}" stroke="${c.color}"`;
  if (i === lastOf(k)) return `<polygon points="${star(big ? 30 : 24)}" ${st} stroke-width="2.6" stroke-linejoin="round"/>`;
  if (i === 0) return big ? `<rect x="-18" y="-18" width="36" height="36" rx="4" ${st} stroke-width="3"/>` : `<rect x="-13" y="-14" width="26" height="28" rx="3" ${st} stroke-width="2.6"/>`;
  return big ? `<circle r="${R}" ${st} stroke-width="3"/>` : `<circle r="14.5" ${st} stroke-width="1.6"/>`;
}

// moves: spaces that can be chosen now. sel: the chosen one. before: the sheet before the latest marks (they are highlighted). after: the sheet the chosen move would leave (previewed).
// While there is something to choose the map is dimmed and the spaces you can mark are drawn above the shade. bare: leave out the map picture (for the share image).
export function boardSvg(sheet, { moves = [], sel = null, before = null, after = null, bare = false } = {}) {
  const at = (k, i, m) => m && m.k === k && m.i === i;
  const x = (k, i, marked, cross) => {                            // every number has its own X, so an unfinished star on a marked crossroad stays clear
    const ghost = !marked && after && isMarked(after, k, i), s = cross ? 12 : 16; if (!marked && !ghost) return '';
    return `<path class="jk-x${ghost ? ' ghost' : before && !isMarked(before, k, i) ? ' fresh' : ''}" d="M${-s} ${-s} L${s} ${s} M${s} ${-s} L${-s} ${s}"/>`;
  };
  let out = '', top = '';
  for (const [id, P] of Object.entries(PLACES)) {
    const cross = isCrossroad(id), ks = Object.keys(ON[id]).filter((k) => k in KINGDOMS);
    let g = cross ? `<circle r="${P.r}" fill="#fffdf6" stroke="#2b2118" stroke-width="3"/>` : '';
    for (const k of ks) {
      const i = ON[id][k], [dx, dy] = cross ? P.at[k] : [0, 0], can = moves.some((m) => at(k, i, m)), marked = isMarked(sheet, k, i), gone = !marked && sheet.pos[k] >= i;
      const fin = i === lastOf(k), n = ROUTES[k][i][0];
      const inner = `${shape(k, i, !cross)}<text class="jk-num" y="${fin ? (cross ? 5.5 : 7) : (cross ? 6.5 : 8)}" font-size="${fin ? (cross ? 16 : 20) : (cross ? 19 : 24)}" fill="${KINGDOMS[k].dark}">${n}</text>`;
      const mk = x(k, i, marked, cross), r = cross ? 20 : R + 5;
      if (can) top += `<g transform="translate(${P.x + dx} ${P.y + dy})" class="can${at(k, i, sel) ? ' sel' : ''}" data-move="${k}:${i}" role="button" tabindex="0" aria-label="Mark ${KINGDOMS[k].name} ${n}, ${P.name}"><circle class="glow" r="${r + 5}"/><circle class="ring" r="${r}"/>${inner}${mk}</g>`;
      else { g += `<g transform="translate(${dx} ${dy})"${gone ? ' class="gone"' : ''}>${inner}${mk}</g>`; if (mk && !marked) top += `<g transform="translate(${P.x + dx} ${P.y + dy})">${inner}${mk}</g>`; }
    }
    out += `<g transform="translate(${P.x} ${P.y})">${g}</g>`;
  }
  return `<svg viewBox="${VIEW}" role="group" aria-label="Your map: four journeys across the ancient Near East">${bare ? '' : art}${scenery}${routes()}${Object.values(PLACES).map((P) => label(P.label, P)).join('')}${out}${moves.length ? `<rect class="jk-shade" x="80" y="178" width="1142" height="616"/>${top}` : ''}</svg>`;
}
