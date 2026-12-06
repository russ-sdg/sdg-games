#!/usr/bin/env python3
"""One-off: turn the designer's sheet (tools/source-sheet.csv) into chronicles/deck.csv, the file the game is built from.

  python3 chronicles/tools/make-deck-csv.py        (run from the repo root)

deck.csv has one row per card with the year as a single number plus an era (BC or AD) and an optional order letter.
The letter orders events that share a year (1491 BC has A to Q). Cards with the same year and the same letter are the same
event shown under two themes: either can go either side of the other. Where the sheet gave a range or a phrase for the year
("early 60s", "48 or 49-51") a single year was chosen below; those rows keep the original text in `sheet_year`.
After this has been run once, deck.csv is the file to edit by hand.
"""
import csv, os, re
HERE = os.path.dirname(os.path.abspath(__file__))
SRC, OUT = os.path.join(HERE, 'source-sheet.csv'), os.path.join(HERE, '..', 'deck.csv')

# (theme, card #) -> (year, letter): single years for ranges and phrases, and letters where cards shared a year without one.
FIX = {
 ('Apostles & Letters', 8): (45, ''),  ('Apostles & Letters', 9): (47, ''),  ('Apostles & Letters', 11): (49, 'A'),
 ('Apostles & Letters', 12): (49, 'B'), ('Apostles & Letters', 18): (52, 'A'), ('Apostles & Letters', 19): (52, 'B'),
 ('Apostles & Letters', 27): (59, 'C'), ('Apostles & Letters', 29): (61, 'C'), ('Apostles & Letters', 30): (61, 'D'),
 ('Apostles & Letters', 31): (61, 'A'), ('Apostles & Letters', 32): (61, 'B'), ('Apostles & Letters', 33): (64, 'B'),
 ('Apostles & Letters', 34): (64, 'A'), ('Apostles & Letters', 36): (63, 'A'), ('Apostles & Letters', 37): (63, 'B'),
 ('Apostles & Letters', 38): (70, ''),  ('Apostles & Letters', 39): (65, 'A'), ('Apostles & Letters', 40): (65, 'B'),
 ('Apostles & Letters', 41): (91, ''),  ('Apostles & Letters', 42): (95, ''),  ('Covenant & Law', 40): (49, 'A'),
 # letters for cards that shared a year with no letter
 ('Apostles & Letters', 5): (40, 'A'),  ('Faith & Obedience', 40): (40, 'B'),
 ('Apostles & Letters', 13): (51, 'A'), ('Faith & Obedience', 41): (51, 'A'), ('Judgment & Deliverance', 41): (51, 'A'),
 ('Apostles & Letters', 14): (51, 'B'), ('Apostles & Letters', 15): (51, 'C'), ('Apostles & Letters', 17): (51, 'D'),
 ('Apostles & Letters', 22): (57, 'A'), ('Faith & Obedience', 42): (59, 'B'),   ('Miracles & Signs', 42): (57, 'B'),
 ('Apostles & Letters', 23): (57, 'C'), ('Apostles & Letters', 24): (57, 'D'),
 ('Apostles & Letters', 25): (59, 'A'), ('Apostles & Letters', 26): (59, 'B'),  ('Judgment & Deliverance', 42): (59, 'C'),
 ('Faith & Obedience', 20): (712, 'A'), ('Judgment & Deliverance', 32): (712, 'B'),
 ('Kings & Kingdoms', 23): (975, 'D'),
}
FIXTEXT = {'oshua prays': 'Joshua prays', 'esus commands': 'Jesus commands'}
rows = [r for r in csv.DictReader(open(SRC, encoding='utf-8')) if r['Theme'].strip() and r['AD/BC'].strip()]
out = []
for r in rows:
    key = (r['Theme'].strip(), int(r['Card #']))
    raw = r['Year'].strip()
    if key in FIX: y, l = FIX[key]
    else:
        m = re.fullmatch(r'(\d+)([A-Z]?)', raw)
        assert m, (key, raw)
        y, l = int(m[1]), m[2]
    nar = re.sub(r'\s+', ' ', r['Narrative']).strip()
    for bad, good in FIXTEXT.items():
        if nar.startswith(bad): nar = nar.replace(bad, good, 1)
    title = re.sub(r'\s+', ' ', r['Title']).strip().replace('Isreal', 'Israel')
    nar = nar.replace('Isreal', 'Israel')
    if key == ('Kings & Kingdoms', 18):
        nar = 'Solomon dedicates the finished temple, and the glory of the LORD fills the house.'
    if key == ('Covenant & Law', 41): title = title.replace('Isreal', 'Israel')
    out.append(dict(theme=key[0], no=key[1], title=title, era=r['AD/BC'].strip(), year=y, letter=l,
                    scripture=r['Scripture'].replace('**', '').strip(), narrative=nar,
                    sheet_year=('' if raw == f'{y}{l}' else raw)))
THEMES = ['Apostles & Letters', 'Covenant & Law', 'Faith & Obedience', 'Judgment & Deliverance', 'Kings & Kingdoms', 'Miracles & Signs']
out.sort(key=lambda d: (THEMES.index(d['theme']), d['no']))
with open(OUT, 'w', newline='', encoding='utf-8') as f:
    w = csv.DictWriter(f, fieldnames=list(out[0].keys())); w.writeheader(); w.writerows(out)
print(len(out), 'cards written to', os.path.relpath(OUT))
