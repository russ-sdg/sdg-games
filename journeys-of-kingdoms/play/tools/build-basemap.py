"""Make play/assets/basemap.webp: the draft board with its routes, spaces and small place labels painted out.
The draft art has them baked in; the game draws its own (js/board-data.js), so they can move without new art.
If you have a clean map without routes, save it as a 1248 x 832 basemap.webp instead and skip this script.

    pip install opencv-python-headless numpy pillow
    python3 journeys-of-kingdoms/play/tools/build-basemap.py          (from the repo root)
"""
import cv2, numpy as np
from PIL import Image
SRC, OUT = 'journeys-of-kingdoms/source/board-draft-routes.webp', 'journeys-of-kingdoms/play/assets/basemap.webp'
im = cv2.cvtColor(np.array(Image.open(SRC).convert('RGB')), cv2.COLOR_RGB2BGR)
mask = np.zeros(im.shape[:2], np.uint8)

LINES = [  # the drawn routes, end to end
    [(254, 678), (283, 574), (406, 661), (416, 588), (440, 560)], [(462, 545), (495, 408), (571, 312), (665, 283)],
    [(821, 287), (752, 246), (665, 270), (608, 411), (459, 453), (459, 530)], [(440, 541), (285, 510), (342, 736)],
    [(846, 465), (843, 388), (834, 287), (665, 278), (590, 363), (481, 530)],
    [(1183, 575), (1029, 491), (1018, 376), (925, 379), (860, 465), (785, 401), (571, 312), (478, 520)]]
for pts in LINES:
    cv2.polylines(mask, [np.array(pts)], False, 255, 3)
# the lines are strongly colored and the paper is not: take every saturated pixel near a route
near = np.zeros_like(mask)
for pts in LINES:
    cv2.polylines(near, [np.array(pts)], False, 255, 44)
sat = cv2.cvtColor(im, cv2.COLOR_BGR2HSV)[..., 1]
mask |= cv2.dilate(((sat > 112) & (near > 0)).astype(np.uint8) * 255, np.ones((7, 7), np.uint8))
for x, y, r in [(495, 408, 18), (416, 588, 18), (406, 661, 18), (283, 574, 18), (285, 510, 18), (459, 453, 18), (608, 411, 18), (752, 246, 18),
                (843, 388, 18), (590, 363, 18), (785, 401, 18), (925, 379, 18), (1018, 376, 18), (1029, 491, 18), (571, 312, 26), (665, 278, 34),
                (640, 288, 27), (459, 541, 41), (481, 527, 27), (481, 568, 27), (342, 736, 27)]:
    cv2.circle(mask, (x, y), r, 255, -1)
for x0, y0, x1, y1 in [(238, 662, 270, 694), (1167, 559, 1199, 591), (806, 261, 857, 312), (830, 440, 881, 490)]:
    cv2.rectangle(mask, (x0, y0), (x1, y1), 255, -1)

# modern country borders (the brief: no fixed boundaries). Traced on the 1.6x view of the playing area, hence the scaling.
BORDERS = [[(560, 455), (605, 480), (648, 458), (703, 425), (748, 400), (775, 382), (886, 315), (905, 200), (950, 130)],
    [(748, 415), (762, 465), (758, 475), (775, 480), (772, 490), (630, 538), (692, 612), (668, 628), (662, 648), (607, 660), (560, 709), (480, 696), (492, 650)],
    [(772, 490), (852, 507), (915, 543), (962, 568), (1060, 640), (1135, 699), (1255, 707), (1318, 713), (1334, 745), (1385, 745)],
    [(1255, 707), (1275, 690), (1292, 645), (1305, 633), (1330, 629), (1350, 635)],
    [(1388, 638), (1365, 610), (1350, 600), (1352, 563), (1332, 562), (1338, 515), (1308, 462), (1292, 455), (1255, 428), (1222, 420), (1215, 390), (1180, 350), (1175, 320), (1215, 270), (1205, 215), (1165, 190), (1150, 150), (1120, 110), (1110, 60), (1090, 20), (1080, 0)],
    [(548, 212), (562, 215), (595, 180), (592, 143), (625, 153), (680, 145), (730, 148), (757, 153), (880, 153), (950, 140), (1015, 97), (1060, 107), (1105, 125)],
    [(430, 548), (437, 568), (467, 650), (480, 690)]]
dark = im.max(axis=2) < 150
near = np.zeros_like(mask)
for pts in BORDERS:
    cv2.polylines(near, [np.array([(150 + x / 1.6, 175 + y / 1.6) for x, y in pts], int)], False, 255, 15)
mask |= cv2.dilate((dark & (near > 0)).astype(np.uint8) * 255, np.ones((5, 5), np.uint8))
# the garbled mountain labels (redrawn by the game)
for a, b in [((432, 252), (523, 184)), ((916, 296), (1006, 376))]:
    near = np.zeros_like(mask); cv2.line(near, a, b, 255, 20)
    mask |= cv2.dilate(((im.max(axis=2) < 135) & (near > 0)).astype(np.uint8) * 255, np.ones((5, 5), np.uint8))

# small labels and partly covered region names: only the dark ink inside each box goes
hsv_v = im.max(axis=2)
ink = np.zeros_like(mask)
for x0, y0, x1, y1, t in [(652, 204, 738, 233, 135), (577, 236, 657, 264, 135), (528, 336, 577, 351, 135), (442, 366, 511, 382, 135), (415, 396, 482, 412, 135),
                       (506, 416, 575, 431, 135), (391, 435, 447, 451, 135), (382, 470, 452, 500, 135), (355, 494, 427, 509, 135), (255, 524, 325, 539, 135),
                       (214, 565, 272, 593, 135), (302, 587, 338, 601, 135), (372, 583, 440, 611, 135), (380, 625, 428, 645, 135), (492, 548, 548, 569, 135),
                       (574, 378, 621, 393, 135), (804, 312, 860, 327, 135), (820, 356, 906, 371, 135), (838, 416, 903, 440, 135), (695, 386, 733, 401, 135),
                       (703, 420, 793, 453, 135), (906, 398, 954, 425, 135), (980, 400, 1021, 415, 135), (1006, 510, 1042, 525, 135),
                       (672, 285, 780, 362, 150), (860, 468, 962, 524, 150)]:
    box = hsv_v[y0:y1, x0:x1]
    ink[y0:y1, x0:x1] |= ((box < t) * 255).astype(np.uint8)
mask |= cv2.dilate(ink, np.ones((5, 5), np.uint8))
out = cv2.inpaint(im, mask, 5, cv2.INPAINT_TELEA)
# a little paper grain over the filled areas so they do not look smooth next to the art
rng = np.random.default_rng(1)
grain = cv2.GaussianBlur(rng.normal(0, 9, im.shape[:2]).astype(np.float32), (0, 0), 1.1)
soft = cv2.GaussianBlur(mask, (0, 0), 1.5).astype(np.float32) / 255
out = np.clip(out + (grain * soft)[..., None], 0, 255).astype(np.uint8)
Image.fromarray(cv2.cvtColor(out, cv2.COLOR_BGR2RGB)).save(OUT, quality=88, method=6)
print('wrote', OUT)
