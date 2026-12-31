// Captive to the Word: play online alone or against up to 5 computer players. You are player 0. The rules are in engine.js.
import * as E from './engine.js';
import * as AI from './ai.js';
import * as T from './table.js';
import { CARDS } from './cards-data.js';
import { cardHtml, sheetHtml, miniHtml } from './view.js';
import { drawShareImage, canvasToBlob, nativeShareData, shareMessage, SHARE_URL } from './share.js';

const PREFS = 'sdg-hereistand-prefs-1', ME = 0, BOTS = ['Greta', 'Anselm', 'Lena', 'Konrad', 'Elsbeth'];
const $ = (id) => document.getElementById(id), params = new URLSearchParams(location.search);
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
let S = null, sel = null, picks = [], game = 0, undo = null;
const TABLE = 'sdg-hereistand-table-2';                 // the table in progress, kept so a locked or reloaded phone can carry on
let prefs = { bots: 2, skill: 'steady' };
try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem(PREFS)) }; } catch (e) { /* no saved choices */ }

$('bot-count').value = String(prefs.bots); $('bot-skill').value = prefs.skill;
const skillState = () => { $('bot-skill').disabled = $('bot-count').value === '0'; };
$('bot-count').addEventListener('change', skillState); skillState();
$('start-btn').addEventListener('click', () => {
  if (mode() === 'table') {
    if ($('table-role').value === 'new') { openTable(T.newTable(Math.floor(Math.random() * T.CODES))); return; }
    const seed = T.parseCode($('table-code').value);
    if (seed === null) { $('table-msg').textContent = 'That code doesn’t look right. It has 4 letters and numbers.'; $('table-code').focus(); return; }
    join(seed); return;
  }
  prefs = { bots: Number($('bot-count').value), skill: $('bot-skill').value };
  try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch (e) { /* private mode */ }
  start();
});
$('again-btn').addEventListener('click', () => { if (S.table) { S = null; game++; setup(); } else start(); });
$('back-btn').addEventListener('click', () => { S = undo; undo = null; game++; $('results').hidden = true; render(); });
$('quit-btn').addEventListener('click', () => { S = null; game++; setup(); });
function show(w) { $('setup').hidden = w !== 'setup'; $('game').hidden = w !== 'game'; window.scrollTo(0, 0); }

// ---- same room, own phones -----------------------------------------------------------------------------------------------------
const mode = () => document.querySelector('[name=mode]:checked').value;
function syncSetup() {
  const table = mode() === 'table', joining = table && $('table-role').value === 'join';
  $('bot-fields').hidden = table; $('table-fields').hidden = !table; $('code-wrap').hidden = !joining;
  $('start-btn').textContent = joining ? 'Join the table' : table ? 'Start a table' : 'Start the game';
}
document.querySelectorAll('[name=mode]').forEach((r) => r.addEventListener('change', syncSetup));
$('table-role').addEventListener('change', syncSetup);
$('table-code').addEventListener('keydown', (e) => { if (e.key === 'Enter') $('start-btn').click(); });
function saved() { try { const x = JSON.parse(localStorage.getItem(TABLE)); return x && x.S && x.S.table && !x.S.over ? x : null; } catch (e) { return null; } }
function save() { if (S && S.table) try { localStorage.setItem(TABLE, JSON.stringify({ S, undo })); } catch (e) { /* private mode */ } }
function openTable(state, before = null) { game++; S = state; undo = before; sel = null; $('results').hidden = true; show('game'); render(); }
// Joining a table you are already in picks up your sheet where you left it.
function join(seed) { const x = saved(); if (x && x.S.seed === seed) openTable(x.S, x.undo); else openTable(T.newTable(seed)); }
function setup() {
  const x = saved(), code = params.get('table'), seed = T.parseCode(code), same = x && x.S.seed === seed;
  $('resume').hidden = !x || same; $('invite').hidden = seed === null;
  if (x) { $('resume-text').innerHTML = `Table <b>${T.codeOf(x.S.seed)}</b> is still open on this phone (round ${x.S.round}).`; $('resume-btn').onclick = () => openTable(x.S, x.undo); }
  if (seed !== null) { $('invite-text').innerHTML = `You were invited to table <b>${T.codeOf(seed)}</b>.`; $('invite-btn').textContent = same ? 'Back to the table' : 'Join the table'; $('invite-btn').onclick = () => join(seed); }
  show('setup');
}
const inviteUrl = () => `${SHARE_URL}?table=${T.codeOf(S.seed)}`;
async function invite() {
  const text = `Join my Captive to the Word table (code ${T.codeOf(S.seed)}): ${inviteUrl()}`, say = (t) => { const el = $('invite-msg'); if (el) el.textContent = t; };
  if (navigator.share) { try { await navigator.share({ text }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(inviteUrl()); say('Link copied.'); } catch (e) { say(inviteUrl()); }
}
const full = () => E.empties(S.players[ME].sheet) === 0;
function tableStatus() {
  if (!S.round) return ['Ready when everyone is', 'Share the code. When all the players have joined, count down and flip the first three together.'];
  if (S.phase === 'pick' || S.over) return null;
  const c = S.last.picks[ME], mine = S.last.finished, sheet = S.players[ME].sheet;
  const ask = mine.map(({ line }) => { const L = E.LINES[line], how = sheet.bonus[line]; return `<div class="claim"><span>You finished <b>${L.name}</b>. Say so! Were you first?</span>${[['first', `First: ${L.first}`], ['later', `After someone: ${L.later}`]].map(([h, t]) => `<button type="button" class="btn btn-sm ${how === h ? 'btn-warning' : 'btn-outline-light'}" data-claim="${line}:${h}" aria-pressed="${how === h}">${t}</button>`).join('')}</div>`; }).join('');
  if (full()) return ['Your sheet is full!', `Tell everyone: the game ends after this round.${ask}`];
  return [c === null ? 'You passed' : `You collected ${CARDS[c].name}`, `${ask || 'When everyone is ready, flip the next three together.'}`];
}
function tableBar() {
  const stuck = S.phase !== 'pick' ? ' disabled' : '';
  $('table-bar').hidden = !S.table || S.over; $('table-help').hidden = !S.table || S.over;
  if (!S.table || S.over) return;
  $('table-bar').innerHTML = `<span>Table <b>${T.codeOf(S.seed)}</b></span><button type="button" class="btn btn-sm btn-outline-light" data-act="invite">Share the invite</button><span id="invite-msg" aria-live="polite"></span>` +
    (S.round ? `<span class="step">Out of step?<button type="button" class="btn btn-sm btn-outline-light" data-act="back" aria-label="Previous round"${S.round < 2 ? ' disabled' : stuck}>&minus;</button><button type="button" class="btn btn-sm btn-outline-light" data-act="fwd" aria-label="Next round"${stuck}>+</button></span>` : '');
}
function tableEnd() { undo = structuredClone(S); T.endTable(S); sel = null; render(); finish(); }

function start() {
  game++;
  S = E.newGame({ seed: Number(params.get('seed')) || Math.floor(Math.random() * 1e9) + 1, players: [{ name: 'You' }, ...BOTS.slice(0, prefs.bots).map((name) => ({ name, bot: true }))] });
  $('results').hidden = true; show('game'); next();
}
function next() {
  E.flip(S); sel = null; undo = null;
  picks = S.players.map((P, p) => (P.bot ? AI.pick(S, p, prefs.skill) : null));       // the computer players choose before you do
  render();
}
function choose(card) {
  if (S.table) { undo = structuredClone(S); picks = [null]; }
  picks[ME] = card; E.resolve(S, picks); sel = null; render();
  if (S.over) finish();
}

function status() {
  const atTable = S.table && tableStatus(); if (atTable) return atTable;
  const mine = S.phase === 'pick', can = mine && E.options(S, ME).length;
  if (mine) {
    if (can) return ['Choose a card', `Everyone chooses from the same three. ${sel !== null ? effect(sel) : 'Tap a card, or a glowing name on your sheet.'}`];
    return ['Nothing to collect', 'You have already filled all of these spaces.'];
  }
  const c = S.last.picks[ME], fin = S.last.finished.map((f) => `${f.p === ME ? 'You' : S.players[f.p].name} finished <b>${E.LINES[f.line].name}</b>${S.players.length > 1 ? (f.how === 'first' ? ' first' : '') : ''}: +${f.points}.`);
  return [c === null ? 'You passed' : `You collected ${CARDS[c].name}`, fin.join(' ') || 'No rows or columns were finished this round.'];
}
function effect(card) {
  const sheet = structuredClone(S.players[ME].sheet); sheet.got[CARDS[card].space] = card;
  const done = E.linesOf(CARDS[card].space).filter((l) => E.complete(sheet, l)).map((l) => `${E.LINES[l].name} (+${E.LINES[l][S.done[l] ? 'later' : 'first']})`);
  return `${done.length ? `This finishes ${list(done)}.` : ''}${E.empties(sheet) === 0 ? ' <b>It fills your sheet, so the game ends after this round.</b>' : ''}` || 'This fills an empty space.';
}
function render() {
  if (!S) return;
  save(); tableBar();
  const choosing = S.phase === 'pick', [big, sub] = status(), me = S.players[ME].sheet;
  $('round').textContent = S.table ? (S.round ? `Round ${S.round}` : '') : S.players.length === 1 ? `Round ${S.round} of ${E.SOLO_ROUNDS}` : `Round ${S.round}`;
  $('status').innerHTML = `<div class="big">${big}</div><div class="sub">${sub}</div>`;
  $('tray').innerHTML = S.tray.map((id) => {
    const can = E.canTake(me, id), who = S.last ? S.players.filter((_, p) => S.last.picks[p] === id).map((P) => P.name) : [];
    const foot = who.length ? `<span class="who">Collected by ${list(who.map((n) => (n === 'You' ? 'you' : n)))}</span>` : choosing && !can ? '<span class="who no">You have this space</span>' : '<span class="who">&nbsp;</span>';      // the line is always there, so cards never change size
    return cardHtml(id, { tag: 'button', cls: choosing ? (can ? (sel === id ? 'sel' : '') : 'off') : (S.last.picks[ME] === id ? 'mine' : 'past'), attrs: `type="button" data-card="${id}" aria-pressed="${sel === id}"${choosing && can ? '' : ' disabled'}`, foot });
  }).join('');
  $('acts').innerHTML = choosing
    ? (E.options(S, ME).length ? `<button type="button" class="btn btn-warning btn-lg" data-act="take"${sel === null ? ' disabled' : ''}>${sel === null ? 'Collect a card' : `Collect ${CARDS[sel].name}`}</button><button type="button" class="btn btn-outline-light" data-act="pass">Pass</button>` : '<button type="button" class="btn btn-warning btn-lg" data-act="pass">Pass this round</button>')
    : S.over ? '' : S.table && full() ? '<button type="button" class="btn btn-warning btn-lg" data-act="end">See my score</button><button type="button" class="btn btn-outline-light" data-act="undo">Undo</button>'
    : `<button type="button" class="btn btn-warning btn-lg" data-act="next">Flip the ${S.round ? 'next' : 'first'} three</button>${S.table && undo ? '<button type="button" class="btn btn-outline-light" data-act="undo">Undo</button>' : ''}`;
  if (S.table && S.round && !S.over && !full()) $('acts').innerHTML += '<button type="button" class="btn btn-sm btn-link" data-act="end">Someone filled their sheet: end the game</button>';
  $('sheet').innerHTML = sheetHtml(S, ME, { sel, choosing });
  const sc = E.score(me);
  $('sum').innerHTML = `Bonuses <b>${sc.periods + sc.categories}</b> &minus; ${plural(sc.empty, 'empty space')} <b>${sc.lost}</b> = <b class="tot">${sc.total}</b>`;
  $('rivals').innerHTML = S.players.map((P, p) => (p === ME ? '' : `<div class="rival">${miniHtml(P.sheet)}<div><b>${P.name}</b><small>${16 - E.empties(P.sheet)} of 16</small></div><span class="tot">${E.score(P.sheet).total}</span></div>`)).join('');
}
$('game').addEventListener('click', (e) => {
  const t = e.target.closest('[data-card],[data-el],[data-act],[data-line],[data-claim]'); if (!t || !S) return;
  if (t.dataset.claim) { const [l, how] = t.dataset.claim.split(':'); T.setClaim(S, Number(l), how); render(); return; }
  if (t.dataset.line) { const l = Number(t.dataset.line), how = S.players[ME].sheet.bonus[l]; if (how) T.setClaim(S, l, how === 'first' ? 'later' : 'first'); else T.toggleTaken(S, l); render(); document.querySelector(`[data-line="${l}"]`)?.focus({ preventScroll: true }); return; }
  if (t.dataset.act === 'invite') { invite(); return; }
  if (t.dataset.act === 'end') { tableEnd(); return; }
  if (t.dataset.act === 'undo') { S = undo; undo = null; sel = null; render(); return; }
  if (t.dataset.act === 'back' || t.dataset.act === 'fwd') { T.goToRound(S, S.round + (t.dataset.act === 'fwd' ? 1 : -1)); sel = null; render(); return; }
  if (t.dataset.act === 'take') { if (sel !== null) choose(sel); } else if (t.dataset.act === 'pass') choose(null); else if (t.dataset.act === 'next') { next(); if ($('tray').getBoundingClientRect().top < 0) $('status').scrollIntoView({ behavior: 'smooth' }); } else {
    const id = Number(t.dataset.card ?? t.dataset.el), can = S.phase === 'pick' && S.tray.includes(id) && E.canTake(S.players[ME].sheet, id);
    if (can) { sel = id; render(); document.querySelector(t.dataset.card ? `[data-card="${id}"]` : `[data-el="${id}"]`)?.focus({ preventScroll: true }); } else if (t.dataset.el) { $('look-body').innerHTML = cardHtml(id); $('look').showModal(); }
  }
});
$('look').addEventListener('click', (e) => { if (e.target === $('look')) $('look').close(); });

function finish() {
  const st = E.standings(S), win = st.filter((r) => r.rank === 1), me = st.find((r) => r.i === ME), solo = st.length === 1;
  $('back-btn').hidden = !S.table; $('again-btn').textContent = S.table ? 'New game' : 'Play again';
  const filled = S.players.filter((P) => E.empties(P.sheet) === 0).map((P) => P.name);
  $('result-title').textContent = S.table ? `Your score: ${me.total}` : solo ? `You scored ${me.total}` : me.rank === 1 ? (win.length > 1 ? 'A shared victory!' : 'You win!') : `${list(win.map((r) => r.name))} ${win.length > 1 ? 'win' : 'wins'}`;
  $('result-why').textContent = S.table ? `Compare scores around the table: the highest wins. If it’s a tie, the player with more “first” bonuses wins. You have ${me.firsts}.` : filled.length ? `${list(filled)} filled all 16 spaces in round ${S.round}.` : `${E.SOLO_ROUNDS} rounds have been played.`;
  $('result-table').innerHTML = `<thead><tr><th scope="col">Player</th><th scope="col">Time periods</th><th scope="col">Categories</th><th scope="col">Empty spaces</th><th scope="col">Total</th></tr></thead><tbody>${st.map((r) => `<tr class="${r.i === ME ? 'me' : ''}"><th scope="row">${r.rank}. ${r.name}</th><td>${r.periods}</td><td>${r.categories}</td><td>${r.lost ? `−${r.lost}` : 0}</td><td><b>${r.total}</b></td></tr>`).join('')}</tbody>`;
  $('results').hidden = false; $('results').scrollIntoView({ block: 'start', behavior: 'smooth' });
  mountShare(structuredClone(S));
}
// The finished sheet as a picture. Inside another page's frame (such as a preview) sharing and downloading are blocked.
async function mountShare(snap) {
  const framed = window.self !== window.top, nat = $('share-native'), dl = $('share-dl'), im = $('share-img'), msg = $('share-msg'), tok = game;
  nat.hidden = true; dl.hidden = framed; dl.disabled = true; im.hidden = true; msg.textContent = '';
  $('share-copy').onclick = async () => { try { await navigator.clipboard.writeText(shareMessage(snap)); msg.textContent = 'Copied. Paste it anywhere.'; } catch (e) { msg.textContent = shareMessage(snap); } };
  try {
    const blob = await canvasToBlob(drawShareImage(document.createElement('canvas'), snap));
    if (tok !== game) return;
    if (im.src) URL.revokeObjectURL(im.src);
    im.src = URL.createObjectURL(blob); im.hidden = false; if (framed) msg.textContent = 'To keep the picture, press and hold it (or right-click) and choose Save or Copy.';
    dl.disabled = false; dl.onclick = () => { const a = document.createElement('a'); a.href = im.src; a.download = 'captive-to-the-word.png'; a.click(); };
    const file = new File([blob], 'captive-to-the-word.png', { type: 'image/png' });
    nat.hidden = framed || !(navigator.canShare && navigator.canShare({ files: [file] }));
    nat.onclick = async () => { try { await navigator.share(nativeShareData(file, snap)); } catch (e) { /* cancelled */ } };
  } catch (e) { msg.textContent = 'The picture could not be drawn, but you can still copy the text.'; }
}

syncSetup(); setup();
