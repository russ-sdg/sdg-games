// Draws the game's card picture for games.html: assets/JourneysOfKingdoms450-300.png, from the game's own map and spaces.
//   node journeys-of-kingdoms/tools/build-card-art.mjs     (from the repo root; needs playwright), then python3 Games/tools/build-game-art.py
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { boardSvg } from '../play/js/board.js';
import { newSheet } from '../play/js/engine.js';
const { chromium } = createRequire(import.meta.url)('playwright');
const map = `data:image/webp;base64,${readFileSync('journeys-of-kingdoms/play/assets/basemap.webp').toString('base64')}`;
const svg = boardSvg(newSheet()).replace('assets/basemap.webp', map).replace(/viewBox="[^"]*"/, 'viewBox="330 157 570 380"');
const html = `<style>${readFileSync('journeys-of-kingdoms/play/play.css', 'utf8')} body{margin:0} .a{position:relative;width:450px;height:300px;overflow:hidden} svg{display:block;width:450px;height:300px} .jk-lab,.jk-reg{display:none}
.t{position:absolute;left:0;right:0;bottom:0;padding:34px 0 13px;text-align:center;background:linear-gradient(transparent,#2a1d15e6 38%,#2a1d15);color:#f0b93a;font:700 33px/1 Georgia,serif}.t i{display:block;font:italic 18px/1 Georgia,serif;color:#f8efdd;margin-top:6px}</style>
<div class="a">${svg}<div class="t">Journeys of Kingdoms<i>Crown &amp; Captivity</i></div></div>`;
const b = await chromium.launch(), p = await b.newPage({ viewport: { width: 450, height: 300 } });
await p.setContent(html); await p.waitForTimeout(300);
await p.screenshot({ path: 'assets/JourneysOfKingdoms450-300.png' }); await b.close();
