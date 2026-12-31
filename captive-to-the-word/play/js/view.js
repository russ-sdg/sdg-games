// Captive to the Word: the HTML for cards, the score sheet and the category icons.
import { PERIODS, CATEGORIES, CARDS, inSpace } from './cards-data.js';
import { LINES, canTake, complete } from './engine.js';

const PATHS = {
  people: '<circle cx="12" cy="7.5" r="4.5"/><path d="M3 21.5c0-5 4-8 9-8s9 3 9 8z"/>',
  places: '<path fill-rule="evenodd" d="M12 1.5a8 8 0 0 0-8 8c0 5.6 8 13 8 13s8-7.4 8-13a8 8 0 0 0-8-8zm0 5a3 3 0 1 1 0 6 3 3 0 0 1 0-6z"/>',
  events: '<path fill-rule="evenodd" d="M6 1.5h2.5V4h7V1.5H18V4h3.5v18h-19V4H6zM5 9.5v10h14v-10zM7 12h4v4H7z"/>',
  ideas: '<path d="M12 1.5a7.5 7.5 0 0 0-4.5 13.5c.9.7 1.300 1.5 1.300 2.5h6.400c0-1 .4-1.800 1.300-2.5A7.5 7.5 0 0 0 12 1.5zM8.800 18.800h6.400v1.700H8.800zM10 21.5h4v1.300h-4z"/>',
};
export const icon = (id) => `<svg class="hs-ic" viewBox="0 0 24 24" aria-hidden="true">${PATHS[id]}</svg>`;
export const tint = (r) => `--c:${PERIODS[r].color};--l:${PERIODS[r].light}`;

export function cardHtml(id, { tag = 'div', cls = '', attrs = '', foot = '' } = {}) {
  const c = CARDS[id], p = PERIODS[c.period], k = CATEGORIES[c.cat];
  return `<${tag} class="hs-card ${cls}" style="${tint(c.period)}" ${attrs}><span class="top"><b>${c.name}</b><span class="cat">${icon(k.id)}<span class="visually-hidden">${k.name}</span></span></span>` +
    `<span class="mid"><em>${c.when}</em><span>${c.text}</span>${foot}</span><span class="bar">${p.name}<small>${p.until}</small></span></${tag}>`;
}

// The bonus numbers at the end of a line: circled if earned, crossed out once the first-place points are gone.
function bonus(S, sheet, l) {
  const L = LINES[l], how = sheet.bonus[l], gone = S.done[l] && how !== 'first';
  const say = how ? `${L.name} complete: ${L[how]} points` : `${L.name}: ${gone ? `${L.later} points, the first bonus is taken` : `${L.first} points if first, ${L.later} after that`}`;
  const tag = S.table && !S.over ? 'button' : 'span';           // at a shared table you can tap a bonus to change it
  return `<${tag}${tag === 'button' ? ` type="button" data-line="${l}"` : ''} class="bon${how ? ' got' : ''}" title="${say}"><i class="${how === 'first' ? 'circ' : ''}${gone ? ' gone' : ''}">${L.first}</i><i class="${how === 'later' ? 'circ' : ''}">${L.later}</i><span class="visually-hidden">${say}</span></${tag}>`;
}
export function sheetHtml(S, p, { sel = null, choosing = false } = {}) {
  const sheet = S.players[p].sheet, tray = S.phase === 'flip' && !S.last ? [] : S.tray;
  const cell = (r, c) => {
    const got = sheet.got[r * 4 + c], fresh = S.last && S.last.picks[p] === got && got !== null;
    return `<div class="cell${got !== null ? ' full' : ''}" role="group" aria-label="${PERIODS[r].name}, ${CATEGORIES[c].name}">${inSpace(r * 4 + c).map((id) => {
      const can = choosing && tray.includes(id) && canTake(sheet, id);
      return `<button type="button" class="el${got === id ? ` circ${fresh ? ' fresh' : ''}` : ''}${can ? ' can' : ''}${sel === id ? ' sel' : ''}" data-el="${id}"${got === id ? ' aria-label="' + CARDS[id].name + ', collected"' : ''}>${CARDS[id].name}</button>`;
    }).join('')}</div>`;
  };
  return `<div class="hs-sheet"><div class="heads">${CATEGORIES.map((c) => `<span>${icon(c.id)} ${c.name}</span>`).join('')}<span></span></div>${PERIODS.map((P, r) =>
    `<div class="per${complete(sheet, r) ? ' done' : ''}" style="${tint(r)}"><div class="pbar"><b>${P.name}</b> ${P.until}</div><div class="cells">${[0, 1, 2, 3].map((c) => cell(r, c)).join('')}${bonus(S, sheet, r)}</div></div>`).join('')}
    <div class="feet">${CATEGORIES.map((c, i) => bonus(S, sheet, 4 + i)).join('')}<span></span></div></div>`;
}
export const miniHtml = (sheet) => `<span class="mini" role="img" aria-label="${sheet.got.filter((g) => g !== null).length} of 16 spaces filled">${sheet.got.map((g, s) => `<i style="${tint(Math.floor(s / 4))}"${g !== null ? ' class="on"' : ''}></i>`).join('')}</span>`;
