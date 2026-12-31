// Draws the game's card picture for games.html: assets/CaptiveToTheWord450-300.png, from the game's own cards.
//   node captive-to-the-word/tools/build-card-art.mjs     (from the repo root; needs playwright), then python3 Games/tools/build-game-art.py
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { cardHtml } from '../play/js/view.js';
import { CARDS } from '../play/js/cards-data.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const card = (name, style) => `<div class="p" style="${style}">${cardHtml(CARDS.findIndex((c) => c.name === name))}</div>`;
const html = `<style>${readFileSync('captive-to-the-word/play/play.css', 'utf8')} *{box-sizing:border-box} body{margin:0} .visually-hidden{display:none} em{font-style:italic}
.a{position:relative;width:450px;height:300px;overflow:hidden;background:radial-gradient(circle at 50% 35%,#6b4a2c,#231a14 75%)} .p{position:absolute;width:205px;box-shadow:0 5px 16px #000a;border-radius:.7rem;transform-origin:50% 100%}
.t{position:absolute;left:0;right:0;bottom:0;padding:40px 0 12px;text-align:center;background:linear-gradient(transparent,#231a14ee 42%,#231a14);color:#e9c46a;font:700 38px/1 Georgia,serif}.t i{display:block;font:italic 18px/1 Georgia,serif;color:#f6eedd;margin-top:6px}</style>
<div class="a hs">${card('The Thunderstorm', 'left:18px;top:34px;transform:rotate(-9deg)')}${card('Wartburg Castle', 'left:227px;top:34px;transform:rotate(9deg)')}${card('Ninety-Five Theses', 'left:122px;top:14px')}<div class="t">Captive to the Word<i>The Life of Martin Luther</i></div></div>`;
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 450, height: 300 } });
await p.setContent(html); await p.waitForTimeout(300);
await p.screenshot({ path: 'assets/CaptiveToTheWord450-300.png' }); await b.close();
