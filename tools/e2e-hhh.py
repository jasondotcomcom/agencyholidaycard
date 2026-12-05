# HUNGRY HUNGRY HANUKKAH (the Game Boy Color remake) at phone size, by touch. Without ?hhh=1 the menorah only ever
# flares. With it, the second poke opens the game; never moving loses (three splats on the carpet, the lose line,
# back to the bullpen, nothing gained); after a go one poke opens it again; the keys pick the five spots; tapping
# the plate buttons under the screen wins (one let fall on purpose: its splat stays and is made up; all eight lit,
# the win line and the loot line, 'sufganiyah' in the loot, back to the bullpen); once won it only flares.
# ?hhh=1&skip=hhh opens it straight away; sliding one finger across the buttons wins, and so does sliding low on
# the phone; on a tall 402x780 page the buttons sit right under the screen and inside the page.
# Screenshots go to $AHC_SHOTS/hhh (default /home/claude/shots/hhh).
# Run from repo root:  python3 tools/e2e-hhh.py      (serves public/ itself on :8771)
import functools, http.server, os, sys, threading, time
from playwright.sync_api import sync_playwright

PORT = 8771
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SHOTS = os.path.join(os.environ.get('AHC_SHOTS', '/home/claude/shots'), 'hhh')
os.makedirs(SHOTS, exist_ok=True)

class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(H, directory=os.path.join(ROOT, 'public')))
threading.Thread(target=srv.serve_forever, daemon=True).start()
BASE = 'http://127.0.0.1:%d/' % PORT

checks = []
def check(cond, msg):
    checks.append((bool(cond), msg))
    print(('ok   ' if cond else 'FAIL ') + msg)
    return cond

COPYJS = "(async () => (await import('/data/copy.js')).COPY)()"
CHROME = os.environ.get('CHROME', '/usr/bin/google-chrome' if os.path.exists('/usr/bin/google-chrome') else None)

def new_page(b):
    pg = b.new_page(viewport={'width': 390, 'height': 740}, device_scale_factor=2, has_touch=True, is_mobile=True)
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.on('console', lambda m: errs.append(m.text) if m.type == 'error' and '404' not in m.text else None)
    return pg, errs

def poke(pg):
    pg.evaluate('__game.debug.warp(6, 3, "up")')
    time.sleep(0.15)
    pg.keyboard.press('Space')
    time.sleep(0.25)

def wait(pg, js, secs=10):
    t0 = time.time()
    while time.time() - t0 < secs:
        if pg.evaluate(js): return True
        time.sleep(0.05)
    return False

class Finger:
    # One finger on the glass, by CDP touch events, so the page sees real touches (pointerdown, pointermove...).
    def __init__(self, pg):
        self.pg, self.cdp, self.down, self.x = pg, pg.context.new_cdp_session(pg), False, None
    def to(self, x, y):
        kind = 'touchMove' if self.down else 'touchStart'
        self.cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [{'x': x, 'y': y}]})
        self.down, self.x = True, x
    def lift(self):
        if self.down: self.cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        self.down = False
    def tap(self, x, y):
        self.to(x, y); self.lift()

def button(pg, hop):
    # the centre of a plate button, as drawn this frame
    bs = pg.evaluate('__game.hhh.panel.buttons')
    b = bs[hop]
    return (b['x0'] + b['x1']) / 2, (b['y0'] + b['y1']) / 2

def play_well(pg, secs=80, how='tap', let_fall=(), shots=None, low=False):
    # Put the plate where it's needed next as soon as the one before has bounced: `tap` the plate buttons, or `slide`
    # one finger across them without lifting (low: down near the bottom of the phone, under the buttons' columns).
    # Lets the pieces in `let_fall` (menu indices) drop. Takes mid-game screenshots on the way.
    f = Finger(pg)
    L = pg.evaluate('__game.layout()')
    t0, last = time.time(), None
    taken = set()
    while time.time() - t0 < secs:
        h = pg.evaluate('__game.hhh')
        if not h or h['phase'] in ('end', 'result', 'done'): break
        n = h['next']
        if h['phase'] == 'play' and n and h['panel'] and h['panel']['buttons']:
            hop = n['hop']
            if n['i'] in let_fall: hop = (hop + 2) % 5
            if hop != h['spot'] and hop != last:
                x, y = button(pg, hop)
                if low: y = L['cssH'] - 30
                if how == 'tap': f.tap(x, y)
                else:
                    if f.x is None: f.to(x, y)
                    else:
                        for k in (1, 2, 3, 4): f.to(f.x + (x - f.x) * k / 4, y)
                last = hop
            elif hop == h['spot']: last = None
        if shots is not None:
            air = len(h['air'])
            now = pg.evaluate('__game.audio.now()'); bite = any(e.get('kind') == 'eat' and now - e['t'] < 0.3 for e in h['log'])
            if 'busy' not in taken and air >= 3:
                pg.screenshot(path=os.path.join(SHOTS, 'busy.png')); taken.add('busy'); shots['busy'] = air
            if 'bite' not in taken and bite and h['misses'] >= 1 and air >= 2:
                pg.screenshot(path=os.path.join(SHOTS, 'bite.png')); taken.add('bite'); shots['bite'] = air
        time.sleep(0.03)
    f.lift()
    return pg.evaluate('__game.hhh')

def check_buttons(pg, tag):
    L = pg.evaluate('__game.layout()')
    bs = pg.evaluate('__game.hhh.panel.buttons')
    screen_bottom = L['viewY'] + (8 + 144) * L['S']
    sx0, sx1 = L['viewX'] + 16 * L['S'], L['viewX'] + 176 * L['S']
    check(len(bs) == 5 and all(b['y1'] - b['y0'] >= 56 for b in bs), '%s: five plate buttons, each at least 56 px tall (%s)' % (tag, [round(b['y1'] - b['y0']) for b in bs]))
    check(0 <= bs[0]['y0'] - screen_bottom <= 40, '%s: right under the game screen (%.0f px below it)' % (tag, bs[0]['y0'] - screen_bottom))
    check(all(b['y1'] <= L['cssH'] for b in bs), '%s: inside the visible page (bottom %.0f of %d)' % (tag, bs[0]['y1'], L['cssH']))
    check(abs(bs[0]['x0'] - sx0) < 6 and abs(bs[4]['x1'] - sx1) < 6 and all(bs[i]['x1'] <= bs[i + 1]['x0'] for i in range(4)), '%s: across the width of the screen, left to right' % tag)
    check(sum(1 for b in bs if b['lit']) == 1, '%s: one lit, the one in use' % tag)

def read_lines(pg, n, secs=12):
    # Tap through the result lines like a person: wait until each has typed out and been up a moment.
    seen = []
    t0 = time.time()
    while time.time() - t0 < secs and pg.evaluate('__game.dialogue.active'):
        cur = pg.evaluate('__game.dialogue.current.text')
        if not seen or seen[-1] != cur: seen.append(cur)
        time.sleep(1.4)
        pg.touchscreen.tap(195, 600)
    return seen

with sync_playwright() as p:
    b = p.chromium.launch(executable_path=CHROME, args=['--autoplay-policy=no-user-gesture-required']) if CHROME else p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    COPY = None

    # ---- 1. no flag: the menorah only flares, however often it's poked; ?skip=hhh does nothing ----
    pg, errs = new_page(b)
    pg.goto(BASE + '?skip=room')
    wait(pg, '__game.scene === "room" && !__game.transitioning')
    COPY = pg.evaluate(COPYJS)
    pg.touchscreen.tap(195, 600)
    for _ in range(4): poke(pg)
    time.sleep(0.8)
    check(pg.evaluate('__game.scene') == 'room', 'without ?hhh=1, four pokes leave you in the bullpen')
    check(pg.evaluate('__game.hhhState.allowed') is False, 'without ?hhh=1 the game is not allowed')
    check(pg.evaluate('__game.debug.startHanukkah()') is False, 'and it cannot be started at all')
    pg.goto(BASE + '?skip=hhh')
    time.sleep(1)
    check(pg.evaluate('__game.scene') == 'title', '?skip=hhh without the flag opens the title as normal')
    check(not errs, 'no errors (no flag): %s' % errs[:3])
    pg.close()

    # ---- 2. with the flag: second poke opens it; never moving loses ----
    pg, errs = new_page(b)
    pg.goto(BASE + '?hhh=1&skip=room')
    wait(pg, '__game.scene === "room" && !__game.transitioning')
    pg.touchscreen.tap(195, 600)
    poke(pg)
    time.sleep(0.6)
    check(pg.evaluate('__game.scene') == 'room', 'the first poke only flares')
    poke(pg)
    check(wait(pg, '__game.scene === "hanukkah"', 3), 'the second poke opens HUNGRY HUNGRY HANUKKAH')
    wait(pg, '__game.hhh && __game.hhh.panel && __game.hhh.panel.name', 3)
    time.sleep(0.4)
    h = pg.evaluate('__game.hhh')
    check(h['panel']['how'] and h['panel']['how']['text'] == COPY['hanukkah']['how'], 'the name comes up with "%s"' % COPY['hanukkah']['how'])
    check(pg.evaluate('__game.audio.health().chip') is True, 'the song plays on the handheld chip')
    pg.screenshot(path=os.path.join(SHOTS, 'name.png'))
    counts = []
    t0 = time.time()
    while time.time() - t0 < 8:
        h = pg.evaluate('__game.hhh')
        c = h['panel'] and h['panel']['count'] and h['panel']['count']['text']
        if c == '2': pg.screenshot(path=os.path.join(SHOTS, 'count.png'))
        if c and (not counts or counts[-1] != c): counts.append(c)
        if h['phase'] == 'play': break
        time.sleep(0.03)
    check(counts == COPY['hanukkah']['count'], 'the count is 3, 2, 1, EAT (%s)' % counts)
    check(wait(pg, '__game.hhh && __game.hhh.phase === "end"', 20), 'never moving: it ends')
    h = pg.evaluate('__game.hhh')
    check(h['result'] == 'over' and h['misses'] == 3, 'three on the carpet: over (lit %d)' % h['lit'])
    check([d['n'] for d in h['drops']] == [0, 1, 2] and h['bounces'][0]['i'] == 0, 'the first piece still bounced where the leader began; then three fell at one hop, each another one there: %s' % [(d['hop'], d['n']) for d in h['drops']])
    time.sleep(0.6)
    pg.screenshot(path=os.path.join(SHOTS, 'over.png'))
    wait(pg, '__game.dialogue.active', 6)
    pg.touchscreen.tap(195, 600)
    time.sleep(0.1)
    check(pg.evaluate('__game.dialogue.active'), 'a tap straight after the end does not skip the line')
    lines = read_lines(pg, 1)
    check(lines == [COPY['hanukkah']['lose']], 'the lose line: %s' % lines)
    check(wait(pg, '__game.scene === "room" && !__game.transitioning', 4), 'back in the bullpen')
    check('sufganiyah' not in pg.evaluate('__game.state.loot'), 'nothing gained')
    check(pg.evaluate('__game.audio.health().chip') is False, 'the song is back')

    # a tap on the panel while standing by the menorah does not reopen it (found by the first playtest)
    pg.evaluate('__game.debug.warp(6, 3, "up")'); time.sleep(0.5)
    L = pg.evaluate('__game.layout()')
    pg.touchscreen.tap(195, L['panelY'] + 240); time.sleep(0.8)
    check(pg.evaluate('__game.scene') == 'room', 'after a go, a tap on the panel by the menorah does not reopen it')
    # ---- 3. after a go, one poke opens it; playing well wins ----
    poke(pg)
    check(wait(pg, '__game.scene === "hanukkah"', 3), 'after a go, one poke opens it again')
    wait(pg, '__game.hhh && __game.hhh.phase === "count"', 8)
    check(pg.evaluate('__game.hhh.spot') == 0, 'the leader starts under the first hop')
    pg.keyboard.press('Digit3'); time.sleep(0.15)
    check(pg.evaluate('__game.hhh.spot') == 2, 'key 3: the third spot')
    pg.keyboard.press('ArrowRight'); pg.keyboard.press('ArrowRight'); time.sleep(0.1)
    check(pg.evaluate('__game.hhh.spot') == 4, 'right arrow twice: two spots along')
    pg.keyboard.press('ArrowLeft'); time.sleep(0.1)
    check(pg.evaluate('__game.hhh.spot') == 3, 'left arrow: one back')
    pg.keyboard.press('Digit1'); time.sleep(0.15)
    check(pg.evaluate('__game.hhh.spot') == 0, 'key 1: back under the first hop')
    check_buttons(pg, '390x740')
    shots = {}
    h = play_well(pg, how='tap', let_fall=(1,), shots=shots)
    check(h and h['result'] == 'win' and h['lit'] == 8 and h['misses'] == 1, 'tapping the plate buttons: all eight lit with one let fall (lit %s, misses %s)' % (h and h['lit'], h and h['misses']))
    check(len(h['bounces']) >= 40, 'every bounce on the plate: %d' % len(h['bounces']))
    check(max(b['late'] for b in h['bounces']) < 0.3, 'none later than the grace')
    secs = (h['eaten'][-1]['beat']) * 60 / 112 if h and h['eaten'] else 0
    check(44 < secs < 56, 'about %.0f seconds from EAT to the eighth candle' % secs)
    check('busy' in shots, 'three in the air at once (busy.png): %s' % shots)
    hop = h['drops'][0]['hop'] if h and h['drops'] else 0
    px = pg.evaluate('''(hop) => { const c = __game.sceneObj.gb.getContext('2d'); const x = __game.hhh.hops[hop];
      const d = c.getImageData(x - 6, 138, 12, 5).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i + 2] < 120) n++; return n; }''', hop)
    check(px >= 10, 'the splat is on the carpet where it fell (%d warm pixels at hop %d)' % (px, hop))
    check(sorted(set(e['mouth'] for e in h['eaten'])) == [0, 1, 2], 'all three teammates ate')
    pg.screenshot(path=os.path.join(SHOTS, 'win.png'))
    wait(pg, '__game.dialogue.active', 6)
    lines = read_lines(pg, 2)
    loot_line = COPY['chest'].replace('{loot}', COPY['loot']['sufganiyah'])
    check(lines == [COPY['hanukkah']['win'], loot_line], 'the win line, then "%s": %s' % (loot_line, lines))
    check(wait(pg, '__game.scene === "room" && !__game.transitioning', 4), 'back in the bullpen')
    check(pg.evaluate('__game.state.loot').count('sufganiyah') == 1, 'the sufganiyah is in the loot')
    for _ in range(3): poke(pg)
    time.sleep(0.8)
    check(pg.evaluate('__game.scene') == 'room', 'once won, the menorah only flares')
    check(not errs, 'no errors (flag): %s' % errs[:3])
    pg.close()

    # ---- 4. the direct link ----
    pg, errs = new_page(b)
    pg.goto(BASE + '?hhh=1&skip=hhh')
    time.sleep(1.2)
    check(pg.evaluate('__game.scene') == 'hanukkah', '?hhh=1&skip=hhh opens the game straight away')
    check(pg.evaluate('__game.hhh.phase') == 'name', 'and waits on the name for the first tap (sound needs a tap)')
    pg.touchscreen.tap(195, 600)
    check(wait(pg, '__game.hhh.phase === "play"', 8), 'after a tap, the count runs and the game starts')
    check(not errs, 'no errors (direct link): %s' % errs[:3])
    pg.close()

    # ---- 4b. a win by sliding one finger across the buttons, and one sliding low on the phone ----
    for low in (False, True):
        pg, errs = new_page(b)
        pg.goto(BASE + '?hhh=1&skip=hhh'); time.sleep(1.2)
        pg.touchscreen.tap(195, 600)
        wait(pg, '__game.hhh.phase === "play"', 10)
        h = play_well(pg, how='slide', low=low)
        tag = 'sliding low on the phone' if low else 'sliding across the buttons'
        check(h and h['result'] == 'win' and h['misses'] == 0, '%s, never lifting: a clean win (lit %s, misses %s)' % (tag, h and h['lit'], h and h['misses']))
        check(not errs, 'no errors (%s): %s' % (tag, errs[:3]))
        pg.close()

    # ---- 4c. an iPhone-shaped tall page with the browser bars taking space: the buttons sit right under the screen ----
    pg = b.new_page(viewport={'width': 402, 'height': 780}, device_scale_factor=3, has_touch=True, is_mobile=True)
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(BASE + '?hhh=1&skip=hhh'); time.sleep(1.2)
    pg.touchscreen.tap(201, 640)
    wait(pg, '__game.hhh.phase === "play"', 10)
    check_buttons(pg, '402x780')
    pg.screenshot(path=os.path.join(SHOTS, 'tall.png'))
    h = play_well(pg, how='tap')
    check(h and h['result'] == 'win' and h['misses'] == 0, '402x780: tapping the buttons, a clean win (lit %s, misses %s)' % (h and h['lit'], h and h['misses']))
    check(not errs, 'no errors (402x780): %s' % errs[:3])
    pg.close()

    # ---- 5. a received card with six stickers draws them all ----
    pg, errs = new_page(b)
    pg.goto(BASE + '?skip=card')
    wait(pg, '__game.scene === "card"', 5)
    link = pg.evaluate('(() => { const s = __game.state; s.loot = ["snowflake", "invite", "ribbon", "star", "cup", "sufganiyah"]; return __game.toLink(); })()')
    pg.goto(BASE + link.split('/', 3)[-1] if link.startswith('http') else BASE + link)
    time.sleep(2)
    check(pg.evaluate('__game.state.loot').count('sufganiyah') == 1, 'a card link carries the sufganiyah')
    pg.screenshot(path=os.path.join(SHOTS, 'card-six.png'))
    check(not errs, 'no errors (card): %s' % errs[:3])
    b.close()

bad = [m for ok, m in checks if not ok]
print('%d passed, %d failed' % (len(checks) - len(bad), len(bad)))
sys.exit(1 if bad else 0)
