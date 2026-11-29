// The online Fruity uses the pictures on the site: every card and the extras it builds must exist.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { FRUITS, cardSrc, iconSrc, BACK } from '../fruity/play/js/deck-data.js';

const root = new URL('../fruity/play/', import.meta.url);
test('every Fruit card picture, fruit icon and the card back the game uses exists (run: python3 fruity/tools/build-play-assets.py)', () => {
  FRUITS.forEach((f) => { assert.ok(fs.existsSync(new URL(cardSrc(f), root)), cardSrc(f)); assert.ok(fs.existsSync(new URL(iconSrc(f), root)), iconSrc(f)); });
  assert.ok(fs.existsSync(new URL(BACK, root)));
});
