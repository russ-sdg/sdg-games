// Here I Stand: play online alone or against up to 5 computer players. You are player 0. The rules are in engine.js.
import * as E from './engine.js';
import * as AI from './ai.js';
import { CARDS } from './cards-data.js';
import { cardHtml, sheetHtml, miniHtml } from './view.js';
import { drawShareImage, canvasToBlob, nativeShareData, shareMessage } from './share.js';

const PREFS = 'sdg-hereistand-prefs-1', ME = 0, BOTS = ['Greta', 'Anselm', 'Lena', 'Konrad', 'Elsbeth'];
const $ = (id) => document.getElementById(id), params = new URLSearchParams(location.search);
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
let S = null, sel = null, picks = [], game = 0;
let prefs = { bots: 2, skill: 'steady' };
try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem(PREFS)) }; } catch (e) { /* no saved choices */ }

$('bot-count').value = String(prefs.bots); $('bot-skill').value = prefs.skill;
const skillState = () => { $('bot-skill').disabled = $('bot-count').value === '0'; };
$('bot-count').addEventListener('change', skillState); skillState();
$('start-btn').addEventListener('click', () => {
  prefs = { bots: Number($('bot-count').value), skill: $('bot-skill').value };
  try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch (e) { /* private mode */ }
  start();
});
$('again-btn').addEventListener('click', start);
$('quit-btn').addEventListener('click', () => { S = null; game++; show('setup'); });
function show(w) { $('setup').hidden = w !== 'setup'; $('game').hidden = w !== 'game'; window.scrollTo(0, 0); }

function start() {
  game++;
  S = E.newGame({ seed: Number(params.get('seed')) || Math.floor(Math.random() * 1e9) + 1, players: [{ name: 'You' }, ...BOTS.slice(0, prefs.bots).map((name) => ({ name, bot: true }))] });
  $('results').hidden = true; show('game'); next();
}
function next() {
  E.flip(S); sel = null;
  picks = S.players.map((P, p) => (P.bot ? AI.pick(S, p, prefs.skill) : null));       // the computer players choose before you do
  render();
}
function choose(card) {
  picks[ME] = card; E.resolve(S, picks); sel = null; render();
  if (S.over) finish();
}

function status() {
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
  const choosing = S.phase === 'pick', [big, sub] = status(), me = S.players[ME].sheet;
  $('round').textContent = S.players.length === 1 ? `Round ${S.round} of ${E.SOLO_ROUNDS}` : `Round ${S.round}`;
  $('status').innerHTML = `<div class="big">${big}</div><div class="sub">${sub}</div>`;
  $('tray').innerHTML = S.tray.map((id) => {
    const can = E.canTake(me, id), who = S.last ? S.players.filter((_, p) => S.last.picks[p] === id).map((P) => P.name) : [];
    const foot = who.length ? `<span class="who">Collected by ${list(who.map((n) => (n === 'You' ? 'you' : n)))}</span>` : choosing && !can ? '<span class="who no">You have this space</span>' : '<span class="who">&nbsp;</span>';      // the line is always there, so cards never change size
    return cardHtml(id, { tag: 'button', cls: choosing ? (can ? (sel === id ? 'sel' : '') : 'off') : (S.last.picks[ME] === id ? 'mine' : 'past'), attrs: `type="button" data-card="${id}" aria-pressed="${sel === id}"${choosing && can ? '' : ' disabled'}`, foot });
  }).join('');
  $('acts').innerHTML = choosing
    ? (E.options(S, ME).length ? `<button type="button" class="btn btn-warning btn-lg" data-act="take"${sel === null ? ' disabled' : ''}>${sel === null ? 'Collect a card' : `Collect ${CARDS[sel].name}`}</button><button type="button" class="btn btn-outline-light" data-act="pass">Pass</button>` : '<button type="button" class="btn btn-warning btn-lg" data-act="pass">Pass this round</button>')
    : (S.over ? '' : '<button type="button" class="btn btn-warning btn-lg" data-act="next">Flip the next three</button>');
  $('sheet').innerHTML = sheetHtml(S, ME, { sel, choosing });
  const sc = E.score(me);
  $('sum').innerHTML = `Bonuses <b>${sc.periods + sc.categories}</b> &minus; ${plural(sc.empty, 'empty space')} <b>${sc.lost}</b> = <b class="tot">${sc.total}</b>`;
  $('rivals').innerHTML = S.players.map((P, p) => (p === ME ? '' : `<div class="rival">${miniHtml(P.sheet)}<div><b>${P.name}</b><small>${16 - E.empties(P.sheet)} of 16</small></div><span class="tot">${E.score(P.sheet).total}</span></div>`)).join('');
}
$('game').addEventListener('click', (e) => {
  const t = e.target.closest('[data-card],[data-el],[data-act]'); if (!t || !S) return;
  if (t.dataset.act === 'take') { if (sel !== null) choose(sel); } else if (t.dataset.act === 'pass') choose(null); else if (t.dataset.act === 'next') { next(); if ($('tray').getBoundingClientRect().top < 0) $('status').scrollIntoView({ behavior: 'smooth' }); } else {
    const id = Number(t.dataset.card ?? t.dataset.el), can = S.phase === 'pick' && S.tray.includes(id) && E.canTake(S.players[ME].sheet, id);
    if (can) { sel = id; render(); document.querySelector(t.dataset.card ? `[data-card="${id}"]` : `[data-el="${id}"]`)?.focus({ preventScroll: true }); } else if (t.dataset.el) { $('look-body').innerHTML = cardHtml(id); $('look').showModal(); }
  }
});
$('look').addEventListener('click', (e) => { if (e.target === $('look')) $('look').close(); });

function finish() {
  const st = E.standings(S), win = st.filter((r) => r.rank === 1), me = st.find((r) => r.i === ME), solo = st.length === 1;
  const full = S.players.filter((P) => E.empties(P.sheet) === 0).map((P) => P.name);
  $('result-title').textContent = solo ? `You scored ${me.total}` : me.rank === 1 ? (win.length > 1 ? 'A shared victory!' : 'You win!') : `${list(win.map((r) => r.name))} ${win.length > 1 ? 'win' : 'wins'}`;
  $('result-why').textContent = full.length ? `${list(full)} filled all 16 spaces in round ${S.round}.` : `${E.SOLO_ROUNDS} rounds have been played.`;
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
    dl.disabled = false; dl.onclick = () => { const a = document.createElement('a'); a.href = im.src; a.download = 'here-i-stand.png'; a.click(); };
    const file = new File([blob], 'here-i-stand.png', { type: 'image/png' });
    nat.hidden = framed || !(navigator.canShare && navigator.canShare({ files: [file] }));
    nat.onclick = async () => { try { await navigator.share(nativeShareData(file, snap)); } catch (e) { /* cancelled */ } };
  } catch (e) { msg.textContent = 'The picture could not be drawn, but you can still copy the text.'; }
}
