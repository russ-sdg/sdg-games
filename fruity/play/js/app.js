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

let S = null, token = 0, waiting = null, newCard = null, skipping = false, ui = { sel: null, nudge: '', pulse: null }, audio = null;
let prefs = Object.assign({ bots: 2, skill: 'steady', hints: true, sound: true }, (() => { try { return JSON.parse(localStorage.getItem(PREFS)); } catch (e) { return null; } })() || {});

// ---- setup ---------------------------------------------------------------------------------------------------------------------
$('bot-count').value = String(prefs.bots); $('bot-skill').value = prefs.skill; $('hints').checked = prefs.hints; $('sound').checked = prefs.sound;
$('start-btn').addEventListener('click', () => {
  prefs = { bots: Number($('bot-count').value), skill: $('bot-skill').value, hints: $('hints').checked, sound: $('sound').checked };
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); if (audio.state === 'suspended') audio.resume(); } catch (e) { audio = null; }
  try { localStorage.setItem(PREFS, JSON.stringify(prefs)); } catch (e) { /* private mode */ }
  start();
});
$('quit-btn').addEventListener('click', () => { token++; waiting = null; S = null; show('setup'); });
function show(w) { $('setup').hidden = w !== 'setup'; $('game').hidden = w !== 'game'; window.scrollTo(0, 0); }

function start() {
  const seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9) + 1;
  const n = prefs.bots + 1;
  const players = [{ name: 'You', bot: AUTO, manual: !AUTO, level: AUTO ? 'steady' : null }, ...Array.from({ length: prefs.bots }, (_, i) => ({ name: BOTS[i], bot: true, level: prefs.skill }))];
  S = E.newGame({ seed, players, first: Math.floor(Math.random() * n) });
  token++; waiting = null; newCard = null; skipping = false; ui = { sel: null, nudge: '', pulse: null };
  $('log').innerHTML = '';
  show('game'); renderAll();
  say(S.players.map((P, i) => (P.manual ? `You hold ${P.hand.map((f) => NAME[f]).join(', ')}.` : `${P.name}: ${P.got.length ? 'starts with ' + P.got.map((f) => NAME[f]).join(' and ') + ' laid down' : 'starts with no matches'}.`)).join(' '), 'note');
  run(token);
}

// ---- the game loop -------------------------------------------------------------------------------------------------------------
async function run(tok) {
  await sleep(600);
  while (tok === token && !S.over) {
    const ev = E.step(S);
    if (ev.t === 'need') {
      if (ev.p === ME && S.players[ME].manual) { await humanTurn(ev, tok); continue; }
      const P = S.players[ev.p];
      await sleep(delay(ev.p, 1));
      if (tok !== token) return;
      const r = E.choose(S, ev.p, AI.pick(S, ev.p, P.level || 'steady'));
      announce(r); renderAll();
      await sleep(delay(ev.p, 0.8));
      continue;
    }
    if (ev.t === 'over') break;
    announce(ev); renderAll();
    if (ev.win) { await celebrate(ev.p); if (tok !== token) return; }
    await sleep(ev.t === 'turn' ? delay(ev.p, 0.5) : delay(ev.p, 1));
  }
  if (tok === token) finish();
}
// how long to dwell on a step: the computers go at their own pace; once you are done the rest go fast
const delay = (p, k) => (skipping || S.players[ME].done ? 150 : (AI.LEVELS[S.players[p].level] || AI.LEVELS.steady).ms * k);

// ---- your turn: every step is yours to do ------------------------------------------------------------------------------------------
function humanTurn(ev, tok) {
  return new Promise((resolve) => {
    ui.sel = null; ui.nudge = '';
    const done = async (r) => {
      if (tok !== token) return;
      if (!r || !r.ok) { nudge(r && r.why); return; }
      waiting = null; ui.sel = null; ui.nudge = '';
      if (r.t === 'lay') ui.pulse = r.card;
      announce(r); renderAll(); ui.pulse = null;
      if (r.win) await celebrate(ME);
      resolve();
    };
    waiting = { kind: ev.kind, act: done };
    renderAll(ev);
  });
}
function nudge(t) { ui.nudge = t || ''; renderAll(); }
const sel = () => (waiting && ui.sel != null ? S.players[ME].hand[ui.sel] : null);
function confirm() {
  if (!waiting || !['discard', 'pass'].includes(waiting.kind)) return;
  if (ui.sel == null) return nudge('Tap a card first, then tap here.');
  waiting.act(E.choose(S, ME, ui.sel));
}
$('game').addEventListener('click', (e) => {
  if (!waiting) return;
  const k = waiting.kind;
  const card = e.target.closest('.fy-c[data-i]');
  if (card) {
    const i = Number(card.dataset.i);
    if (k === 'lay') return waiting.act(E.choose(S, ME, i));
    if (k === 'discard' || k === 'pass') { ui.sel = ui.sel === i ? null : i; ui.nudge = ''; renderAll(); return; }
    return nudge(k === 'draw' ? 'Draw a card first: tap the draw pile.' : 'Pick up the card passed to you first.');
  }
  if (e.target.closest('[data-go="receive"]') && k === 'receive') return waiting.act(E.go(S, ME));
  if (e.target.closest('[data-go="draw"]')) return k === 'draw' ? waiting.act(E.go(S, ME)) : nudge(k === 'receive' ? 'Pick up the card passed to you first.' : '');
  if (e.target.closest('[data-drop="discard"]')) { if (k === 'discard') return confirm(); return nudge(k === 'pass' ? 'Now pass a card to the next player instead.' : ''); }
  if (e.target.closest('[data-drop="pass"]')) { if (k === 'pass') return confirm(); return nudge(k === 'discard' ? 'First discard a card.' : ''); }
  if (e.target.closest('#confirm-btn')) return confirm();
  if (e.target.closest('#cancel-btn')) { ui.sel = null; ui.nudge = ''; renderAll(); }
});

// ---- celebration: whenever any player fills their basket -------------------------------------------------------------------------------
function chime(big) {
  if (!prefs.sound || !audio) return;
  try {
    const t0 = audio.currentTime + 0.02, notes = big ? [523, 659, 784, 1047, 1319] : [659, 784, 1047];
    notes.forEach((f, i) => {
      const o = audio.createOscillator(), g = audio.createGain();
      o.type = 'triangle'; o.frequency.value = f;
      g.gain.setValueAtTime(0.0001, t0 + i * 0.13); g.gain.exponentialRampToValueAtTime(big ? 0.22 : 0.1, t0 + i * 0.13 + 0.03); g.gain.exponentialRampToValueAtTime(0.0001, t0 + i * 0.13 + 0.5);
      o.connect(g); g.connect(audio.destination); o.start(t0 + i * 0.13); o.stop(t0 + i * 0.13 + 0.55);
    });
  } catch (e) { /* no audio */ }
}
async function celebrate(p) {
  const P = S.players[p], me = p === ME, el = $('party');
  const n = me ? 64 : 30, icons = P.basket;
  const rain = Array.from({ length: n }, (_, i) => `<img class="fy-rain" alt="" src="${iconSrc(icons[i % 3])}" style="left:${Math.round(Math.random() * 96)}%;width:${(me ? 2.6 : 2.1) + Math.random() * 1.6}rem;height:auto;animation-duration:${(2.2 + Math.random() * 2).toFixed(2)}s;animation-delay:${(Math.random() * 1.1).toFixed(2)}s;--r:${Math.round(Math.random() * 720 - 360)}deg" />`).join('');
  el.innerHTML = `<div class="fy-banner${me ? ' me' : ''}"><div class="t">${me ? 'You filled your basket!' : esc(P.name) + ' filled their basket!'}</div><div class="s">${ORD(P.place)} place · round ${P.wonRound}</div></div>${rain}`;
  el.hidden = false; chime(me);
  say(`${me ? 'You have' : P.name + ' has'} filled ${me ? 'your' : 'their'} basket: ${ORD(P.place)} place!`, 'win');
  await sleep(skipping ? 500 : me ? 3600 : 2800);
  el.hidden = true; el.innerHTML = '';
}

// ---- saying what happened --------------------------------------------------------------------------------------------------------
const nm = (p) => S.players[p].name;
const who = (p) => (p === ME ? 'You' : nm(p));
function announce(ev) {
  if (!ev) return;
  const me = ev.p === ME;
  let t = '', cls = me ? 'me' : '';
  switch (ev.t) {
    case 'turn': return;
    case 'receive': {
      const from = ev.from === ME ? 'you' : nm(ev.from);
      if (me) { t = `You picked up ${NAME[ev.card]}, passed by ${nm(ev.from)}.`; newCard = ev.card; }
      else t = `${nm(ev.p)} received a card from ${from}${ev.laid ? ` and laid down ${NAME[ev.card]}` : ''}.`;
      break;
    }
    case 'lay': t = `You laid ${NAME[ev.card]} in your basket.`; break;
    case 'discard': t = `${who(ev.p)} discarded ${NAME[ev.card]}.`; break;
    case 'draw':
      if (!ev.card) t = 'There were no cards left to draw.';
      else if (me) { t = `You drew ${NAME[ev.card]}.`; newCard = ev.card; }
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
}
function say(t, cls = '') { const li = document.createElement('li'); li.textContent = t; if (cls) li.className = cls; $('log').appendChild(li); while ($('log').children.length > 60) $('log').firstChild.remove(); }

// ---- drawing the screen ----------------------------------------------------------------------------------------------------------
function renderAll() {
  if (!S) return;
  renderStatus(); renderMe(); renderPlayers(); renderPiles();
}
const kind = () => (waiting ? waiting.kind : null);
function renderStatus() {
  const el = $('status'), P = S.players[ME], k = kind();
  const right = E.rightOf(S, ME), Q = right >= 0 ? S.players[right] : null, toName = Q ? Q.name : 'the next player';
  const steps = (cur) => {
    const order = ['receive', 'discard', 'draw', 'pass'], at = order.indexOf(cur === 'lay' ? (S.step === 'lay2' ? 'draw' : 'receive') : cur), lbl = { receive: '1 Pick up', discard: '2 Discard', draw: '3 Draw', pass: '4 Pass' };
    return `<div class="fy-steps3">${order.map((o, i) => `<span class="${i === at ? 'on' : i < at ? 'done' : ''}">${lbl[o]}</span>`).join('')}</div>`;
  };
  if (S.over) { el.className = 'fy-status'; el.innerHTML = '<div class="big">Game over</div>'; return; }
  if (k) {
    el.className = 'fy-status mine';
    const c = sel();
    let big = '', sub = '', acts = '';
    if (k === 'receive') { big = `${esc(S.inbox ? nm(S.inbox.from) : 'Someone')} passed you a card`; sub = 'Tap the glowing card to pick it up.'; }
    else if (k === 'lay') {
      const m = P.hand.filter((f) => E.needs(P, f));
      big = S.pre ? 'Lay down your matching fruit' : `${NAME[m[0]]} is in your basket!`;
      sub = `Tap ${m.length > 1 ? 'a glowing card' : 'the glowing card'} to lay it down in your basket.`;
    } else if (k === 'draw') { big = 'Draw a card'; sub = 'Tap the draw pile.'; }
    else {
      const verb = k === 'discard' ? 'Discard' : 'Pass';
      big = k === 'discard' ? 'Discard a card' : `Pass a card to ${esc(toName)}`;
      if (c) {
        const help = prefs.hints && Q && k === 'pass' && E.needs(Q, c);
        sub = help ? `Careful: ${esc(toName)} needs ${NAME[c]}!` : `${verb} ${NAME[c]}?`;
        acts = `<button type="button" class="btn btn-sm btn-warning" id="confirm-btn">${k === 'discard' ? 'Discard it' : 'Pass it to ' + esc(toName)}</button><button type="button" class="btn btn-sm btn-outline-light" id="cancel-btn">Pick another</button>`;
        if (help) el.classList.add('warnbox');
      } else sub = k === 'discard' ? 'Tap a card to select it, then tap the discard pile.' : `Tap a card to select it, then tap ${esc(toName)}.${prefs.hints ? ' Cards marked in red are ones ' + esc(toName) + ' needs.' : ''}`;
    }
    const warn = prefs.hints && c && k === 'pass' && Q && E.needs(Q, c);
    el.innerHTML = `<div class="big">${big}</div><div class="sub${warn || ui.nudge ? ' warn' : ''}">${ui.nudge ? esc(ui.nudge) : sub}</div>${acts ? `<div class="acts">${acts}</div>` : ''}${S.pre ? '' : steps(k)}`;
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
function renderMe() {
  const P = S.players[ME], right = E.rightOf(S, ME), Q = right >= 0 ? S.players[right] : null, k = kind();
  const basket = `<div class="fy-basket"><h3>Your basket</h3>${P.basket.map((f) => `<div class="fy-bslot ${P.got.includes(f) ? 'got' : 'miss'}${ui.pulse === f ? ' pulse' : ''}"><img src="${iconSrc(f)}" alt="" /><span style="color:${COLOR[f]}">${NAME[f]}</span></div>`).join('')}</div>`;
  const choosing = k === 'discard' || k === 'pass';
  const cards = P.hand.map((f, i) => {
    const isNew = newCard === f; if (isNew) newCard = null;
    const helps = prefs.hints && Q && choosing && E.needs(Q, f);
    const can = k === 'lay' && E.needs(P, f);
    return `<button type="button" class="fy-c${isNew ? ' new' : ''}${can ? ' can' : ''}${ui.sel === i && choosing ? ' sel' : ''}" data-i="${i}" ${k ? '' : 'tabindex="-1"'} aria-label="${NAME[f]}${helps ? ', ' + esc(Q.name) + ' needs this' : ''}${can ? ', tap to lay down' : ''}"><img src="${cardSrc(f)}" alt="" draggable="false" />${helps ? `<span class="tg need">${esc(Q.name)} needs it</span>` : ''}</button>`;
  }).join('');
  const incoming = k === 'receive' ? `<button type="button" class="fy-c back" data-go="receive" aria-label="The card ${esc(nm(S.inbox.from))} passed you: tap to pick it up"><img src="${BACK}" alt="" draggable="false" /><span class="tg">from ${esc(nm(S.inbox.from))}</span></button>` : '';
  const empty = !cards && !incoming ? '<span class="fy-empty">You are not holding any cards.</span>' : '';
  $('me').innerHTML = `${basket}<div class="fy-hand${choosing ? ' pick' : ''}${k === 'lay' ? ' laying' : ''}">${cards}${incoming}${empty}</div>`;
}
function renderPlayers() {
  const n = S.players.length, order = [], k = kind();
  for (let q = 1; q < n; q++) order.push((ME + q) % n);
  $('players').innerHTML = order.map((p, i) => {
    const P = S.players[p];
    const icons = P.basket.map((f) => `<span class="fy-ic ${P.got.includes(f) ? 'got' : 'miss'}" title="${NAME[f]}${P.got.includes(f) ? ' (collected)' : ''}"><img src="${iconSrc(f)}" alt="${NAME[f]}${P.got.includes(f) ? ' collected' : ' needed'}" /></span>`).join('');
    const isRight = p === E.rightOf(S, ME);
    const tag = isRight && !S.players[ME].done ? '<small>you pass to them</small>' : '';
    const target = k === 'pass' && isRight;
    return `<div class="fy-pl${S.turn === p && !S.over && !P.done ? ' turn' : ''}${P.done ? ' done' : ''}${target ? ' target' : ''}" ${target ? 'data-drop="pass" role="button" tabindex="0"' : ''}><span class="nm">${esc(P.name)}${tag}</span><span class="bk">${icons}</span><span class="ct">${P.done ? `${ORD(P.place)} · round ${P.wonRound}` : `${P.hand.length} card${P.hand.length === 1 ? '' : 's'}`}</span></div>`;
  }).join('');
}
function renderPiles() {
  const top = S.discard.length ? S.discard[S.discard.length - 1] : null, k = kind();
  const drawT = k === 'draw', dropT = k === 'discard' && ui.sel != null;
  $('piles').innerHTML = `<div class="fy-pile${drawT ? ' target' : ''}" ${drawT ? 'data-go="draw" role="button" tabindex="0"' : ''}><img src="${BACK}" alt="" />${drawT ? 'Tap to draw' : 'Draw pile'}<br>${S.draw.length} left</div>
    <div class="fy-pile${dropT ? ' target' : ''}" ${k === 'discard' ? 'data-drop="discard" role="button" tabindex="0"' : ''}>${top ? `<img src="${cardSrc(top)}" alt="${NAME[top]}" />` : '<div class="ph"></div>'}${dropT ? 'Tap to discard here' : 'Discard pile'}<br>${S.discard.length} card${S.discard.length === 1 ? '' : 's'}</div>`;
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
