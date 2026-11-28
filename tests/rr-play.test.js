// The online Roman Road deals the words printed on the cards: the verses must match the product page, and the pictures must exist.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { SUITS, faceSrc, backSrc, DECKS } from '../RomanRoad/play/js/verses.js';

const page = fs.readFileSync(new URL('../RomanRoad/index.html', import.meta.url), 'utf8');
const norm = (t) => t.toLowerCase().replace(/&[a-z]+;/g, '').replace(/[^a-z ]/g, '').replace(/\s+/g, ' ').trim();

test('each suit reads as the verse on the product page', () => {
  for (const s of SUITS) {
    const m = page.match(new RegExp(`${s.ref.replace(':', '[.:]')}</a>[^:]*?:\\s*(.*?)</p>`, 's'));
    assert.ok(m, `no ${s.ref} on the page`);
    assert.equal(norm(s.words.join(' ')), norm(m[1].replace(/<[^>]+>/g, '')), s.ref);
  }
});
test('every card face and deck back the game uses exists', () => {
  const root = new URL('../RomanRoad/play/', import.meta.url);
  for (let s = 0; s < 4; s++) for (let n = 1; n <= 8; n++) assert.ok(fs.existsSync(new URL(faceSrc(s, n), root)), faceSrc(s, n));
  DECKS.forEach((d) => assert.ok(fs.existsSync(new URL(backSrc(d.id), root)), d.id));
});
