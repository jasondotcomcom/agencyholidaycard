# HUNGRY HUNGRY HANUKKAH (the Game Boy Color remake) at phone size, by touch. Without ?hhh=1 the menorah only ever
# flares. With it, the second poke opens the game; never moving loses (three splats on the carpet, the lose line,
# back to the bullpen, nothing gained); after a go one poke opens it again; the keys pick the five spots; flicking
# wins, reading each piece's route from the game (one let fall on purpose: its splat stays and is made up; all eight
# lit, the win line and the loot line, 'sufganiyah' in the loot, back to the bullpen); won with a drop it opens again; won clean (the golden one) it only flares.
# ?hhh=1&skip=hhh opens it straight away. At 390x740 and 402x780: a tap moves nothing, a flick moves one spot
# anywhere on the page, one long swipe is still one spot, the page never scrolls, the
# markers sit right under the screen, a whole game is won by flicking, and ?seed= replays a menu.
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

def flick_steps(f, pg, n, y=None):
    # Move the plate n spots (negative: left): n separate flicks, one spot each, anywhere on the page.
    L = pg.evaluate('__game.layout()')
    T = pg.evaluate("(async () => (await import('/data/hanukkah.js')).HHH.flick)()")
    y = y if y is not None else L['panelY'] + 140
    d = 1 if n > 0 else -1
    dist = T['first'] + 8
    x0 = L['cssW'] / 2 - d * dist / 2
    for _ in range(abs(n)):
        f.to(x0, y)
        for k in range(1, 3): f.to(x0 + d * dist * k / 2, y + k)   # a little drift downward: vertical is ignored
        f.lift()

def play_well(pg, secs=90, let_fall=(), shots=None):
    # Flick the plate to wherever it is needed next (read from the game) as soon as the one before is done.
    # Lets the pieces in `let_fall` (menu indices) drop. Takes mid-game screenshots on the way.
    f = Finger(pg)
    t0 = time.time()
    taken = set()
    while time.time() - t0 < secs:
        h = pg.evaluate('__game.hhh')
        if not h or h['phase'] in ('end', 'result', 'done'): break
        n = h['next']
        if h['phase'] == 'play' and n:
            want = n['spot'] if n['i'] not in let_fall else (n['spot'] + 2) % 5
            if want != h['spot']: flick_steps(f, pg, want - h['spot'])
        if shots is not None:
            air = h['air']
            now = pg.evaluate('__game.audio.now()'); bite = any(e.get('kind') == 'eat' and now - e['t'] < 0.3 for e in h['log'])
            menu = h['menu']
            # a skipping latke and a sufganiyah heading somewhere other than the next spot along, both in the air
            skip = any(a['food'] == 'latke' and a['to'] != 'mouth' and not a['due'] and a['to'] in menu[a['i']]['route'][1:] and abs(a['to'] - menu[a['i']]['route'][menu[a['i']]['route'].index(a['to']) - 1]) >= 2 for a in air)
            odd = any(a['food'] == 'sufganiyah' and a['to'] != 'mouth' and not a['due'] and a['to'] in menu[a['i']]['route'][1:] and (a['to'] - menu[a['i']]['route'][menu[a['i']]['route'].index(a['to']) - 1]) != 1 for a in air)
            if 'routes' not in taken and skip and odd:
                pg.screenshot(path=os.path.join(SHOTS, 'routes.png')); taken.add('routes'); shots['routes'] = len(air)
            if 'busy' not in taken and len(air) >= 2 and h['misses'] >= 1:
                pg.screenshot(path=os.path.join(SHOTS, 'busy.png')); taken.add('busy'); shots['busy'] = len(air)
            if 'bite' not in taken and bite and len(air) >= 1:
                pg.screenshot(path=os.path.join(SHOTS, 'bite.png')); taken.add('bite'); shots['bite'] = len(air)
        time.sleep(0.02)
    f.lift()
    return pg.evaluate('__game.hhh')

def check_markers(pg, tag):
    L = pg.evaluate('__game.layout()')
    ms = pg.evaluate('__game.hhh.panel.markers')
    screen_bottom = L['viewY'] + (8 + 144) * L['S']
    sx0, sx1 = L['viewX'] + 16 * L['S'], L['viewX'] + 176 * L['S']
    check(len(ms) == 5 and all(ms[i]['x1'] < ms[i + 1]['x0'] for i in range(4)), '%s: a row of five plate markers, left to right' % tag)
    check(0 <= ms[0]['y0'] - screen_bottom <= 50 and all(m['y1'] <= L['cssH'] for m in ms), '%s: right under the game screen (%.0f px below it), on the page' % (tag, ms[0]['y0'] - screen_bottom))
    check(ms[0]['x0'] >= sx0 and ms[4]['x1'] <= sx1, '%s: within the width of the screen' % tag)
    check(sum(1 for m in ms if m['lit']) == 1, '%s: one lit, the one in use' % tag)

def flick_checks(pg, tag):
    # While the name and the count are up: a tap moves nothing, one swipe is one spot however long, and the page never scrolls.
    f = Finger(pg)
    L = pg.evaluate('__game.layout()')
    s0 = pg.evaluate('__game.hhh.spot')
    for (x, y) in ((40, 200), (L['cssW'] / 2, L['panelY'] + 60), (L['cssW'] - 40, L['cssH'] - 40)):
        f.tap(x, y); time.sleep(0.05)
    check(pg.evaluate('__game.hhh.spot') == s0, '%s: a tap moves nothing' % tag)
    flick_steps(f, pg, 1, y=200); time.sleep(0.05)
    check(pg.evaluate('__game.hhh.spot') == s0 + 1, '%s: a short flick on the game screen moves one spot' % tag)
    flick_steps(f, pg, -1); time.sleep(0.05)
    check(pg.evaluate('__game.hhh.spot') == s0, '%s: a flick back in the panel, one back' % tag)
    # one long swipe right across the page, then back again without lifting: still one spot
    y = L['panelY'] + 100
    f.to(30, y)
    for k in range(1, 13): f.to(30 + (L['cssW'] - 60) * k / 12, y)
    check(pg.evaluate('__game.hhh.spot') == s0 + 1, '%s: one long swipe is one spot, not several' % tag)
    for k in range(1, 13): f.to(L['cssW'] - 30 - (L['cssW'] - 60) * k / 12, y)
    f.lift(); time.sleep(0.05)
    check(pg.evaluate('__game.hhh.spot') == s0 + 1, '%s: turning back in the same swipe does nothing' % tag)
    flick_steps(f, pg, 4); time.sleep(0.05)
    check(pg.evaluate('__game.hhh.spot') == 4, '%s: flick, flick, flick to the far end, and there it stops' % tag)
    flick_steps(f, pg, -3); time.sleep(0.05)
    check(pg.evaluate('__game.hhh.spot') == 1, '%s: three flicks back' % tag)
    sc = pg.evaluate('[window.scrollX, window.scrollY, document.scrollingElement.scrollTop, visualViewport.offsetTop, visualViewport.scale]')
    check(sc[:4] == [0, 0, 0, 0] and sc[4] == 1, '%s: the page never scrolled or zoomed %s' % (tag, sc))
    flick_steps(f, pg, -1); time.sleep(0.05)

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

    # ---- 1. switched off with ?hhh=0: the menorah only flares, however often it's poked; ?skip=hhh does nothing ----
    pg, errs = new_page(b)
    pg.goto(BASE + '?hhh=0&skip=room')
    wait(pg, '__game.scene === "room" && !__game.transitioning')
    COPY = pg.evaluate(COPYJS)
    pg.touchscreen.tap(195, 600)
    for _ in range(4): poke(pg)
    time.sleep(0.8)
    check(pg.evaluate('__game.scene') == 'room', 'with ?hhh=0, four pokes leave you in the bullpen')
    check(pg.evaluate('__game.hhhState.allowed') is False, 'with ?hhh=0 the game is not allowed')
    check(pg.evaluate('__game.debug.startHanukkah()') is False, 'and it cannot be started at all')
    pg.goto(BASE + '?hhh=0&skip=hhh')
    time.sleep(1)
    check(pg.evaluate('__game.scene') == 'title', '?skip=hhh switched off opens the title as normal')
    check(not errs, 'no errors (switched off): %s' % errs[:3])
    pg.close()

    # ---- 1b. LIVE, no flag at all: one poke only flares, the second opens the game ----
    pg, errs = new_page(b)
    pg.goto(BASE + '?skip=room')
    wait(pg, '__game.scene === "room" && !__game.transitioning')
    pg.touchscreen.tap(195, 600)
    check(pg.evaluate('__game.hhhState.allowed') is True, 'with no flag the game is allowed: it is live')
    poke(pg); time.sleep(0.8)
    check(pg.evaluate('__game.scene') == 'room', 'no flag: one poke flares and you stay in the bullpen')
    poke(pg)
    check(wait(pg, '__game.scene === "hanukkah"', 6), 'no flag: the second poke opens the game')
    check(not errs, 'no errors (live, no flag): %s' % errs[:3])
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
    check(wait(pg, '__game.hhh && __game.hhh.phase === "end"', 32), 'never moving: it ends')
    h = pg.evaluate('__game.hhh')
    check(h['result'] == 'over' and h['misses'] == 3, 'three on the carpet: over (lit %d)' % h['lit'])
    check(h['bounces'] and h['bounces'][0]['i'] == 0, 'the first piece still bounced where the leader began; then three fell: %s' % [(d['spot'], d['n']) for d in h['drops']])
    time.sleep(0.6)
    pg.screenshot(path=os.path.join(SHOTS, 'over.png'))
    wait(pg, '__game.dialogue.active', 10)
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
    check(pg.evaluate('__game.hhh.spot') == 0, 'the leader starts under the first spot')
    pg.keyboard.press('Digit3'); time.sleep(0.15)
    check(pg.evaluate('__game.hhh.spot') == 2, 'key 3: the third spot')
    pg.keyboard.press('ArrowRight'); pg.keyboard.press('ArrowRight'); time.sleep(0.1)
    check(pg.evaluate('__game.hhh.spot') == 4, 'right arrow twice: two spots along')
    pg.keyboard.press('ArrowLeft'); time.sleep(0.1)
    check(pg.evaluate('__game.hhh.spot') == 3, 'left arrow: one back')
    pg.keyboard.press('Digit1'); time.sleep(0.15)
    check(pg.evaluate('__game.hhh.spot') == 0, 'key 1: back to the first spot')
    check_markers(pg, '390x740')
    seed = pg.evaluate('__game.hhh.seed')
    shots = {}
    h = play_well(pg, let_fall=(1,), shots=shots)
    check(h and h['result'] == 'win' and h['lit'] == 8 and h['misses'] == 1, 'flicking (seed %s): all eight lit with one let fall (lit %s, misses %s)' % (seed, h and h['lit'], h and h['misses']))
    check(max(b['late'] for b in h['bounces']) < 0.3, 'none later than the grace')
    secs = (h['eaten'][-1]['beat']) * 60 / 112 if h and h['eaten'] else 0
    check(21 < secs < 58, 'about %.0f seconds from EAT to the eighth candle (one let fall)' % secs)
    check(len(set(tuple(m['route']) for m in h['menu'])) >= 4, 'the pieces took different routes: %s' % [''.join(str(x + 1) for x in m['route']) for m in h['menu']])
    sp = h['drops'][0]['spot'] if h and h['drops'] else 0
    px = pg.evaluate('''(spot) => { const c = __game.sceneObj.gb.getContext('2d'); const x = __game.hhh.hops[spot];
      const d = c.getImageData(x - 6, 138, 12, 5).data; let n = 0; for (let i = 0; i < d.length; i += 4) if (d[i] > 150 && d[i + 2] < 120) n++; return n; }''', sp)
    check(px >= 10, 'the splat is on the carpet where it fell (%d warm pixels at spot %d)' % (px, sp + 1))
    check(sorted(set(e['mouth'] for e in h['eaten'])) == [0, 1, 2], 'all three teammates ate')
    pg.screenshot(path=os.path.join(SHOTS, 'win.png'))
    wait(pg, '__game.dialogue.active', 10)
    lines = read_lines(pg, 2)
    loot_line = COPY['chest'].replace('{loot}', COPY['loot']['sufganiyah'])
    check(lines == [COPY['hanukkah']['win'], loot_line], 'the win line, then "%s": %s' % (loot_line, lines))
    check(wait(pg, '__game.scene === "room" && !__game.transitioning', 4), 'back in the bullpen')
    check(pg.evaluate('__game.state.loot').count('sufganiyah') == 1, 'the sufganiyah is in the loot')
    # won with one on the carpet: the plain one. The menorah flares on one poke and opens again on the second,
    # so there is still the golden one to go for.
    poke(pg); time.sleep(0.8)
    check(pg.evaluate('__game.scene') == 'room', 'won with a drop: one poke only flares')
    poke(pg)
    check(wait(pg, '__game.scene === "hanukkah"', 6), 'won with a drop: the second poke opens it again')
    pg.touchscreen.tap(195, 700)
    wait(pg, '__game.hhh && __game.hhh.phase === "play"', 12)
    h = play_well(pg)
    check(h and h['result'] == 'win' and h['misses'] == 0, 'second go: all eight, nothing dropped (lit %s, misses %s)' % (h and h['lit'], h and h['misses']))
    wait(pg, '__game.dialogue.active', 10)
    lines = read_lines(pg, 2)
    gold_line = COPY['chest'].replace('{loot}', COPY['loot']['goldsufganiyah'])
    check(lines == [COPY['hanukkah']['win'], gold_line], 'the win line, then "%s": %s' % (gold_line, lines))
    check(wait(pg, '__game.scene === "room" && !__game.transitioning', 4), 'back in the bullpen again')
    loot = pg.evaluate('__game.state.loot')
    check(loot.count('goldsufganiyah') == 1 and 'sufganiyah' not in loot, 'the golden one took the plain one\'s place: %s' % loot)
    for _ in range(3): poke(pg)
    time.sleep(0.8)
    check(pg.evaluate('__game.scene') == 'room', 'once the golden one is won, the menorah only flares')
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

    # ---- 4b. flicks at 390 wide and at an iPhone-shaped 402x780 page: taps, one spot a swipe, no scrolling,
    # a whole game won by flicking; ?seed= replays a menu ----
    for (w, hgt, dpr) in ((390, 740, 2), (402, 780, 3)):
        tag = '%dx%d' % (w, hgt)
        pg = b.new_page(viewport={'width': w, 'height': hgt}, device_scale_factor=dpr, has_touch=True, is_mobile=True)
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(BASE + '?hhh=1&skip=hhh'); time.sleep(1.2)
        pg.touchscreen.tap(w / 2, hgt - 60)
        t0 = time.time()
        flick_checks(pg, tag)
        print('     flick checks took %.1f s, phase now %s' % (time.time() - t0, pg.evaluate('__game.hhh.phase')))
        wait(pg, '__game.hhh.phase === "play"', 10)
        check_markers(pg, tag)
        seed = pg.evaluate('__game.hhh.seed')
        shots = {} if w == 402 else None
        h = play_well(pg, shots=shots)
        check(h and h['result'] == 'win' and h['misses'] == 0, '%s: flicking, a clean win (seed %s, lit %s, misses %s %s)' % (tag, seed, h and h['lit'], h and h['misses'], h and h['drops']))
        if shots is not None: print('     shots:', shots)
        check(not errs, 'no errors (%s): %s' % (tag, errs[:3]))
        menu = h['menu']
        pg.goto(BASE + '?hhh=1&skip=hhh&seed=%s' % seed); time.sleep(1.0)
        check(pg.evaluate('__game.hhh.menu') == menu, '%s: ?seed=%s replays the same menu' % (tag, seed))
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
    link = pg.evaluate('(() => { const s = __game.state; s.loot = ["snowflake", "invite", "ribbon", "star", "cup", "goldsufganiyah"]; return __game.toLink(); })()')
    pg.goto(BASE + link.split('/', 3)[-1] if link.startswith('http') else BASE + link)
    time.sleep(2)
    check(pg.evaluate('__game.state.loot').count('goldsufganiyah') == 1, 'a card link carries the golden sufganiyah')
    pg.screenshot(path=os.path.join(SHOTS, 'card-gold.png'))
    check(not errs, 'no errors (card): %s' % errs[:3])
    b.close()

bad = [m for ok, m in checks if not ok]
print('%d passed, %d failed' % (len(checks) - len(bad), len(bad)))
sys.exit(1 if bad else 0)
