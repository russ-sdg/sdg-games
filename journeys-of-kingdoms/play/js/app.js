// Journeys of Kingdoms: play online against 1 to 4 computer players. You are player 0. This page asks, narrates and draws; the rules are in engine.js.
import * as E from './engine.js';
import * as AI from './ai.js';
import { KEYS, KINGDOMS, ROUTES, PLACES, isCrossroad, lastOf } from './board-data.js';
import { boardSvg } from './board.js';
import { drawShareImage, canvasToBlob, nativeShareData, shareMessage } from './share.js';

const PREFS = 'sdg-kingdoms-prefs-2', ME = 0, BOTS = ['Ruth', 'Silas', 'Lydia', 'Titus'];
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const FAST = params.has('fast');                       // ?fast: no pauses (for testing)
const sleep = (ms) => new Promise((r) => setTimeout(r, FAST ? 1 : ms));
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
const list = (a) => (a.length < 2 ? a.join('') : `${a.slice(0, -1).join(', ')} and ${a[a.length - 1]}`);
const place = (m) => ROUTES[m.k][m.i][1], num = (m) => ROUTES[m.k][m.i][0];
const chip = (k, n) => `<b class="jk-chip" style="--c:${KINGDOMS[k].dark};--l:${KINGDOMS[k].light};--b:${KINGDOMS[k].color}">${KINGDOMS[k].name}${n ? ` ${n}` : ''}</b>`;

let S = null, token = 0, ask = null, sel = null, before = null, news = [], status = { big: '', sub: '', mine: false };
let prefs = { bots: 2, skill: 'steady', cross: 'land', bonus: true };
try { prefs = { ...prefs, ...JSON.parse(localStorage.getItem(PREFS)) }; } catch (e) { /* no saved choices */ }

// ---- setup ---------------------------------------------------------------------------------------------------------------------
$('bot-count').value = String(prefs.bots); $('bot-skill').value = prefs.skill; $('bonus').checked = prefs.bonus;
document.querySelectorAll('[name=cross]').forEach((r) => { r.checked = r.value === prefs.cross; });
$('start-btn').addEventListener('click', () => {
  prefs = { bots: Number($('bot-count').value), skill: $('bot-skill').value, cross: document.querySelector('[name=cross]:checked')?.value || 'land', bonus: $('bonus').checked };
  try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch (e) { /* private mode */ }
  start();
});
$('quit-btn').addEventListener('click', () => { token++; ask = null; S = null; show('setup'); });
$('again-btn').addEventListener('click', start);
function show(w) { $('setup').hidden = w !== 'setup'; $('game').hidden = w !== 'game'; window.scrollTo(0, 0); }

function start() {
  const n = prefs.bots + 1, seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9) + 1;
  const players = [{ name: 'You' }, ...BOTS.slice(0, prefs.bots).map((name) => ({ name, bot: true, level: prefs.skill }))];
  S = E.newGame({ seed, players, first: params.has('seed') ? 0 : Math.floor(Math.random() * n), cross: prefs.cross, bonus: prefs.bonus });
  if (params.has('debug')) window.jk = { S, E };
  token++; ask = null; sel = null; before = null; news = [];
  $('log').innerHTML = ''; $('results').hidden = true;
  show('game'); run(token);
}

// ---- the game loop -------------------------------------------------------------------------------------------------------------
async function run(tok) {
  const live = () => tok === token;
  while (live() && !S.over) {
    const mine = S.turn === ME, who = S.players[S.turn].name;
    if (mine) await wait({ kind: 'roll' }, 'Your roll', 'Roll all six dice.');
    else { say(`${who} rolls…`, ''); await sleep(1100); }
    if (!live()) return;
    E.roll(S); news = []; before = null;
    const sum = S.dice.w[0] + S.dice.w[1];
    log(`<b>${mine ? 'You' : who}</b> rolled white ${S.dice.w.join(' + ')} = ${sum}; ${KEYS.map((k) => `${KINGDOMS[k].die} ${S.dice[k]}`).join(', ')}.`, 'roll');

    // 1. the white dice, for everyone at once: the computer players decide before you do
    const picks = S.players.map((P, p) => (P.bot ? AI.pickWhite(S, p, P.level) : null));
    const wm = E.whiteMoves(S.players[ME].sheet, S.dice);
    let act = null;
    if (wm.length) act = await wait({ kind: 'white', moves: wm }, `White dice: ${sum}`, `Mark a ${sum} on any one journey, or pass.${mine ? ' You can use a colored die next.' : ''}`);
    else { say(`White dice: ${sum}`, `None of your journeys can use a ${sum}.`); await sleep(1700); }
    if (!live()) return;
    picks[ME] = act; before = E.copySheet(S.players[ME].sheet);
    picks.forEach((m, p) => tell(p, m, E.white(S, p, m), 'white dice'));
    firsts();

    // 2. one white and one colored die, for the roller only
    let cm = null;
    if (mine) {
      const moves = E.colorMoves(S.players[ME].sheet, S.dice);
      const warn = S.marked ? '' : ` You have not marked anything: passing is a failure (−${E.FAIL_POINTS}).`;
      if (moves.length) cm = await wait({ kind: 'color', moves }, 'One white + one colored die', `Mark the total on that color’s journey, or pass.${warn}`);
      else { say('One white + one colored die', `Nothing you can mark.${S.marked ? '' : ' That is a failure.'}`); await sleep(1700); }
    } else { say(`${who} may use a colored die…`, ''); await sleep(900); cm = AI.pickColor(S, S.turn, S.players[S.turn].level); }
    if (!live()) return;
    const roller = S.turn, r = E.color(S, cm);
    if (cm) tell(roller, cm, r.result, 'a colored die');
    firsts();
    if (r.failed) { const t = `<b>${S.players[roller].name}</b> marked nothing: a failure (−${E.FAIL_POINTS}).`; news.push(t); log(t, 'bad'); }
    render(); await sleep(500);
  }
  if (live()) finish();
}

// Ask the person for a move (or a roll); resolves to the move, or null for a pass.
function wait(what, big, sub) {
  return new Promise((done) => { ask = { ...what, done }; sel = null; status = { big, sub, mine: true }; render(); });
}
function answer(m) { const a = ask; if (!a) return; ask = null; sel = null; a.done(m); }
function say(big, sub) { status = { big, sub, mine: false }; render(); }

function tell(p, m, r, how) {
  const you = p === ME, name = `<b>${S.players[p].name}</b>`;
  if (!m) { if (!you) news.push(`${name} passed on the white dice.`); return; }
  const extra = r.marked.filter((id) => id !== place(m)).map((id) => PLACES[id].name);
  const t = `${name} marked ${chip(m.k, num(m))} ${PLACES[place(m)].name} with ${how}${extra.length ? `, and also ${list(extra)}` : ''}.${r.finished.length ? ` Finished: ${list(r.finished.map((k) => KINGDOMS[k].name))}!` : ''}`;
  news.push(t); log(t, r.finished.length ? 'good' : '');
}
function firsts() {
  S.awards.forEach(({ k, who }) => { const t = `<b>${list(who.map((p) => S.players[p].name))}</b>: first to complete ${chip(k)}, +${E.FIRST_POINTS}!`; news.push(t); log(t, 'good'); });
}
function log(html, cls) { const li = document.createElement('li'); li.className = cls || ''; li.innerHTML = html; $('log').prepend(li); }

// ---- drawing -------------------------------------------------------------------------------------------------------------------
// What choosing this move would do to your sheet, in words.
function effect(m) {
  const me = S.players[ME].sheet, { sheet: s, result: r } = E.preview(S, me, m), out = [];
  out.push(`Marks ${list(r.marked.map((id) => PLACES[id].name))}.`);
  if (r.pulled.length) out.push(`Moves ${list(r.pulled.map((k) => `${KINGDOMS[k].name} on to ${ROUTES[k][s.pos[k]][0]}`))}.`);
  if (r.finished.length) out.push(`Finishes ${list(r.finished.map((k) => KINGDOMS[k].name))}.`);
  const f = r.finished.filter((k) => s.first[k]); if (f.length) out.push(`First to finish: +${E.FIRST_POINTS * f.length}.`);
  if (E.allFinished(s)) out.push('<b>This ends the game after this roll.</b>');
  return { text: out.join(' '), gain: E.score(s).total - E.score(me).total, after: s };
}
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const die = (v, cls, name, off) => `<span class="jk-die ${cls}${off ? ' off' : ''}" role="img" aria-label="${name} die: ${v || 'not rolled'}">${Array.from({ length: 9 }, (_, i) => `<i${v && PIPS[v].includes(i) ? ' class="on"' : ''}></i>`).join('')}</span>`;
function dice() {
  const d = S.dice, ph = S.phase, mine = S.turn === ME;
  const w = [0, 1].map((i) => die(d && d.w[i], 'w', 'White', ph === 'roll'));
  return `<div class="jk-dice" data-roll="${S.rolls}">${w.join('')}<span class="gap"></span>${KEYS.map((k) => die(d && d[k], k, KINGDOMS[k].die, ph === 'roll' || !mine)).join('')}</div>`;
}
function choices() {
  if (!ask) return '';
  if (ask.kind === 'roll') return '<button type="button" class="btn btn-warning btn-lg w-100" data-act="roll">Roll the dice</button>';
  const fx = sel && effect(sel);
  const pass = ask.kind === 'color' && !S.marked ? 'Pass (take a failure)' : 'Pass';
  return `<div class="jk-opts">${ask.moves.map((m) => `<button type="button" class="jk-opt${sel && sel.k === m.k && sel.i === m.i ? ' sel' : ''}" data-move="${m.k}:${m.i}" style="--c:${KINGDOMS[m.k].dark};--l:${KINGDOMS[m.k].light};--b:${KINGDOMS[m.k].color}" aria-pressed="${!!(sel && sel.k === m.k && sel.i === m.i)}"><b>${num(m)}</b><span>${KINGDOMS[m.k].name}<small>${PLACES[place(m)].name}</small></span><em>+${effect(m).gain}</em></button>`).join('')}</div>
    <p class="jk-fx" aria-live="polite">${fx ? fx.text : 'Tap a choice here or a glowing space on the map to see what it does.'}</p>
    <div class="d-flex gap-2"><button type="button" class="btn btn-warning flex-fill" data-act="mark"${sel ? '' : ' disabled'}>${sel ? `Mark ${KINGDOMS[sel.k].name} ${num(sel)}` : 'Mark it'}</button><button type="button" class="btn btn-outline-light" data-act="pass">${pass}</button></div>`;
}
const firstTag = (s, k) => { const st = s.first[k] ? 'won' : S.firsts[k] ? 'lost' : 'open'; return `<u class="${st}" title="First to complete ${KINGDOMS[k].name}: ${{ won: 'earned', lost: 'taken by another player', open: 'still open' }[st]}">+${E.FIRST_POINTS}</u>`; };
function sheetCard(P, p) {
  const s = P.sheet, sc = E.score(s);
  const strip = (k) => `<div class="jk-strip" style="--c:${KINGDOMS[k].dark};--l:${KINGDOMS[k].light};--b:${KINGDOMS[k].color}"><span class="nm">${KINGDOMS[k].name}</span>${ROUTES[k].map(([n, id], i) => `<i class="${E.isMarked(s, k, i) ? 'x' : (s.pos[k] >= i ? 'gone' : '')}${isCrossroad(id) ? ' cr' : ''}${i === lastOf(k) ? ' fin' : ''}" title="${PLACES[id].name}${isCrossroad(id) ? ' (crossroad)' : ''}${E.isMarked(s, k, i) ? ', marked' : ''}">${n}</i>`).join('')}${S.bonus ? firstTag(s, k) : ''}<b>${sc.by[k]}</b></div>`;
  return `<div class="jk-sheet${S.turn === p && !S.over ? ' turn' : ''}"><div class="hd"><span>${P.name}${S.turn === p && !S.over ? ' <small>rolling</small>' : ''}</span><span class="fails" role="img" aria-label="${plural(s.fails, 'failure')}">${Array.from({ length: E.MAX_FAILS }, (_, i) => `<i class="${i < s.fails ? 'on' : ''}"></i>`).join('')}</span><b>${sc.total}</b></div>${KEYS.map(strip).join('')}</div>`;
}
function render() {
  if (!S) return;
  const moves = (ask && ask.moves) || [];
  $('status').className = `jk-status${status.mine ? ' mine' : ''}`;
  $('status').innerHTML = `<div class="big">${status.big}</div><div class="sub">${status.sub}</div>`;
  const old = $('dice').firstElementChild; if (!old || old.dataset.roll !== String(S.rolls) || $('dice').dataset.ph !== S.phase + S.turn) { $('dice').innerHTML = dice(); if (old && old.dataset.roll !== String(S.rolls)) $('dice').firstElementChild.classList.add('tumble'); $('dice').dataset.ph = S.phase + S.turn; }
  $('choices').innerHTML = choices();
  $('news').innerHTML = news.map((t) => `<li>${t}</li>`).join('');
  $('board').innerHTML = boardSvg(S.players[ME].sheet, { moves, sel, before, after: sel ? effect(sel).after : null });
  $('sheets').innerHTML = S.players.map(sheetCard).join('');
}
function act(el) {
  const t = el.closest('[data-move],[data-act]'); if (!t || !ask) return;
  if (t.dataset.move) {
    const [k, i] = t.dataset.move.split(':'); sel = { k, i: Number(i) }; const inMap = !!t.closest('#board'); render();
    document.querySelector(`${inMap ? '#board' : '#choices'} [data-move="${t.dataset.move}"]`)?.focus({ preventScroll: true });
  } else if (t.dataset.act === 'mark') { if (sel) answer(sel); } else answer(null);
}
$('game').addEventListener('click', (e) => act(e.target));
$('board').addEventListener('keydown', (e) => { if ((e.key === 'Enter' || e.key === ' ') && e.target.closest('[data-move]')) { e.preventDefault(); act(e.target); } });

function finish() {
  const st = E.standings(S), win = st.filter((r) => r.rank === 1), you = st.find((r) => r.i === ME);
  const who = S.players[S.endedWho].name, sheet = (r) => S.players[r.i].sheet;
  const why = S.endedBy === 'journeys' ? `${who} completed all four journeys` : `${who} took ${E.MAX_FAILS} failures`;
  say(you.rank === 1 ? (win.length > 1 ? 'A shared victory!' : 'You win!') : `${list(win.map((r) => r.name))} ${win.length > 1 ? 'win' : 'wins'}`, `${why}, after ${plural(S.rolls, 'roll')}.`);
  $('result-table').innerHTML = `<thead><tr><th scope="col">Player</th><th scope="col">Total</th>${KEYS.map((k) => `<th scope="col">${chip(k)}</th>`).join('')}${S.bonus ? '<th scope="col">First</th>' : ''}<th scope="col">Failures</th></tr></thead><tbody>${st.map((r) => `<tr class="${r.i === ME ? 'me' : ''}"><th scope="row">${r.rank}. ${r.name}</th><td><b>${r.total}</b></td>${KEYS.map((k) => `<td>${r.by[k]} <small>(${E.count(sheet(r), k)}${E.finished(sheet(r), k) ? '★' : ''})</small></td>`).join('')}${S.bonus ? `<td>${r.first}</td>` : ''}<td>${r.fails || 0}</td></tr>`).join('')}</tbody>`;
  mountShare(structuredClone(S));
  $('results').hidden = false; $('results').scrollIntoView({ block: 'nearest', behavior: 'smooth' });
}

// Share the result as a picture: the share sheet where the browser offers it, plus a download and copyable text (which has the link).
// Inside another page's frame (such as a preview) sharing and downloading are blocked, so only the picture and the text are offered.
async function mountShare(snap) {
  const framed = window.self !== window.top, nat = $('share-native'), dl = $('share-dl'), im = $('share-img'), msg = $('share-msg'), tok = token;
  nat.hidden = true; dl.hidden = framed; dl.disabled = true; im.hidden = true; msg.textContent = 'Drawing your result picture…';
  $('share-copy').onclick = async () => { try { await navigator.clipboard.writeText(shareMessage(snap)); msg.textContent = 'Copied. Paste it anywhere.'; } catch (e) { msg.textContent = shareMessage(snap); } };
  try {
    const blob = await canvasToBlob(await drawShareImage(document.createElement('canvas'), snap));
    if (tok !== token) return;                                     // a new game has started
    if (im.src) URL.revokeObjectURL(im.src);
    im.src = URL.createObjectURL(blob); im.hidden = false; msg.textContent = framed ? 'To keep the picture, press and hold it (or right-click) and choose Save or Copy.' : '';
    dl.disabled = false; dl.onclick = () => { const a = document.createElement('a'); a.href = im.src; a.download = 'journeys-of-kingdoms.png'; a.click(); };
    const file = new File([blob], 'journeys-of-kingdoms.png', { type: 'image/png' });
    nat.hidden = framed || !(navigator.canShare && navigator.canShare({ files: [file] }));
    nat.onclick = async () => { try { await navigator.share(nativeShareData(file, snap)); } catch (e) { /* cancelled */ } };
  } catch (e) { msg.textContent = 'The picture could not be drawn, but you can still copy the text.'; }
}
