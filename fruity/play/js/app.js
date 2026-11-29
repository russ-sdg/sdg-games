// Fruity: play online against 1 to 5 computer players. You are seat 0 and sit so that the player after you (the one you pass to)
// is next in the list. The game is turn-based: the engine moves one small step at a time and this page narrates each step.
import * as E from './engine.js';
import * as AI from './ai.js';
import { NAME, COLOR, cardSrc, iconSrc, BACK } from './deck-data.js';
import { drawShareImage, canvasToBlob, nativeShareData, shareMessage } from './share.js';

const PREFS = 'sdg-fruity-prefs-1';
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const FAST = params.has('fast');                      // ?fast: no pauses (for testing)
const AUTO = params.has('auto');                      // ?auto: the computer plays your seat too (for testing)
const ME = 0;
const BOTS = ['Mark', 'Luke', 'John', 'Ruth', 'Paul'];
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const sleep = (ms) => new Promise((r) => setTimeout(r, FAST ? 1 : ms));
const ORD = (n) => `${n}${['th', 'st', 'nd', 'rd'][(n % 100 > 10 && n % 100 < 14) ? 0 : Math.min(n % 10, 4) % 4] || 'th'}`;

let S = null, token = 0, waiting = null, newCard = null, skipping = false;
let prefs = Object.assign({ bots: 2, skill: 'steady', hints: true }, (() => { try { return JSON.parse(localStorage.getItem(PREFS)); } catch (e) { return null; } })() || {});

// ---- setup ---------------------------------------------------------------------------------------------------------------------
$('bot-count').value = String(prefs.bots); $('bot-skill').value = prefs.skill; $('hints').checked = prefs.hints;
$('start-btn').addEventListener('click', () => {
  prefs = { bots: Number($('bot-count').value), skill: $('bot-skill').value, hints: $('hints').checked };
  try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch (e) { /* private mode */ }
  start();
});
$('quit-btn').addEventListener('click', () => { token++; waiting = null; S = null; show('setup'); });
function show(w) { $('setup').hidden = w !== 'setup'; $('game').hidden = w !== 'game'; window.scrollTo(0, 0); }

function start() {
  const seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9) + 1;
  const n = prefs.bots + 1;
  const players = [{ name: 'You', bot: AUTO, level: AUTO ? 'steady' : null }, ...Array.from({ length: prefs.bots }, (_, i) => ({ name: BOTS[i], bot: true, level: prefs.skill }))];
  S = E.newGame({ seed, players, first: Math.floor(Math.random() * n) });
  token++; waiting = null; newCard = null; skipping = false;
  $('log').innerHTML = '';
  show('game'); renderAll();
  say(S.players.map((P, i) => `${P.name}: ${P.got.length ? 'starts with ' + P.got.map((f) => NAME[f]).join(' and ') + ' laid down' : 'starts with no matches'}.`).join(' '), 'note');
  run(token);
}

// ---- the game loop -------------------------------------------------------------------------------------------------------------
async function run(tok) {
  await sleep(700);
  while (tok === token && !S.over) {
    const ev = E.step(S);
    if (ev.t === 'need') {
      const P = S.players[ev.p];
      if (ev.p === ME && !AUTO) { await humanChoice(ev, tok); continue; }
      await sleep(delay(ev.p, 1));
      if (tok !== token) return;
      const r = E.choose(S, ev.p, AI.pick(S, ev.p, P.level || 'steady'));
      announce(r); renderAll();
      await sleep(delay(ev.p, 0.8));
      continue;
    }
    if (ev.t === 'over') break;
    announce(ev); renderAll();
    await sleep(ev.t === 'turn' ? delay(ev.p, 0.5) : delay(ev.p, 1));
  }
  if (tok === token) finish();
}
// how long to dwell on a step: you read your own steps; the computers go a little quicker; once you are done the rest go fast
const delay = (p, k) => (skipping || S.players[ME].done ? 150 : (p === ME ? 900 : (AI.LEVELS[S.players[p].level] || AI.LEVELS.steady).ms) * k);

function humanChoice(ev, tok) {
  return new Promise((resolve) => {
    const P = S.players[ME];
    const finish1 = (idx) => { waiting = null; const r = E.choose(S, ME, idx); announce(r); renderAll(); resolve(); };
    renderAll(ev);
    if (P.hand.length === 1) {                                   // only one card: nothing to decide
      setTimeout(() => { if (tok === token && waiting) finish1(0); }, FAST ? 1 : 1100);
    }
    waiting = { kind: ev.kind, pick: (idx) => { if (tok === token) finish1(idx); } };
  });
}
$('me').addEventListener('click', (e) => {
  const b = e.target.closest('[data-i]');
  if (b && waiting) waiting.pick(Number(b.dataset.i));
});

// ---- saying what happened --------------------------------------------------------------------------------------------------------
const nm = (p) => S.players[p].name;
const who = (p) => (p === ME ? 'You' : nm(p));
function announce(ev) {
  if (!ev) return;
  const me = ev.p === ME;
  const verb = (a, b) => (me ? a : b);
  let t = '', cls = me ? 'me' : '';
  switch (ev.t) {
    case 'turn': return;
    case 'receive': {
      const from = ev.from === ME ? 'you' : nm(ev.from);
      if (me) { t = `${nm(ev.from)} passed you ${NAME[ev.card]}.${ev.laid ? ' It is in your basket, so you laid it down!' : ''}`; newCard = ev.card; }
      else t = `${nm(ev.p)} received a card from ${from}${ev.laid ? ` and laid down ${NAME[ev.card]}` : ''}.`;
      break;
    }
    case 'discard': t = `${who(ev.p)} ${verb('discarded', 'discarded')} ${NAME[ev.card]}.`; break;
    case 'draw':
      if (!ev.card) t = 'There were no cards left to draw.';
      else if (me) { t = `You drew ${NAME[ev.card]}.${ev.laid ? ' It is in your basket, so you laid it down!' : ''}`; newCard = ev.card; }
      else t = `${nm(ev.p)} drew a card${ev.laid ? ` and laid down ${NAME[ev.card]}` : ''}.`;
      if (ev.reshuffled) say('The discard pile was shuffled to make a new draw pile.', 'note');
      break;
    case 'pass': {
      const to = ev.to === ME ? 'you' : nm(ev.to);
      t = me ? `You passed ${NAME[ev.card]} to ${nm(ev.to)}.` : `${nm(ev.p)} passed a card to ${to}.`; break;
    }
    case 'sweep': t = `${nm(ev.p)} put their last card on the discard pile.`; break;
    default: return;
  }
  say(t, cls);
  if (ev.win) say(`${who(ev.p)} ${me ? 'have' : 'has'} filled ${me ? 'your' : 'their'} basket and ${me ? 'are' : 'is'} ${ORD(S.players[ev.p].place)}!`, 'win');
}
function say(t, cls = '') { const li = document.createElement('li'); li.textContent = t; if (cls) li.className = cls; $('log').appendChild(li); while ($('log').children.length > 60) $('log').firstChild.remove(); }

// ---- drawing the screen ----------------------------------------------------------------------------------------------------------
function renderAll(need) {
  if (!S) return;
  need = need || (S.need && S.need.p === ME ? S.need : null);
  renderStatus(need); renderMe(need); renderPlayers(); renderPiles();
}
function renderStatus(need) {
  const el = $('status'), P = S.players[ME];
  const steps = (cur) => `<div class="fy-steps3"><span class="${cur === 'discard' ? 'on' : ['draw', 'pass'].includes(cur) ? 'done' : ''}">1 Discard</span><span class="${cur === 'draw' ? 'on' : cur === 'pass' ? 'done' : ''}">2 Draw</span><span class="${cur === 'pass' ? 'on' : ''}">3 Pass</span></div>`;
  const right = E.rightOf(S, ME);
  if (S.over) { el.className = 'fy-status'; el.innerHTML = '<div class="big">Game over</div>'; return; }
  if (need) {
    el.className = 'fy-status mine';
    const toName = right >= 0 ? nm(right) : 'the next player';
    if (need.kind === 'discard') el.innerHTML = `<div class="big">Your turn: discard a card</div><div class="sub">Tap the card to put on the discard pile. Next you will pass a card to ${esc(toName)}.</div>${steps('discard')}`;
    else el.innerHTML = `<div class="big">${P.done ? 'You filled your basket! ' : ''}Pass a card to ${esc(toName)}</div><div class="sub">${prefs.hints ? 'Cards marked in red are ones ' + esc(toName) + ' needs.' : 'Tap the card to pass.'}</div>${steps('pass')}`;
    if (P.hand.length === 1) el.querySelector('.sub').textContent = 'You only have one card, so it goes.';
    return;
  }
  if (P.done) {
    el.className = 'fy-status';
    el.innerHTML = `<div class="big">You filled your basket: ${ORD(P.place)}!</div><div class="sub">The others are still playing.</div><div class="acts"><button type="button" class="btn btn-sm btn-warning" id="skip-btn">Skip to the end</button></div>`;
    $('skip-btn').onclick = () => { skipping = true; };
    return;
  }
  const t = S.players[S.turn];
  el.className = 'fy-status';
  el.innerHTML = S.turn === ME ? '<div class="big">Your turn&hellip;</div>' : `<div class="big">${esc(t.name)} is playing&hellip;</div><div class="sub">Round ${S.round}</div>`;
}
function renderMe(need) {
  const P = S.players[ME], right = E.rightOf(S, ME), Q = right >= 0 ? S.players[right] : null;
  const basket = `<div class="fy-basket"><h3>Your basket</h3>${P.basket.map((f) => `<div class="fy-bslot ${P.got.includes(f) ? 'got' : 'miss'}"><img src="${iconSrc(f)}" alt="" /><span style="color:${COLOR[f]}">${NAME[f]}</span></div>`).join('')}</div>`;
  const canPick = !!need;
  const hand = P.hand.length
    ? P.hand.map((f, i) => {
      const isNew = newCard === f; if (isNew) newCard = null;
      const helps = prefs.hints && Q && E.needs(Q, f);
      return `<button type="button" class="fy-c${isNew ? ' new' : ''}" data-i="${i}" ${canPick ? '' : 'tabindex="-1"'} aria-label="${NAME[f]}${helps ? ', ' + esc(Q.name) + ' needs this' : ''}"><img src="${cardSrc(f)}" alt="" draggable="false" />${helps ? `<span class="tg need">${esc(Q.name)} needs it</span>` : ''}</button>`;
    }).join('')
    : '<span class="fy-empty">You are not holding any cards.</span>';
  $('me').innerHTML = `${basket}<div class="fy-hand${canPick ? ' pick' : ''}">${hand}</div>`;
}
function renderPlayers() {
  const n = S.players.length, order = [];
  for (let k = 1; k < n; k++) order.push((ME + k) % n);
  $('players').innerHTML = order.map((p, k) => {
    const P = S.players[p];
    const icons = P.basket.map((f) => `<span class="fy-ic ${P.got.includes(f) ? 'got' : 'miss'}" title="${NAME[f]}${P.got.includes(f) ? ' (collected)' : ''}"><img src="${iconSrc(f)}" alt="${NAME[f]}${P.got.includes(f) ? ' collected' : ' needed'}" /></span>`).join('');
    const tag = k === 0 && !S.players[ME].done ? '<small>you pass to them</small>' : '';
    return `<div class="fy-pl${S.turn === p && !S.over && !P.done ? ' turn' : ''}${P.done ? ' done' : ''}"><span class="nm">${esc(P.name)}${tag}</span><span class="bk">${icons}</span><span class="ct">${P.done ? `${ORD(P.place)} · round ${P.wonRound}` : `${P.hand.length} card${P.hand.length === 1 ? '' : 's'}`}</span></div>`;
  }).join('');
}
function renderPiles() {
  const top = S.discard.length ? S.discard[S.discard.length - 1] : null;
  $('piles').innerHTML = `<div class="fy-pile"><img src="${BACK}" alt="" />Draw pile<br>${S.draw.length} left</div>
    <div class="fy-pile">${top ? `<img src="${cardSrc(top)}" alt="${NAME[top]}" />` : '<div class="ph"></div>'}Discard pile<br>${S.discard.length} card${S.discard.length === 1 ? '' : 's'}</div>`;
}

// ---- the end ---------------------------------------------------------------------------------------------------------------------
function finish() {
  if (!S) return;
  renderAll(); renderStatus(null);
  const rows = E.standings(S), you = rows.find((r) => r.p === ME);
  const P = S.players[ME];
  $('result-title').textContent = P.done ? `You filled your basket and finished ${ORD(you.rank)}!` : `You collected ${P.got.length} of 3 fruit and finished ${ORD(you.rank)}.`;
  const why = S.endedBy === 'stuck' ? '<p class="small text-muted">Nobody still playing could find the fruit they needed: every copy was already in someone’s basket.</p>' : S.endedBy === 'limit' ? '<p class="small text-muted">The game went on so long that it was called off.</p>' : '';
  $('result-body').innerHTML = `<ol class="fy-rank">${rows.map((r) => `<li class="${r.p === ME ? 'you' : ''}"><span class="n">${r.rank}</span><span>${esc(r.name)}</span><small>${r.done ? `basket full in round ${r.round}` : `${r.got} of 3 fruit`}</small></li>`).join('')}</ol>${why}`;
  $('status').className = 'fy-status';
  $('status').innerHTML = `<div class="big">Game over</div><div class="acts"><button type="button" class="btn btn-sm btn-warning" id="again-btn">Play again</button><button type="button" class="btn btn-sm btn-outline-light" id="results-btn">Show results</button></div>`;
  $('result-body').insertAdjacentHTML('beforeend', '<div id="share-slot"></div>'); mountShare($('share-slot'), structuredClone(S));
  $('again-btn').onclick = start; $('results-btn').onclick = () => $('result').showModal();
  if (!$('result').open) $('result').showModal();
}
$('result').addEventListener('close', () => { if ($('result').returnValue === 'again') start(); $('result').returnValue = ''; });

// Share the result as a picture: the share sheet where the browser offers it, plus a download and copyable text (which has the link).
function mountShare(root, snap) {
  root.innerHTML = `<h3 class="h6 mt-3">Share your result</h3><div class="d-flex flex-wrap gap-2 my-2"><button type="button" class="btn btn-primary btn-sm" id="share-native" hidden>Share\u2026</button>
    <button type="button" class="btn btn-primary btn-sm" id="share-dl" disabled>Download image</button>
    <button type="button" class="btn btn-outline-secondary btn-sm" id="share-copy">Copy text and link</button></div>
    <img id="share-img" class="img-fluid rounded border" alt="Your Fruity result" hidden />
    <p class="small text-muted mb-0" id="share-msg" aria-live="polite">Drawing your result picture\u2026</p>`;
  const im = root.querySelector('img'), msg = root.querySelector('#share-msg'), dl = root.querySelector('#share-dl'), nat = root.querySelector('#share-native');
  root.querySelector('#share-copy').onclick = async () => { try { await navigator.clipboard.writeText(shareMessage(snap)); msg.textContent = 'Copied. Paste it anywhere.'; } catch (e) { msg.textContent = shareMessage(snap); } };
  (async () => {
    try {
      const blob = await canvasToBlob(await drawShareImage(document.createElement('canvas'), snap)), url = URL.createObjectURL(blob);
      const file = new File([blob], 'fruity-result.png', { type: 'image/png' });
      im.src = url; im.hidden = false; dl.disabled = false; msg.textContent = '';
      dl.onclick = () => { const a = document.createElement('a'); a.href = url; a.download = 'fruity-result.png'; a.click(); };
      nat.hidden = !(navigator.canShare && navigator.canShare({ files: [file] }));
      nat.onclick = async () => { try { await navigator.share(nativeShareData(file, snap)); } catch (e) { /* cancelled */ } };
    } catch (e) { msg.textContent = 'Could not draw the picture; use Copy text and link.'; }
  })();
}

if (params.has('debug')) window.fy = { S: () => S, E, AI };
