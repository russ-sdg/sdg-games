// Chronicles: play online against 1 to 5 computer players, or solo for points. You are seat 0. A Bible event is read out (no year); the player
// whose turn it is places it on their own timeline, and a miss passes it to the next player. This page narrates each try.
import * as E from './engine.js?v=20261216';
import * as AI from './ai.js?v=20261216';
import { CARDS, THEMES } from './deck-data.js?v=20261216';
import { drawShareImage, canvasToBlob, nativeShareData, shareMessage } from './share.js?v=20261216';

const PREFS = 'sdg-chronicles-prefs-1';
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const FAST = params.has('fast');                      // ?fast: no pauses (for testing)
const AUTO = params.has('auto');                      // ?auto: the computer plays your seat too (for testing)
const ME = 0;
const BOTS = ['Mark', 'Luke', 'John', 'Ruth', 'Paul'];
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, FAST ? 1 : ms));
const label = (id) => { const c = CARDS[id]; return `${c.year} ${c.era}${c.letter ? ' ' + c.letter : ''}`; };
const themeOf = (id) => THEMES[CARDS[id].t];

let S = null, token = 0, waiting = null, fresh = null;
let hints = { theme: false, verse: false };            // what the player has asked to see about the event being tried (reset for each event)
let prefs = Object.assign({ mode: 'vs', bots: 2, skill: 'steady', target: 10, order: 'strict', themes: null }, (() => { try { return JSON.parse(localStorage.getItem(PREFS)); } catch (e) { return null; } })() || {});

// ---- setup ---------------------------------------------------------------------------------------------------------------------
$('mode').value = params.has('solo') ? 'solo' : prefs.mode; $('bot-count').value = String(prefs.bots); $('bot-skill').value = prefs.skill; $('target').value = String(prefs.target); $('order').value = prefs.order;
const BEST = 'sdg-chronicles-best-1';
const bestKey = () => `${S.target}-${S.strict ? 's' : 'e'}${S.themes ? '-t' + S.themes.join('') : ''}`;
const getBest = (k) => { try { return (JSON.parse(localStorage.getItem(BEST)) || {})[k] ?? null; } catch (e) { return null; } };
const setBest = (k, v) => { try { const o = JSON.parse(localStorage.getItem(BEST)) || {}; o[k] = v; localStorage.setItem(BEST, JSON.stringify(o)); } catch (e) { /* private mode */ } };
// Theme packs: tick the ones to play with (one to all; all by default). The last one ticked can't be unticked.
const themeBox = $('themes');
themeBox.innerHTML = THEMES.map((t, i) => `<label class="ch-theme" style="--tc:${t.color}"><input type="checkbox" class="form-check-input" value="${i}" checked /><span>${esc(t.name)}</span></label>`).join('');
const themeInputs = [...themeBox.querySelectorAll('input')];
const chosenThemes = () => { const v = themeInputs.filter((x) => x.checked).map((x) => Number(x.value)); return v.length === THEMES.length ? null : v; };
const wantThemes = Array.isArray(prefs.themes) ? prefs.themes.filter((i) => i >= 0 && i < THEMES.length) : null;
if (wantThemes && wantThemes.length) themeInputs.forEach((x) => { x.checked = wantThemes.includes(Number(x.value)); });
function syncThemes(e) {
  const on = themeInputs.filter((x) => x.checked);
  if (!on.length && e) e.target.checked = true;
  const n = themeInputs.filter((x) => x.checked).length, cards = CARDS.filter((c) => themeInputs[c.t].checked).length;
  $('themes-count').textContent = n === THEMES.length ? `All ${n} themes, ${cards} events` : `${n} of ${THEMES.length} themes, ${cards} events`;
  $('themes-all').hidden = n === THEMES.length;
}
themeInputs.forEach((x) => x.addEventListener('change', syncThemes));
$('themes-all').addEventListener('click', () => { themeInputs.forEach((x) => { x.checked = true; }); syncThemes(); });
syncThemes();
function syncMode() {
  const solo = $('mode').value === 'solo';
  document.querySelectorAll('.vs-only').forEach((el) => { el.hidden = solo; });
  $('target-label').textContent = solo ? 'Timeline length' : 'First to';
  $('solo-help').hidden = !solo;
  $('solo-help').firstElementChild.innerHTML = `<h2 class="h6">Solo scoring</h2><p>Every event is tried once. Build a timeline of <b>${$('target').value} cards</b> and score as you go:</p>
    <ul class="mb-2"><li><b>+${E.POINTS.right}</b> for a right answer with no clue.</li><li><b>&minus;${E.POINTS.perClue}</b> from that for each clue you ask for (the theme, the verse reference): <b>+${E.POINTS.right - E.POINTS.perClue}</b> with one, <b>+${E.POINTS.right - 2 * E.POINTS.perClue}</b> with both.</li>
    <li><b>&minus;${-E.POINTS.wrong}</b> for a wrong answer. A wrong card is thrown away, so it does not join your timeline. <b>&minus;${-E.POINTS.wrongLetter}</b> if you had the right year but the letters out of order.</li></ul>
    <p class="mb-0">Your best score for each setting is kept on this device.</p>`;
}
$('mode').addEventListener('change', syncMode); $('target').addEventListener('change', syncMode); syncMode();
$('start-btn').addEventListener('click', () => {
  prefs = { mode: $('mode').value, bots: Number($('bot-count').value), skill: $('bot-skill').value, target: Number($('target').value), order: $('order').value, themes: chosenThemes() };
  try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch (e) { /* private mode */ }
  start();
});
$('quit-btn').addEventListener('click', () => { token++; waiting = null; S = null; show('setup'); });
$('result').addEventListener('close', () => { if ($('result').returnValue === 'again') start(); $('result').returnValue = ''; });
function show(w) { $('setup').hidden = w !== 'setup'; $('game').hidden = w !== 'game'; window.scrollTo(0, 0); }

function start() {
  if (prefs.mode === 'solo') return startSolo();
  $('scorebar').hidden = true; $('others').hidden = false; $('others-h').hidden = false;
  const seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9) + 1;
  const players = [{ name: 'You', bot: AUTO, manual: !AUTO, level: AUTO ? 'steady' : null }, ...Array.from({ length: prefs.bots }, (_, i) => ({ name: BOTS[i], bot: true, level: prefs.skill }))];
  S = E.newGame({ seed, players, target: prefs.target, strict: prefs.order === 'strict', themes: prefs.themes, first: Math.floor(Math.random() * players.length) });
  token++; waiting = null; fresh = null;
  $('log').innerHTML = '';
  if (params.has('debug')) window.ch = { S, E, CARDS };
  show('game'); renderAll();
  say(`Everyone starts with one card: ${S.players.map((P) => `${P.name === 'You' ? 'you' : P.name} ${label(P.line[0])}`).join(', ')}. First to ${S.target} cards wins${S.strict ? '' : '; letters don’t count'}.`, 'note');
  run(token);
}

// ---- solo: one player, scored ---------------------------------------------------------------------------------------------------
function startSolo() {
  const seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9) + 1;
  S = E.newSolo({ seed, target: prefs.target, strict: prefs.order === 'strict', themes: prefs.themes });
  S.players[0].manual = !AUTO;
  S.solo.best = getBest(bestKey());
  token++; waiting = null; fresh = null;
  $('log').innerHTML = ''; $('others').hidden = true; $('others-h').hidden = true;
  if (params.has('debug')) window.ch = { S, E, CARDS };
  show('game'); renderAll();
  say(`You start with ${label(S.players[0].line[0])}. Build a timeline of ${S.target} cards${S.strict ? '' : '; letters don’t count'}.`, 'note');
  runSolo(token);
}
const signed = (n) => (n > 0 ? '+' : n < 0 ? '\u2212' : '') + Math.abs(n);
async function runSolo(tok) {
  await sleep(500);
  while (tok === token && !S.over) {
    const id = E.deal(S);
    hints = { theme: false, verse: false };
    renderStage(id, null, true);
    say(`Event ${S.cardNo}: ${CARDS[id].title}.`, 'note');
    status(`<div class="big">Where does it go on your timeline?</div><div class="sub">Tap a <b>+</b> between two cards (earliest on the left). A right answer is worth <b>${E.POINTS.right}</b>; each clue takes ${E.POINTS.perClue} off.</div>`, 'mine');
    renderAll(true);
    let idx;
    if (AUTO) { await sleep(300); idx = AI.pick(S, 0, 'steady'); }
    else { idx = await new Promise((res) => { waiting = res; }); waiting = null; if (tok !== token) return; }
    const clues = (hints.theme ? 1 : 0) + (hints.verse ? 1 : 0);
    const r = E.soloPlace(S, idx, clues);
    fresh = r.ok ? r.id : null;
    const where = r.left != null && r.right != null ? `between ${label(r.left)} and ${label(r.right)}` : r.right != null ? `before ${label(r.right)}` : `after ${label(r.left)}`;
    say(r.ok ? `Right! ${where}. ${signed(r.points)}${clues ? ` (${clues} clue${clues > 1 ? 's' : ''})` : ''}` : `${r.why === 'letter' ? 'Right year, wrong letter order' : 'Not there'} (${where}). ${signed(r.points)}`, r.ok ? 'good' : 'bad');
    renderStage(id, r); renderAll(false, true);
    const clueNote = clues ? ` You used ${clues} clue${clues > 1 ? 's' : ''}, so it was worth ${r.points} instead of ${E.POINTS.right}.` : '';
    status(r.ok
      ? `<div class="big">Right! <span class="ch-pts-note">${signed(r.points)}</span></div><div class="sub">${esc(CARDS[id].title)} is <b>${label(id)}</b>${r.gimme ? ' (a gimme: the same event was already on the timeline)' : ''}.${clueNote}</div>`
      : `<div class="big">${r.why === 'letter' ? 'Right year, wrong letter order.' : 'Not quite.'} <span class="ch-pts-note">${signed(r.points)}</span></div><div class="sub">${esc(CARDS[id].title)} is <b>${label(id)}</b>. That card is thrown away.</div>`,
      r.ok ? 'ok' : 'miss', S.over ? '' : 'Next event');
    if (S.over) break;
    await waitNext(tok);
    if (tok !== token) return;
    $('stage').innerHTML = '';
  }
  if (tok === token && S.over) finishSolo();
}
function finishSolo() {
  const k = bestKey(), prev = getBest(k), sc = S.solo.score;
  const isBest = prev == null || sc > prev;
  if (isBest) setBest(k, sc);
  S.solo.best = Math.max(sc, prev ?? sc);
  $('result-title').textContent = `Final score: ${sc} points`;
  $('result-body').innerHTML = `<p class="mb-2">${isBest ? (prev == null ? 'Your first score for this setting.' : 'A new personal best!') : `Your best for this setting is ${prev}.`}</p>
    <ul class="ch-rank"><li><span>Events placed correctly</span><span>${S.solo.right}</span></li><li><span>Wrong</span><span>${S.solo.wrong}</span></li><li><span>Clues used</span><span>${S.solo.clues}</span></li><li><span>Events read out</span><span>${S.cardNo}</span></li></ul><div id="share-slot"></div>`;
  mountShare($('share-slot'), structuredClone(S));
  status(`<div class="big">${esc($('result-title').textContent)}</div><div class="mt-2 d-flex flex-wrap gap-2"><button type="button" class="btn btn-sm btn-warning" id="again-btn">Play again</button><button type="button" class="btn btn-sm btn-outline-light" id="results-btn">Show results and share</button></div>`, 'ok');
  $('again-btn').onclick = start; $('results-btn').onclick = () => $('result').showModal();
  if (!$('result').open) $('result').showModal();
}

// ---- the game loop -------------------------------------------------------------------------------------------------------------
async function run(tok) {
  await sleep(700);
  while (tok === token && !S.over) {
    const id = E.deal(S), starter = S.first;
    hints = { theme: false, verse: false };
    renderStage(id, null, true); renderAll();
    say(`Event ${S.cardNo}: ${CARDS[id].title}. ${S.players[starter].name === 'You' ? 'You try' : S.players[starter].name + ' tries'} first.`, 'note');
    let last = null;
    while (S.card != null) {
      const p = S.cur, P = S.players[p];
      let idx;
      if (P.manual) {
        renderMeStatus(); renderAll(true);
        idx = await new Promise((res) => { waiting = res; });
        waiting = null;
        if (tok !== token) return;
      } else {
        status(`<div class="big">${esc(P.name)} is placing it&hellip;</div><div class="sub">${esc(CARDS[id].title)}</div>`);
        renderAll();
        await sleep(1100);
        if (tok !== token) return;
        idx = AI.pick(S, p, P.level || 'steady');
      }
      last = E.place(S, p, idx);
      fresh = last.ok ? last.id : null;
      announce(last);
      renderAll();
      await sleep(P.manual ? 300 : 900);
      if (tok !== token) return;
    }
    // the card is settled: show its year and story, and wait for the player
    renderStage(id, last);
    renderAll();
    const who = last.by == null ? null : S.players[last.by];
    status(last.by == null
      ? `<div class="big">Nobody got it.</div><div class="sub">It belongs at <b>${label(id)}</b>. Everyone gets another chance with the next event.</div>`
      : `<div class="big">${last.by === ME ? 'You got it!' : esc(who.name) + ' got it.'}</div><div class="sub">${esc(CARDS[id].title)} is <b>${label(id)}</b>${last.gimme ? ' (a gimme: the same event was already on the timeline)' : ''}.</div>`,
      last.by === ME ? 'ok' : last.by == null ? 'miss' : '', S.turn === ME ? 'Next event: you try first' : `Next event: ${S.players[S.turn].name} tries first`);
    if (S.over) break;
    await waitNext(tok);
    if (tok !== token) return;
    $('stage').innerHTML = '';
  }
  if (tok === token && S.over) finish();
}
function waitNext(tok) {
  if (FAST || AUTO) return sleep(1);
  return new Promise((res) => { waiting = res; });
}

function announce(r) {
  const P = S.players[r.p], who = r.p === ME ? 'You' : P.name;
  const where = r.left != null && r.right != null ? `between ${label(r.left)} and ${label(r.right)}` : r.right != null ? `before ${label(r.right)}` : `after ${label(r.left)}`;
  if (r.ok) say(`${who} put it ${where}: right!${r.gimme ? ' (a gimme)' : ''}`, 'good');
  else say(`${who} put it ${where}: ${r.why === 'letter' ? 'right year, wrong letter order' : 'not there'}.`, 'bad');
}
function say(text, cls = '') { const li = document.createElement('li'); if (cls) li.className = cls; li.textContent = text; const log = $('log'); log.appendChild(li); log.scrollTop = log.scrollHeight; }
function status(html, cls = '', next = '') {
  const el = $('status'); el.className = 'ch-status ' + cls; el.innerHTML = html;
  if (next) { el.insertAdjacentHTML('beforeend', `<div class="mt-2"><button type="button" class="btn btn-warning btn-sm" id="next-btn">${esc(next)}</button></div>`); }
}
document.addEventListener('click', (e) => {
  if (e.target.closest('#next-btn') && waiting) { const w = waiting; waiting = null; w(); return; }
  const pk = e.target.closest('[data-peek]');
  if (pk) { peek(Number(pk.dataset.peek)); return; }
  const hint = e.target.closest('[data-hint]');
  if (hint && S && S.card != null) { hints[hint.dataset.hint] = true; renderStage(S.card, null, false); return; }
  const slot = e.target.closest('.ch-slot');
  if (slot && waiting && !slot.disabled) { const w = waiting; waiting = null; w(Number(slot.dataset.i)); }
});

// ---- drawing -------------------------------------------------------------------------------------------------------------------
function renderMeStatus() {
  const id = S.card, missed = S.tried.map((q) => S.players[q].name);
  status(`<div class="big">${S.tried.length ? 'Your turn to try it.' : 'Where does it go on your timeline?'}</div><div class="sub">Tap a <b>+</b> between two cards (earliest on the left).${missed.length ? ' ' + esc(missed.join(' and ')) + ' missed it.' : ''}</div>`, 'mine');
}
function tcHtml(id, extra = '') {
  const c = CARDS[id], t = THEMES[c.t];
  return `<button type="button" class="ch-tc ${extra}" style="--tc:${t.color}" data-peek="${id}" aria-label="${esc(c.title)}, ${label(id)}. Show the full card."><span class="yr">${c.year} ${c.era}${c.letter ? `<b>${c.letter}</b>` : ''}</span><span class="ti">${esc(c.title)}</span><span class="th">${esc(t.short)}</span></button>`;
}
// A card face laid out like the printed card. `o.theme` / `o.verse`: show the theme (name and colour) / the verse reference;
// `o.full`: show the year, letter and story too; `o.asks`: the hint buttons.
function cardHtml(id, o = {}) {
  const c = CARDS[id], t = THEMES[c.t];
  return `<div class="ch-event ${o.animate ? 'new' : ''}" style="--tc:${o.theme ? t.color : '#4b4a55'}">
    <h3>${esc(c.title)}</h3>
    <div class="body">${o.full ? `<span class="yr">${c.year} ${c.era}${c.letter ? ' ' + c.letter : ''}</span><div class="story">${esc(c.story)}</div>` : '<div class="ask">When did this happen?</div>'}
    ${o.verse ? `<div class="verse mt-2">${esc(c.verse)}</div>` : ''}${o.asks || ''}</div>
    <div class="foot">${o.theme ? esc(t.name) : '&nbsp;'}</div></div>`;
}
// The event as a player would hear it: just the headline. The theme and the verse are hidden until asked for, and everything is
// shown once the card is settled (`result`).
function renderStage(id, result, animate = false) {
  const showT = !!result || hints.theme, showV = !!result || hints.verse;
  const cost = S && S.solo ? ` (\u2212${E.POINTS.perClue})` : '';
  const btn = (k, text) => `<button type="button" class="btn btn-sm btn-outline-dark" data-hint="${k}">${text}</button>`;
  const asks = result ? '' : `<div class="ch-hints">${showT ? '' : btn('theme', 'Show theme' + cost)}${showV ? '' : btn('verse', 'Show verse' + cost)}</div>`;
  $('stage').innerHTML = cardHtml(id, { full: !!result, theme: showT, verse: showV, asks, animate });
}
// Tap any card on a timeline (yours or another player's) to see it in full, as you could by picking it up at the table.
function peek(id) { $('peek-body').innerHTML = cardHtml(id, { full: true, theme: true, verse: true }); if (!$('peek').open) $('peek').showModal(); }
$('peek-close').addEventListener('click', () => $('peek').close());
$('peek').addEventListener('click', (e) => { if (e.target === $('peek')) $('peek').close(); });
function renderAll(pick = false, pop = false) {
  if (!S) return;
  if (S.solo) {
    const so = S.solo;
    $('scorebar').hidden = false;
    $('scorebar').innerHTML = `<span class="pts ${so.score < 0 ? 'neg' : ''} ${pop ? 'pop' : ''}">${so.score}</span><small>points</small><small>${S.players[0].line.length} of ${S.target} cards</small><small>${so.right} right &middot; ${so.wrong} wrong &middot; ${so.clues} clue${so.clues === 1 ? '' : 's'}</small>${so.best != null ? `<small>Best ${so.best}</small>` : ''}`;
  }
  const me = S.players[ME], line = me.line;
  $('mycount').textContent = `${line.length} of ${S.target}`;
  let h = `<button type="button" class="ch-slot" data-i="0" aria-label="Place at the start" ${pick ? '' : 'disabled'}>+</button>`;
  line.forEach((id, i) => { h += tcHtml(id, (fresh === id ? 'fresh ' : '') + (i === 0 && line.length === 1 ? 'start' : '')) + `<button type="button" class="ch-slot" data-i="${i + 1}" aria-label="Place after ${esc(CARDS[id].title)}" ${pick ? '' : 'disabled'}>+</button>`; });
  const el = $('me'); el.className = 'ch-line' + (pick ? ' pick' : ''); el.innerHTML = h;
  const f = el.querySelector('.fresh'); if (f && f.scrollIntoView) f.scrollIntoView({ block: 'nearest', inline: 'center', behavior: FAST ? 'auto' : 'smooth' });
  if (S.solo) { $('others').innerHTML = ''; return; }
  $('others').innerHTML = S.players.map((P, i) => {
    if (i === ME) return '';
    const turn = S.card != null && S.cur === i;
    return `<div class="ch-op ${turn ? 'turn' : ''}"><div class="nm">${esc(P.name)} <span class="ch-count">${P.line.length} of ${S.target}${turn ? ' &middot; placing' : ''}</span></div>
      <div class="bar"><i style="width:${Math.min(100, P.line.length / S.target * 100)}%"></i></div>
      <div class="ch-chips">${P.line.map((id) => `<button type="button" class="ch-chip" style="--tc:${themeOf(id).color}" data-peek="${id}" title="Show the full card">${label(id)} &middot; ${esc(CARDS[id].title)}</button>`).join('')}</div></div>`;
  }).join('');
}

function finish() {
  const st = E.standings(S);
  const won = S.winner === ME;
  $('result-title').textContent = won ? `You win with ${S.target} cards in order!` : `${S.players[S.winner].name} wins with ${S.target} cards.`;
  $('result-body').innerHTML = `<ol class="ch-rank">${st.map((r, k) => `<li><span>${k + 1}. ${esc(S.players[r.i].name)}</span><span>${r.n} cards &middot; ${r.misses} miss${r.misses === 1 ? '' : 'es'}</span></li>`).join('')}</ol>
    <p class="small text-muted mt-2 mb-0">${S.cardNo} events were read out.</p><div id="share-slot"></div>`;
  mountShare($('share-slot'), structuredClone(S));
  status(`<div class="big">${esc($('result-title').textContent)}</div><div class="mt-2 d-flex flex-wrap gap-2"><button type="button" class="btn btn-sm btn-warning" id="again-btn">Play again</button><button type="button" class="btn btn-sm btn-outline-light" id="results-btn">Show results and share</button></div>`, won ? 'ok' : '');
  $('again-btn').onclick = start; $('results-btn').onclick = () => $('result').showModal();
  if (!$('result').open) $('result').showModal();
}

// Share the result as a picture: the share sheet where the browser offers it, plus a download and copyable text (which has the link).
function mountShare(root, snap) {
  root.innerHTML = `<h3 class="h6 mt-3">Share your result</h3><div class="d-flex flex-wrap gap-2 my-2"><button type="button" class="btn btn-primary btn-sm" id="share-native" hidden>Share\u2026</button>
    <button type="button" class="btn btn-primary btn-sm" id="share-dl" disabled>Download image</button>
    <button type="button" class="btn btn-outline-secondary btn-sm" id="share-copy">Copy text and link</button></div>
    <img id="share-img" class="img-fluid rounded border" alt="Your Chronicles result" hidden />
    <p class="small text-muted mb-0" id="share-msg" aria-live="polite">Drawing your result picture\u2026</p>`;
  const im = root.querySelector('img'), msg = root.querySelector('#share-msg'), dl = root.querySelector('#share-dl'), nat = root.querySelector('#share-native');
  root.querySelector('#share-copy').onclick = async () => { try { await navigator.clipboard.writeText(shareMessage(snap)); msg.textContent = 'Copied. Paste it anywhere.'; } catch (e) { msg.textContent = shareMessage(snap); } };
  (async () => {
    try {
      const blob = await canvasToBlob(await drawShareImage(document.createElement('canvas'), snap)), url = URL.createObjectURL(blob);
      const file = new File([blob], 'chronicles-result.png', { type: 'image/png' });
      im.src = url; im.hidden = false; dl.disabled = false; msg.textContent = '';
      dl.onclick = () => { const a = document.createElement('a'); a.href = url; a.download = 'chronicles-result.png'; a.click(); };
      nat.hidden = !(navigator.canShare && navigator.canShare({ files: [file] }));
      nat.onclick = async () => { try { await navigator.share(nativeShareData(file, snap)); } catch (e) { /* cancelled */ } };
    } catch (e) { msg.textContent = 'Could not draw the picture; use Copy text and link.'; }
  })();
}
