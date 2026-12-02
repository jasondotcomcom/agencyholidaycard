# HUNGRY HUNGRY HANUKKAH at phone size, by touch. Without ?hhh=1 the menorah only ever flares. With it, the
# second poke opens the game; never moving loses (three on the carpet, the lose line, back to the bullpen, nothing
# gained); after a go one poke opens it again; playing well wins (all eight lit, the win line and the loot line,
# 'sufganiyah' in the loot, back to the bullpen); once won it only flares. ?hhh=1&skip=hhh opens it straight away.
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

def tap_spot(pg, s):
    L = pg.evaluate('__game.layout()')
    x = L['viewX'] + [76, 102, 128][s] * L['S']
    pg.touchscreen.tap(x, L['panelY'] + 200)

def play_well(pg, secs=70):
    t0, shot = time.time(), False
    while time.time() - t0 < secs:
        h = pg.evaluate('__game.hhh')
        if not h or h['phase'] in ('end', 'result', 'done'): return h
        bn = h['beatNow']
        if bn is not None:
            eaten = {e['i'] for e in h['eaten']}
            want = None
            for n in h['needs']:
                if n['i'] in eaten: continue
                for q in n['needs']:
                    if q['beat'] >= bn - 0.15 and (want is None or q['beat'] < want['beat']): want = q
            if want and want['spot'] != h['spot'] and want['beat'] - bn < 0.9: tap_spot(pg, want['spot'])
        if not shot and h['lit'] >= 4 and len(h['air']) >= 2:
            pg.screenshot(path=os.path.join(SHOTS, 'two-in-the-air.png')); shot = True
        time.sleep(0.04)
    return pg.evaluate('__game.hhh')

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
    check(pg.evaluate('__game.audio.health().lcd') is True, 'the song plays as LCD beeps')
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
    pg.screenshot(path=os.path.join(SHOTS, 'over.png'))
    wait(pg, '__game.dialogue.active', 6)
    pg.touchscreen.tap(195, 600)
    time.sleep(0.1)
    check(pg.evaluate('__game.dialogue.active'), 'a tap straight after the end does not skip the line')
    lines = read_lines(pg, 1)
    check(lines == [COPY['hanukkah']['lose']], 'the lose line: %s' % lines)
    check(wait(pg, '__game.scene === "room" && !__game.transitioning', 4), 'back in the bullpen')
    check('sufganiyah' not in pg.evaluate('__game.state.loot'), 'nothing gained')
    check(pg.evaluate('__game.audio.health().lcd') is False, 'the song is back')

    # a tap on the panel while standing by the menorah does not reopen it (found by the first playtest)
    pg.evaluate('__game.debug.warp(6, 3, "up")'); time.sleep(0.5)
    L = pg.evaluate('__game.layout()')
    pg.touchscreen.tap(195, L['panelY'] + 240); time.sleep(0.8)
    check(pg.evaluate('__game.scene') == 'room', 'after a go, a tap on the panel by the menorah does not reopen it')
    # ---- 3. after a go, one poke opens it; playing well wins ----
    poke(pg)
    check(wait(pg, '__game.scene === "hanukkah"', 3), 'after a go, one poke opens it again')
    wait(pg, '__game.hhh && __game.hhh.phase === "count"', 8)
    pg.keyboard.press('Digit1'); time.sleep(0.1)
    check(pg.evaluate('__game.hhh.spot') == 0, 'key 1 puts the plate on the left')
    pg.keyboard.press('ArrowRight'); time.sleep(0.1)
    check(pg.evaluate('__game.hhh.spot') == 1, 'right arrow moves it one along')
    pg.keyboard.press('Digit3'); time.sleep(0.1)
    check(pg.evaluate('__game.hhh.spot') == 2, 'key 3 puts it on the right')
    h = play_well(pg)
    check(h and h['result'] == 'win' and h['lit'] == 8 and h['misses'] == 0, 'playing well: all eight lit, nothing on the carpet')
    secs = (h['eaten'][-1]['beat']) * 60 / 112 if h and h['eaten'] else 0
    check(30 < secs < 45, 'about %.0f seconds from EAT to the eighth candle' % secs)
    check(sorted(e['mouth'] for e in h['eaten']) == [0, 0, 0, 1, 1, 1, 2, 2], 'all three teammates ate')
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
