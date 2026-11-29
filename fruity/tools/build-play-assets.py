#!/usr/bin/env python3
"""Build the small pictures the online Fruity game uses.

  python3 fruity/tools/build-play-assets.py            (run from the repo root)

* assets/fruity/play/icon-<fruit>.webp: the fruit picture from the middle of each of the nine Fruit cards (for the baskets).
* assets/fruity/play/back.webp: the card back, for the draw pile.
Re-running is safe: it just rewrites the files.
"""
import os
from PIL import Image, ImageDraw

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC, OUT = os.path.join(ROOT, 'assets', 'fruity'), os.path.join(ROOT, 'assets', 'fruity', 'play')
FRUITS = ['love', 'joy', 'peace', 'patience', 'kindness', 'goodness', 'faithfulness', 'gentleness', 'selfcontrol']
BOX = (40, 92, 280, 345)       # the fruit, in a 320x481 card

def main():
    os.makedirs(OUT, exist_ok=True)
    for f in FRUITS:
        im = Image.open(os.path.join(SRC, f + '-320.webp')).convert('RGBA').crop(BOX); im.thumbnail((112, 112), Image.LANCZOS); im.paste((255, 255, 255, 255), (0, 0, im.width, 5))      # (clears a sliver of the upside-down name above the fruit)
        for pt in [(0, 0), (im.width - 1, 0), (0, im.height - 1), (im.width - 1, im.height - 1), (im.width // 2, 0), (im.width // 2, im.height - 1)]:
            if im.getpixel(pt)[:3] != (255, 255, 255) or im.getpixel(pt)[3] == 0: continue
            ImageDraw.floodfill(im, pt, (255, 255, 255, 0), thresh=30)       # the white around the fruit becomes see-through
        im.save(os.path.join(OUT, f'icon-{f}.webp'), 'WEBP', quality=85, method=6)
    b = Image.open(os.path.join(ROOT, 'assets', 'FruityBack.webp')).convert('RGBA')
    b = b.resize((320, round(320 * b.height / b.width)), Image.LANCZOS)
    b.save(os.path.join(OUT, 'back.webp'), 'WEBP', quality=82, method=6)
    print(len(FRUITS), 'icons and the back')

if __name__ == '__main__': main()
