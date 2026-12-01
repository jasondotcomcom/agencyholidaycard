import json, sys, re
from PIL import Image, ImageDraw
d = json.load(open(sys.argv[1])); pal = d['pal']; out = sys.argv[2]
def col(h):
    if not h: return None
    m = re.match(r'rgba\((\d+),(\d+),(\d+),([\d.]+)\)', h)
    if m: return (int(m[1]), int(m[2]), int(m[3]), int(float(m[4]) * 255))
    return tuple(int(h[i:i+2], 16) for i in (1, 3, 5)) + (255,)
def grid(rows):
    im = Image.new('RGBA', (len(rows[0]), len(rows)), (0, 0, 0, 0)); px = im.load()
    for y, r in enumerate(rows):
        for x, ch in enumerate(r):
            c = col(pal.get(ch))
            if c: px[x, y] = c
    return im
def put(base, rows, x, y, s=1):
    im = grid(rows); im = im.resize((im.width * s, im.height * s), Image.NEAREST); base.alpha_composite(im, (x, y))
S = 4
# rooms
for name, R in d['rooms'].items():
    im = Image.new('RGBA', (R['w'] * 16, R['h'] * 16), (20, 18, 31, 255))
    for y, row in enumerate(R['map']):
        for x, ch in enumerate(row):
            L = R['legend'][ch]
            for k in ('floor', 'tile'):
                if L.get(k): put(im, d['tiles'][L[k]], x * 16, y * 16)
    # The party at the start, the people who stand there, and each wanderer at its first corner.
    st = R.get('start') or {'x': 5, 'y': 5, 'dir': 'down'}
    ppl = [('copywriter', st['x'], st['y'], st.get('dir', 'down'))]
    if R.get('recruits'): ppl = [(r['job'], r['x'], r['y'], r['dir'] if r['dir'] != 'right' else 'left') for r in R['recruits']]
    ppl += [(q['id'], q['x'], q['y'], q['dir'] if q['dir'] != 'right' else 'left') for q in R.get('people', [])]
    ppl += [(n.get('sprite', n['id']), n['loop'][0][0], n['loop'][0][1], 'down') for n in R.get('npcs', []) if n.get('loop')]
    for i, x, y, dn in sorted(ppl, key=lambda p: p[2]): put(im, d['sprites'][i][dn], x * 16, y * 16 - 8)
    im.resize((im.width * S, im.height * S), Image.NEAREST).save(f'{out}-room-{name}.png')
# bosses + icons
im = Image.new('RGBA', (48 * 4 * 4 + 50, 32 * 4 * 3 + 16 * 4 + 60), (31, 39, 84, 255)); x = 10; y = 10
for k, b in d['big'].items():
    for f in b['frames']:
        if x + b['w'] * 4 > im.width: x = 10; y += 32 * 4 + 10
        put(im, f, x, y, 4); x += b['w'] * 4 + 10
x = 10; y = im.height - 16 * 4 - 10
for k, rows in d['icons'].items(): put(im, rows, x, y, 4); x += 16 * 4 + 6
im.save(f'{out}-bosses.png')
# cards
im = Image.new('RGBA', (160 * 2 * 3 + 40, 112 * 2 * 2 + 30), (31, 39, 84, 255))
for i, (k, rows) in enumerate(d['cards'].items()): put(im, rows, 10 + i * 330, 10, 2)
for i, ((k, rows), bg) in enumerate(zip(d['fins'].items(), d['cards'].values())):
    put(im, bg, 10 + i * 330, 244, 2); put(im, rows, 10 + i * 330, 244, 2)
im.save(f'{out}-cards.png')
