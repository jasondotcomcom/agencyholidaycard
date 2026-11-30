import json, sys
from PIL import Image, ImageDraw
d = json.load(open(sys.argv[1])); pal = d['pal']; S = 6
def hexrgb(h):
    if h.startswith('rgba'): return (60, 64, 88, 255)
    return tuple(int(h[i:i+2], 16) for i in (1, 3, 5)) + (255,)
def paint(img, rows, ox, oy, s=S):
    dr = ImageDraw.Draw(img)
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            c = pal.get(ch)
            if c: dr.rectangle([ox + x*s, oy + y*s, ox + x*s + s - 1, oy + y*s + s - 1], fill=hexrgb(c))
# sheet 1: cast on carpet
ids = list(d['sprites'].keys()); T = 16 * S
TH = 24 * S
img = Image.new('RGBA', (8 * T + 40, len(ids) * (TH + 10) + 20), hexrgb(pal['f']))
for j, i in enumerate(ids):
    k = 0
    for dname in ['down', 'left', 'right', 'up']:
        for f in (0, 1):
            paint(img, d['sprites'][i][dname][f], 10 + k * (T + 2), 10 + j * (TH + 10)); k += 1
img.save(sys.argv[2] + '-cast.png')
# sheet 2: the room with the party standing in it, plus icons and boss
R = d['room']; s = 4; T = 16 * s
img = Image.new('RGBA', (R['w'] * T + 20 + 32 * 8 + 20, R['h'] * T + 20), (20, 18, 31, 255))
for y, row in enumerate(R['map']):
    for x, ch in enumerate(row):
        L = R['legend'][ch]
        for key in ('floor', 'tile'):
            if L.get(key): paint(img, d['tiles'][L[key]], 10 + x * T, 10 + y * T, s)
spots = [('copywriter', 10, 2, 'down'), ('suit', 10, 3, 'down'), ('artdirector', 9, 3, 'left'), ('technologist', 8, 3, 'left'), ('strategist', 6, 2, 'down'), ('ceo', 11, 5, 'left'), ('gotasec', 4, 5, 'right')]
for i, x, y, dn in spots: paint(img, d['sprites'][i][dn][0], 10 + x * T, 10 + y * T - 10 * s, s)
paint(img, d['icons']['storm'], 10 + 8 * T + T // 2, 10 + 3 * T - 2 * s, s)
bx = R['w'] * T + 30
for f in (0, 1): paint(img, d['big']['brainstorm']['frames'][f], bx, 10 + f * (32 * 8 + 10), 8)
for n, (k, rows) in enumerate(d['icons'].items()): paint(img, rows, bx + (n % 4) * 64, 10 + 2 * (32 * 8 + 10) + (n // 4) * 64, 3) if False else None
img.save(sys.argv[2] + '-room.png')
# sheet 3: tiles + icons big
names = list(d['tiles'].items()) + list(d['icons'].items()); s = 5; T = 16 * s
img = Image.new('RGBA', (7 * (T + 8) + 8, ((len(names) + 6) // 7) * (T + 8) + 8), hexrgb(pal['f']))
for n, (k, rows) in enumerate(names): paint(img, rows, 8 + (n % 7) * (T + 8), 8 + (n // 7) * (T + 8), s)
img.save(sys.argv[2] + '-tiles.png')

# sheet 4: sprites big, with portraits
ids = list(d['sprites'].keys()); s = 6
img = Image.new('RGBA', (4 * 16 * s + 32 * s + 60, len(ids) * (32 * s + 10) + 10), (31, 39, 84, 255))
for j, i in enumerate(ids):
    oy = 10 + j * (32 * s + 10)
    for k, (dn, f) in enumerate([('down', 0), ('down', 1), ('left', 0), ('up', 0)]): paint(img, d['sprites'][i][dn][f], 10 + k * (16 * s + 4), oy + 8 * s, s)
    paint(img, d['portraits'][i], 30 + 4 * 16 * s + 12, oy, s)
img.save(sys.argv[2] + '-hi.png')
