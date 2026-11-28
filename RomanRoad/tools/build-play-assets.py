#!/usr/bin/env python3
"""Build the small pictures the online Roman Road game uses.

  python3 RomanRoad/tools/build-play-assets.py            (run from the repo root)

* assets/rr-web/play/faces/rom-<chapter>-<verse>-<n>.webp: the readable top half of each of the 32 card faces (a printed
  card repeats its face upside-down in the bottom half, so the game only needs the top half). 320 px wide.
* assets/rr-web/play/back-<ox|man|lion|eagle>.webp: each of the four deck backs, cut from assets/rr-web/backs.webp, for the
  deck chooser and the Search piles.
Re-running is safe: it just rewrites the files.
"""
import os, re
from PIL import Image

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SRC = os.path.join(ROOT, 'assets', 'rr-web', 'cards')
OUT = os.path.join(ROOT, 'assets', 'rr-web', 'play')
BACKS = os.path.join(ROOT, 'assets', 'rr-web', 'backs.webp')
BOXES = [(9, 207), (225, 423), (442, 640), (658, 856)]     # x-ranges of the four backs in backs.webp
NAMES = ['ox', 'man', 'lion', 'eagle']

def main():
    os.makedirs(os.path.join(OUT, 'faces'), exist_ok=True)
    n = 0
    for f in sorted(os.listdir(SRC)):
        m = re.match(r'^(rom-\d+-\d+-\d+)-320\.webp$', f)
        if not m: continue
        im = Image.open(os.path.join(SRC, f)).convert('RGBA')
        half = im.crop((0, 0, im.width, round(im.height * 0.505)))        # down to and including the centre line
        half.save(os.path.join(OUT, 'faces', m.group(1) + '.webp'), 'WEBP', quality=82, method=4)
        n += 1
    b = Image.open(BACKS).convert('RGBA')
    for (x0, x1), name in zip(BOXES, NAMES):
        c = b.crop((x0, 0, x1, b.height))
        c = c.resize((140, round(140 * c.height / c.width)), Image.LANCZOS)
        c.save(os.path.join(OUT, f'back-{name}.webp'), 'WEBP', quality=84, method=4)
    print(f'{n} faces, {len(NAMES)} backs')

if __name__ == '__main__': main()
