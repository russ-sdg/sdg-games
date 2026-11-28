// Roman Road: play online against 1 to 3 computer players, all playing at once. You are seat 0.
// The words on every card played to the middle appear on the Road (and can be read aloud) as they are played.
import * as E from './engine.js';
import * as AI from './ai.js';
import { SUITS, DECKS, faceSrc, backSrc } from './verses.js';
import { createVoice } from './voice.js';
import { drawShareImage, canvasToBlob, nativeShareData, shareMessage } from './share.js';

const KEY = 'sdg-rr-play-1', PREFS = 'sdg-rr-prefs-1';
const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const FAST = params.has('fast');                  // ?fast: the computers (and the pauses) run 20 times quicker, for testing
const AUTO = params.has('auto');                  // ?auto: the computer plays your seat too, for testing
const SPEED = FAST ? 20 : 1;
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const voice = createVoice();
const ME = 0;

let S = null, phase = 'setup', sel = null, clock = 0, lastT = 0, bots = [], timers = [], recent = [];

// ---- saved choices ---------------------------------------------------------------------------------------------------------------
const store = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private mode */ } },
  del(k) { try { localStorage.removeItem(k); } catch (e) { /* ignore */ } },
};
let prefs = Object.assign({ deck: 'man', bots: 2, pace: 'steady', goal: 40, voice: 'mine', hints: true, amen: false }, store.get(PREFS) || {});

// ---- the setup page --------------------------------------------------------------------------------------------------------------
function buildSetup() {
  $('deck-pick').innerHTML = DECKS.map((d) => `<button type="button" role="radio" class="rr-deck" data-deck="${d.id}" style="--c:${d.color}" aria-checked="${d.id === prefs.deck}"><img src="${backSrc(d.id)}" alt="" />${d.writer}<small>the ${d.creature}</small></button>`).join('');
  $('deck-pick').addEventListener('click', (e) => {
    const b = e.target.closest('[data-deck]'); if (!b) return;
    prefs.deck = b.dataset.deck;
    $('deck-pick').querySelectorAll('.rr-deck').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
  });
  $('bot-count').value = String(prefs.bots); $('bot-pace').value = prefs.pace; $('goal').value = String(prefs.goal);
  $('voice-mode').value = prefs.voice; $('hints').checked = prefs.hints; $('amen').checked = prefs.amen;
  if (!voice.supported) { $('voice-mode').value = 'off'; $('voice-mode').disabled = true; }
  const saved = store.get(KEY);
  if (saved && saved.match && !saved.match.over) {
    $('resume').hidden = false;
    $('resume-text').textContent = `You have a game in progress (${saved.match.hand} hand${saved.match.hand === 1 ? '' : 's'} played).`;
  }
  $('start-btn').addEventListener('click', () => { readPrefs(); startMatch(); });
  $('resume-btn').addEventListener('click', () => { readPrefs(false); resumeMatch(store.get(KEY)); });
  $('discard-btn').addEventListener('click', () => { store.del(KEY); $('resume').hidden = true; });
}
function readPrefs(full = true) {
  if (full) prefs = Object.assign(prefs, { bots: Number($('bot-count').value), pace: $('bot-pace').value, goal: Number($('goal').value), amen: $('amen').checked });
  prefs.voice = $('voice-mode').value; prefs.hints = $('hints').checked;
  voice.mode = voice.supported ? prefs.voice : 'off';
  store.set(PREFS, prefs);
}
function showPane(which) {
  $('setup').hidden = which !== 'setup'; $('game').hidden = which !== 'game';
  window.scrollTo(0, 0);
}

// ---- starting a match and a hand -------------------------------------------------------------------------------------------------
function makePlayers() {
  const mine = DECKS.find((d) => d.id === prefs.deck) || DECKS[0];
  const others = DECKS.filter((d) => d !== mine).slice(0, prefs.bots);
  return [{ name: 'You', deck: mine.id, bot: AUTO, level: AUTO ? 'steady' : null },
    ...others.map((d) => ({ name: d.writer, deck: d.id, bot: true, level: prefs.pace }))];
}
function startMatch() {
  const seed = Number(params.get('seed')) || Math.floor(Math.random() * 1e9) + 1;
  S = E.newMatch({ seed, players: makePlayers(), goal: prefs.goal, amen: prefs.amen });
  beginHand(false);
}
function resumeMatch(saved) {
  if (!saved || !saved.match) return;
  const m = saved.match;
  S = E.newMatch({ seed: m.seed, players: m.players, goal: m.cfg.goal, amen: m.cfg.amen });
  S.scores = m.scores.slice(); S.hand = m.hand; if (m.tally) S.tally = m.tally;
  beginHand(true);
}
function saveMatch() {
  if (!S || S.over) { store.del(KEY); return; }
  store.set(KEY, { match: { seed: S.seed, cfg: S.cfg, players: S.players, scores: S.scores, hand: S.hand, tally: S.tally } });
}
const later = (fn, ms) => { const t = setTimeout(fn, ms / SPEED); timers.push(t); };
const clearTimers = () => { timers.forEach(clearTimeout); timers = []; };

function beginHand(deal) {
  clearTimers();
  if (deal) E.dealHand(S);
  sel = null; clock = 0; lastT = 0;
  bots = S.players.map((p, i) => ({ mem: {}, next: 0, bot: p.bot }));
  buildBar(); buildVerses(); $('stream').innerHTML = ''; $('pop').innerHTML = ''; $('msg').textContent = '';
  renderFound(); renderMe(); updateChips();
  showPane('game');
  phase = 'ready';
  const steps = [['Hand ' + S.hand, `First to ${S.cfg.goal} wins`, 0], ['3', '', 1100], ['2', '', 1800], ['1', '', 2500], ['Begin!', '', 3200]];
  steps.forEach(([big, small, at]) => later(() => veil(big, small), at));
  later(() => {
    phase = 'play'; lastT = performance.now(); refreshHints();
    bots.forEach((b, i) => { if (b.bot) b.next = clock + AI.pause(S.players[i].level, null) * (0.5 + Math.random() * 0.8); });
    const v = $('veil'); v.classList.add('go'); setTimeout(() => { v.hidden = true; v.classList.remove('go'); }, 650);
  }, 3600);
  if (!timer) timer = setInterval(tick, 100);
}
let timer = null;
function veil(big, small, html = '') {
  const v = $('veil'); v.hidden = false; v.classList.remove('go');
  $('veil-in').innerHTML = `<div class="big">${esc(big)}</div>${small ? `<div class="small">${esc(small)}</div>` : ''}${html}`;
}

// ---- the clock: the computer players move while you play -----------------------------------------------------------------------
function tick() {
  const now = performance.now();
  if (phase !== 'play') { lastT = now; return; }
  const dt = Math.min(250, now - lastT); lastT = now; clock += dt * SPEED;
  for (let i = 0; i < bots.length && phase === 'play'; i++) {
    const b = bots[i];
    if (!b.bot || clock < b.next) continue;
    const lv = S.players[i].level;
    const a = AI.choose(S, i, lv, Math.random, b.mem);
    const r = AI.act(S, i, a, b.mem);
    b.next = clock + AI.pause(lv, a);
    result(i, r);
    if (i === ME) { renderMe(); }
  }
}

// ---- what a move did: the words appear, the verse fills in, the scores move --------------------------------------------------------
function result(p, r) {
  if (!r || !r.ok) { if (S.H.over) endHand(); return; }
  if (r.words !== undefined) {
    announce(r);
    reveal(r);
    renderFound(r);
    const spoken = r.words.replace(/[“”]/g, '');
    if (r.complete) {
      const s = SUITS[r.s];
      showVerse(r);
      voice.word(spoken, p === ME);                    // (the whole verse follows)
      voice.verse(s.words.join(' ').replace(/[“”]/g, ''), s.ref);
    } else voice.word(spoken, p === ME);
    flash(p);
    refreshHints();
  }
  updateChips();
  if (r.stuck === 'shifted') { say('Nobody could play, so everyone’s Search cards shifted by one.'); renderMe(); }
  if (S.H.over) endHand();
}

// A word is played: it rises on the Road in its verse's colour and fades.
function announce(r) {
  const st = $('stream'), s = SUITS[r.s];
  const el = document.createElement('span');
  el.className = 'rr-sw' + (r.p === ME ? ' mine' : '');
  el.style.setProperty('--g', s.glow);
  el.innerHTML = `${esc(r.words)}<small>${esc(S.players[r.p].name)} · ${esc(s.short)}</small>`;
  st.appendChild(el);
  // Find a free spot: two lanes, and not on top of a word that has only just appeared.
  const W = st.clientWidth, w = el.offsetWidth, margin = 6, room = Math.max(0, W - w - 2 * margin), now = performance.now();
  recent = recent.filter((x) => now - x.t < 1700);
  let spot = null;
  for (const lane of (Math.random() < 0.5 ? [0, 1] : [1, 0])) {
    for (let i = 0; i < 14 && !spot; i++) {
      const l = margin + Math.round(room * Math.random());
      if (!recent.some((x) => x.lane === lane && l < x.r + 10 && l + w > x.l - 10)) spot = { lane, l };
    }
    if (spot) break;
  }
  if (!spot) spot = { lane: recent.length % 2, l: margin + Math.round(room * Math.random()) };
  recent.push({ lane: spot.lane, l: spot.l, r: spot.l + w, t: now });
  el.style.left = `${spot.l}px`; el.style.top = `${spot.lane * 2.5}rem`;
  el.addEventListener('animationend', () => el.remove());
  while (st.children.length > 9) st.firstChild.remove();
}
// The verse line fills in: the word just played lights up, then settles into its colour.
function reveal(r) {
  const li = $('verses').children[r.s]; if (!li) return;
  const w = li.querySelector(`.w[data-n="${r.n}"]`);
  if (w) { w.classList.add('on'); w.removeAttribute('aria-hidden'); w.classList.remove('lit'); void w.offsetWidth; w.classList.add('lit'); }
  if (r.complete) li.classList.add('done');
}
function showVerse(r) {
  const s = SUITS[r.s], pop = $('pop');
  pop.innerHTML = `<div style="--g:${s.glow}"><div class="r">${esc(s.ref)} · read by ${esc(r.p === ME ? 'you' : S.players[r.p].name)}</div><div class="t">${esc(s.words.join(' '))}</div></div>`;
  const d = pop.firstChild; d.style.animation = 'none'; void d.offsetWidth; d.style.animation = '';
  later(() => { if (pop.firstChild === d) pop.innerHTML = ''; }, 7200);
}
function flash(p) {
  const c = document.querySelector(`.rr-chip[data-p="${p}"]`); if (!c) return;
  c.classList.remove('flash'); void c.offsetWidth; c.classList.add('flash');
}
function say(t) { $('msg').textContent = t; }

// ---- the screen: players and controls --------------------------------------------------------------------------------------------
const deckOf = (p) => DECKS.find((d) => d.id === S.players[p].deck);
function buildBar() {
  $('bar').innerHTML = `<div class="rr-chips">${S.players.map((p, i) => {
    const d = deckOf(i);
    return `<div class="rr-chip ${i === ME ? 'me' : ''}" data-p="${i}" style="--c:${d.color}"><img src="${backSrc(d.id)}" alt="" /><div><b>${esc(p.name)}${i === ME ? '' : ''}</b><span class="sub">Store <span data-st="${i}">10</span> · played <span data-pl="${i}">0</span></span></div><span class="pts" data-sc="${i}">0</span></div>`;
  }).join('')}</div>
  <div class="rr-ctl"><span>Hand ${S.hand} · to ${S.cfg.goal}</span><button type="button" id="b-pause">Pause</button>${voice.supported ? '<button type="button" id="b-voice"></button>' : ''}<button type="button" id="b-quit">Quit</button></div>`;
  $('b-pause').addEventListener('click', togglePause);
  $('b-quit').addEventListener('click', () => { if (confirm('Leave this game? Your score is kept if you finish this hand first.')) quit(); });
  const bv = $('b-voice');
  if (bv) { const label = () => { bv.textContent = { off: 'Voice off', mine: 'Voice: mine', all: 'Voice: all' }[voice.mode]; }; label(); bv.addEventListener('click', () => { voice.mode = { off: 'mine', mine: 'all', all: 'off' }[voice.mode]; prefs.voice = voice.mode; store.set(PREFS, prefs); label(); }); }
}
function updateChips() {
  const H = S.H;
  S.players.forEach((_, i) => {
    const set = (sel2, v) => { const e = document.querySelector(sel2); if (e) e.textContent = v; };
    set(`[data-st="${i}"]`, H.p[i].store.length); set(`[data-pl="${i}"]`, H.p[i].played); set(`[data-sc="${i}"]`, S.scores[i]);
  });
}
function togglePause() {
  if (phase === 'play') { phase = 'paused'; veil('Paused', '', '<button type="button" class="btn btn-warning btn-lg" id="b-resume">Resume</button>'); $('b-resume').addEventListener('click', togglePause); $('b-pause').textContent = 'Resume'; voice.stop(); }
  else if (phase === 'paused') { phase = 'play'; $('veil').hidden = true; $('b-pause').textContent = 'Pause'; lastT = performance.now(); }
}
document.addEventListener('visibilitychange', () => { if (document.hidden && phase === 'play') togglePause(); });
function quit() { clearTimers(); phase = 'setup'; voice.stop(); S = null; showPane('setup'); const sv = store.get(KEY); $('resume').hidden = !(sv && sv.match); }

// ---- the Road: the four verses, ghosted until their words are played ----------------------------------------------------------------
function buildVerses() {
  $('verses').innerHTML = SUITS.map((s, i) => `<li class="rr-v" style="--g:${s.glow}" data-s="${i}"><button type="button" class="rr-ref" data-hear="${i}" title="Hear ${esc(s.ref)}" aria-label="Hear ${esc(s.ref)}">${esc(s.short)}</button><span class="rr-vw">${s.words.map((w, k) => `<span class="w" data-n="${k + 1}" aria-hidden="true">${esc(w)}</span>`).join(' ')}</span></li>`).join('');
}
$('verses').addEventListener('click', (e) => {
  const b = e.target.closest('[data-hear]'); if (!b) return;
  const li = b.closest('.rr-v');
  const shown = [...li.querySelectorAll('.w.on')].map((w) => w.textContent).join(' ');
  if (shown) { const m = voice.mode; if (m === 'off') return; voice.verse(shown.replace(/[“”]/g, ''), SUITS[b.dataset.hear].ref); }
});

// ---- the middle ----------------------------------------------------------------------------------------------------------------------
function renderFound(r) {
  const H = S.H, slots = S.players.length;
  $('found').innerHTML = SUITS.map((s, i) => {
    const piles = H.found.filter((f) => f.s === i);
    const tiles = Array.from({ length: slots }, (_, k) => {
      const f = piles[k];
      if (!f) return '<span class="rr-tile empty"></span>';
      const t = f.cards[f.cards.length - 1], isNew = r && r.s === i && r.n === t.n && !r.complete && t.p === r.p;
      return `<span class="rr-tile${isNew ? ' new' : ''}" style="--o:${deckOf(t.p).color}" title="${esc(s.words[t.n - 1])}">${t.n}</span>`;
    }).join('');
    return `<div class="rr-frow" style="--c:${s.color};--g:${s.glow}"><span class="rr-flabel">${esc(s.short)}<small>${H.completed[i] ? `told in full ×${H.completed[i]}` : s.icon}</small></span><span class="rr-fpiles">${tiles}</span></div>`;
  }).join('');
}

// ---- my cards -----------------------------------------------------------------------------------------------------------------------
const same = (a, b) => a && b && a.z === b.z && (a.i == null ? 0 : a.i) === (b.i == null ? 0 : b.i) && (a.z !== 'work' || a.k === b.k);
function cardBtn(c, src, { top = false, j = null } = {}) {
  const s = SUITS[c.s];
  const isSel = sel && sel.z === src.z && (src.z !== 'work' || (sel.i === src.i && src.k >= sel.k));
  return `<button type="button" class="rc${isSel ? ' sel' : ''}" data-z="${src.z}" ${src.i != null ? `data-i="${src.i}" data-k="${src.k}"` : ''} data-s="${c.s}" data-n="${c.n}" data-top="${top ? 1 : 0}"${j != null ? ` style="--j:${j}"` : ''} aria-label="${esc(s.words[c.n - 1])}, number ${c.n}, ${esc(s.ref)}"><img src="${faceSrc(c.s, c.n)}" alt="" draggable="false" /></button>`;
}
function renderMe() {
  const H = S.H, P = H.p[ME], d = deckOf(ME);
  const selCard = sel ? E.srcCards(H, ME, sel)[0] : null;
  const store = P.store.length
    ? `<div class="rr-stack${P.store.length > 1 ? ' deep' : ''}${P.store.length === 2 ? ' few' : ''}">${cardBtn(E.top(P.store), { z: 'store' }, { top: true })}<span class="rr-badge">${P.store.length}</span></div>`
    : '<div class="rr-done">Store empty!<br>Amen</div>';
  const works = P.work.map((w, i) => {
    const drop = selCard && !(sel.z === 'work' && sel.i === i) && E.workFits(H, ME, selCard, i) && !(sel.z === 'work' && !w.length && sel.k === 0);
    if (!w.length) return `<div class="rr-wcell"><span class="rr-cap">Work ${i + 1}</span><button type="button" class="rr-slot${drop ? ' drop' : ''}" data-z="slot" data-i="${i}" aria-label="Empty Work pile ${i + 1}">${drop ? 'put it here' : ''}</button></div>`;
    return `<div class="rr-wcell"><span class="rr-cap">Work ${i + 1}</span><div class="rr-work${drop ? ' drop' : ''}" data-i="${i}" style="--len:${w.length}">${w.map((c, k) => cardBtn(c, { z: 'work', i, k }, { top: k === w.length - 1, j: k })).join('')}</div></div>`;
  }).join('');
  const deck = `<button type="button" class="rr-deckbtn${P.deck.length ? '' : ' empty'}" data-z="deck" aria-label="${P.deck.length ? `Turn over three Search cards, ${P.deck.length} left` : P.pile.length ? 'Turn your Search pile over' : 'No Search cards'}"><img src="${backSrc(d.id)}" alt="" />${P.deck.length ? `<span class="rr-badge">${P.deck.length}</span>` : P.pile.length ? '<span class="again" aria-hidden="true">↻</span>' : ''}</button>`;
  const pile = P.pile.length
    ? `<div class="rr-stack${P.pile.length > 1 ? ' deep' : ''}${P.pile.length === 2 ? ' few' : ''}">${cardBtn(E.top(P.pile), { z: 'search' }, { top: true })}<span class="rr-badge">${P.pile.length}</span></div>`
    : '<div class="rr-slot" aria-hidden="true"></div>';
  $('me').innerHTML = `<div class="rr-store"><span class="rr-cap">Store</span>${store}</div>${works}<div class="rr-search"><span class="rr-cap">Search deck</span>${deck}</div><div class="rr-search"><span class="rr-cap">Turned over</span>${pile}</div>`;
  refreshHints();
}
// Cards that can go to the middle glow gold. (Only the glow changes: the cards themselves are not rebuilt, so a tap is never lost.)
function refreshHints() {
  const H = S.H;
  document.querySelectorAll('#me .rc').forEach((b) => {
    const on = prefs.hints && phase === 'play' && b.dataset.top === '1' && !!E.foundationFor(H, { s: Number(b.dataset.s), n: Number(b.dataset.n) });
    b.classList.toggle('can', on);
  });
}

// ---- tapping --------------------------------------------------------------------------------------------------------------------------
function srcOf(b) { const z = b.dataset.z; return z === 'work' ? { z, i: Number(b.dataset.i), k: Number(b.dataset.k) } : { z }; }
function afterMine(r) {
  if (r && r.ok) { sel = null; result(ME, r); renderMe(); }
  return !!(r && r.ok);
}
function tryWork(dst) {
  if (!sel) return false;
  const r = E.moveWork(S, ME, sel, dst);
  if (r.ok) { afterMine(r); return true; }
  say(r.why); return false;
}
$('me').addEventListener('click', (e) => {
  const b = e.target.closest('[data-z]');
  if (!b || phase !== 'play') return;
  const z = b.dataset.z;
  if (z === 'deck') {
    sel = null;
    const r = E.flipSearch(S, ME);
    if (!r.ok) say('You have no Search cards left.'); else { say(''); result(ME, r); }
    renderMe(); return;
  }
  if (z === 'slot') { if (sel) tryWork(Number(b.dataset.i)); else say('Tap a card first, then tap here to move it.'); return; }
  const src = srcOf(b), isTop = b.dataset.top === '1';
  if (sel && src.z === 'work' && !(sel.z === 'work' && sel.i === src.i) && tryWork(src.i)) return;
  if (sel && same(sel, src)) { sel = null; say(''); renderMe(); return; }
  if (isTop) {
    const r = E.playFoundation(S, ME, src);
    if (afterMine(r)) { say(''); return; }
  }
  if (src.z === 'store') {                      // no room in the middle: an empty Work pile takes it at once
    const empty = S.H.p[ME].work.findIndex((w) => !w.length);
    if (empty >= 0 && afterMine(E.moveWork(S, ME, src, empty))) { say(''); return; }
  }
  sel = src; renderMe();
  const c = E.srcCards(S.H, ME, sel)[0];
  const fits = [0, 1, 2].some((i) => !(sel.z === 'work' && sel.i === i) && E.workFits(S.H, ME, c, i));
  say(fits ? 'Now tap the Work pile where it should go (tap the card again to cancel).' : isTop ? 'That card cannot go anywhere yet. Try turning over your Search cards.' : 'That stack cannot move to another pile yet.');
});
document.addEventListener('keydown', (e) => {
  if (phase === 'play' && (e.key === ' ' || e.key.toLowerCase() === 'f') && (e.target === document.body)) {
    e.preventDefault(); $('me').querySelector('[data-z="deck"]')?.click();
  }
});

// ---- the end of a hand ----------------------------------------------------------------------------------------------------------------
function endHand() {
  if (phase === 'handover') return;
  phase = 'handover';
  const H = S.H, res = H.result;
  const caller = res.caller >= 0 ? S.players[res.caller].name : null;
  voice.stop();
  if (caller) { voice.amen(); veil('Amen!', res.caller === ME ? 'You played your last Store card.' : `${caller} played the last Store card.`); document.querySelector(`.rr-chip[data-p="${res.caller}"]`)?.classList.add('amen'); }
  else veil('No more plays', 'Nobody could play any more, so the hand ends.');
  updateChips(); renderMe();
  saveMatch();
  later(showResult, 2200);
}
function showResult() {
  const H = S.H, res = H.result, over = S.over;
  $('veil').hidden = true;
  $('result-title').textContent = over ? `Game over: ${S.winners.map((p) => (p === ME ? 'you win!' : S.players[p].name + ' wins')).join(' and ')}` : `Hand ${S.hand}${res.caller >= 0 ? ` · ${res.caller === ME ? 'you' : S.players[res.caller].name} called “Amen”` : ''}`;
  const rows = res.rows.map((r) => `<tr class="${over && S.winners.includes(r.p) ? 'win' : ''}"><td>${esc(S.players[r.p].name)}</td><td>${r.played}</td><td>${r.left ? '−' + 2 * r.left : 0}</td><td>${r.bonus ? '+' + r.bonus : ''}${r.pts > 0 && !r.bonus ? '+' : ''}${r.pts}</td><td><b>${r.total}</b></td></tr>`).join('');
  const told = SUITS.map((s, i) => `<li style="--g:${s.glow}">${s.words.map((w, k) => `<span class="w${k < H.told[i] ? ' on' : ''}">${esc(w)}</span>`).join(' ')}${H.completed[i] ? `<small>×${H.completed[i]}</small>` : ''}</li>`).join('');
  $('result-body').innerHTML = `<table class="rr-score"><thead><tr><th></th><th>Cards played</th><th>Store left</th><th>Hand</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table>
    <p class="small text-muted mt-2 mb-1">Each card played scores 1; each card left in your Store costs 2 (a hand never scores below 0).${S.cfg.amen ? ' The Amen bonus is +10.' : ''}</p>
    <h3 class="h6 mt-3 mb-0">The gospel you told this hand</h3><ul class="rr-told">${told}</ul>`;
  $('result-next').hidden = over; $('result-close').hidden = !over; $('result-x').hidden = !over; $('result-menu').textContent = over ? 'Play again' : 'Quit';
  if (over) { $('result-body').insertAdjacentHTML('beforeend', '<div id="share-slot"></div>'); mountShare($('share-slot'), structuredClone(S)); }
  const dlg = $('result');
  if (!dlg.open) dlg.showModal();
}
$('result').addEventListener('close', () => {
  const v = $('result').returnValue;
  $('result').returnValue = '';
  if (v === 'menu') { quit(); store.del(KEY); $('resume').hidden = true; }
  else if (!S || phase !== 'handover') return;
  else if (!S.over) beginHand(true);                     // 'next', or Escape: carry on to the next hand
  else {
    veil('Game over', '', '<button type="button" class="btn btn-primary btn-lg me-2" id="v-again">New game</button><button type="button" class="btn btn-outline-light btn-lg" id="v-result">Show result</button>');
    $('v-again').addEventListener('click', () => { quit(); store.del(KEY); $('resume').hidden = true; });
    $('v-result').addEventListener('click', () => { $('veil').hidden = true; $('result').showModal(); });
  }
});

// ---- go ---------------------------------------------------------------------------------------------------------------------------------
voice.mode = voice.supported ? prefs.voice : 'off';
buildSetup();
if (params.has('debug')) window.rr = { S: () => S, E, AI, ME, step: () => tick(), prefs };

// Share the result as a picture: the share sheet where the browser offers it, plus a download and copyable text (which has the link).
function mountShare(root, snap) {
  root.innerHTML = `<h3 class="h6 mt-3">Share your result</h3><div class="d-flex flex-wrap gap-2 my-2"><button type="button" class="btn btn-primary btn-sm" id="share-native" hidden>Share\u2026</button>
    <button type="button" class="btn btn-primary btn-sm" id="share-dl" disabled>Download image</button>
    <button type="button" class="btn btn-outline-secondary btn-sm" id="share-copy">Copy text and link</button></div>
    <img id="share-img" class="img-fluid rounded border" alt="Your Roman Road result" hidden />
    <p class="small text-muted mb-0" id="share-msg" aria-live="polite">Drawing your result picture\u2026</p>`;
  const im = root.querySelector('img'), msg = root.querySelector('#share-msg'), dl = root.querySelector('#share-dl'), nat = root.querySelector('#share-native');
  root.querySelector('#share-copy').onclick = async () => { try { await navigator.clipboard.writeText(shareMessage(snap)); msg.textContent = 'Copied. Paste it anywhere.'; } catch (e) { msg.textContent = shareMessage(snap); } };
  (async () => {
    try {
      const blob = await canvasToBlob(drawShareImage(document.createElement('canvas'), snap)), url = URL.createObjectURL(blob);
      const file = new File([blob], 'roman-road-result.png', { type: 'image/png' });
      im.src = url; im.hidden = false; dl.disabled = false; msg.textContent = '';
      dl.onclick = () => { const a = document.createElement('a'); a.href = url; a.download = 'roman-road-result.png'; a.click(); };
      nat.hidden = !(navigator.canShare && navigator.canShare({ files: [file] }));
      nat.onclick = async () => { try { await navigator.share(nativeShareData(file, snap)); } catch (e) { /* cancelled */ } };
    } catch (e) { msg.textContent = 'Could not draw the picture; use Copy text and link.'; }
  })();
}
