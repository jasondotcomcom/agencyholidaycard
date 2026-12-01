# The bullpen's picking and gathering at four phone sizes, by touch: markers over who can still be
# picked, the four party slots, and nothing in the panel overlapping. Run from repo root:
#   python3 tools/e2e-room.py        (serves public/ itself on :8768)
import functools, http.server, os, sys, threading, time
from playwright.sync_api import sync_playwright

PORT = 8768
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SHOTS = os.environ.get('AHC_SHOTS', '/home/claude/shots')
os.makedirs(SHOTS, exist_ok=True)

class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(H, directory=os.path.join(ROOT, 'public')))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = 'http://127.0.0.1:%d/?skip=gather' % PORT

checks = []
def check(cond, msg):
    checks.append((bool(cond), msg))
    print(('ok   ' if cond else 'FAIL ') + msg)

def hit(a, b):
    return a and b and a['x'] < b['x'] + b['w'] and b['x'] < a['x'] + a['w'] and a['y'] < b['y'] + b['h'] and b['y'] < a['y'] + a['h']

SIZES = [(390, 740), (390, 664), (375, 667), (360, 640)]
PICK = 'copywriter'
JOIN = ['artdirector', 'suit', 'ceo']

with sync_playwright() as p:
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    for (W, Hh) in SIZES:
        tag = '%dx%d' % (W, Hh)
        big = (W, Hh) == (390, 740)
        errors = []
        ctx = b.new_context(viewport={'width': W, 'height': Hh}, has_touch=True, is_mobile=True, device_scale_factor=2)
        page = ctx.new_page()
        page.on('console', lambda m: errors.append('console: ' + m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
        cdp = ctx.new_cdp_session(page)
        ev = page.evaluate
        def touch(kind, x, y):
            pts = [] if kind == 'touchEnd' else [{'x': x, 'y': y, 'id': 1}]
            cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})
        def tap(x, y):
            touch('touchStart', x, y); time.sleep(0.03); touch('touchEnd', x, y)
        def wait(js, timeout=8):
            t0 = time.time()
            while time.time() - t0 < timeout:
                if ev(js): return True
                time.sleep(0.05)
            return False
        def tile_css(tx, ty):
            l = ev('__game.layout()'); return l['viewX'] + (tx * 16 + 8) * l['S'], l['viewY'] + (ty * 16 + 8) * l['S']
        def info(): return ev('__game.room.debugInfo()')
        def rec(job): return [r for r in info()['recruits'] if r['job'] == job][0]
        def ask(job):
            r = rec(job); x, y = tile_css(r['x'], r['y']); tap(x, y)
            ok_ = wait('__game.dialogue.choosing', 10)
            page.wait_for_timeout(350)
            return ok_
        def choose(cid):
            for bb in ev('__game.buttons()'):
                if bb['id'] == 'choice:' + cid:
                    tap(bb['x'] + bb['w'] / 2, bb['y'] + bb['h'] / 2); break
            wait('!__game.dialogue.active', 3); page.wait_for_timeout(120)
        def shot(name):
            if big: page.screenshot(path=os.path.join(SHOTS, name + '.png'))
        def panel_ok(step):
            d = info(); P = d['panel']
            if not P: check(False, '%s %s: panel rects exposed' % (tag, step)); return d
            parts = ([('prompt', P['prompt'])] if P['prompt'] else []) + [('slot%d' % i, s) for i, s in enumerate(P['slots'])]
            bad = [n for n, r in parts for o in (P['cons'], P['dialogue'], P['choices']) if hit(r, o)]
            l = ev('__game.layout()')
            out = [n for n, r in parts if r['x'] < l['panelX'] or r['x'] + r['w'] > l['panelX'] + l['panelW'] or r['y'] < l['panelY'] or r['y'] + r['h'] > l['panelY'] + l['panelH']]
            check(not bad and not out, '%s %s: prompt and slots clear of Cons/card, dialogue, choices, inside the panel %s' % (tag, step, bad + out))
            return d
        def markers_ok(step, n, exclude):
            d = info(); ms = d['markers']
            jobs = [m['job'] for m in ms]
            check(len(ms) == n and not (set(jobs) & set(exclude)), '%s %s: %d markers, none over the party (%s)' % (tag, step, n, jobs))
            return d
        def slots_ok(step, party, scale=None):
            P = info()['panel']; js = [s['job'] for s in P['slots']]
            want = party + [None] * (4 - len(party))
            check(js == want and (scale is None or P['slotScale'] == scale), '%s %s: slots %s (scale %s)' % (tag, step, js, P['slotScale']))

        page.goto(URL)
        check(wait("__game.scene === 'room' && !__game.transitioning", 6), tag + ' bullpen up, picking')
        COPY = ev("import('/data/copy.js').then(m => ({ pickYou: m.COPY.pickYou, gather: m.COPY.gather }))")
        # Keep the wanderer out of the way: this test is about gathering, not his encounter.
        ev("(() => { const n = __game.room.npcs.find(q => q.id === 'gotasec'); if (n) n.done = true; })()")
        page.wait_for_timeout(300)
        d = info()
        check(d['picking'], tag + ' picking')
        markers_ok('picking', 6, [])
        P = panel_ok('picking')['panel']
        check(P['prompt'] and P['prompt']['text'] == COPY['pickYou'] and P['prompt']['px'] >= 22, '%s picking prompt is COPY.pickYou, big (%s)' % (tag, P['prompt'] and P['prompt']['px']))
        slots_ok('picking', [], 2)
        shot('room-pick')

        # Pick yourself by touch.
        check(ask(PICK), tag + ' tap a recruit: choice opens')
        d = markers_ok('pick choice open', 6, [])
        check(sum(1 for m in d['markers'] if m['big']) == 1 and [m for m in d['markers'] if m['big']][0]['job'] == PICK, tag + ' the one being asked has the bigger chevron, no stacking')
        P = panel_ok('pick choice open')['panel']
        check(len(P['slots']) == 4, '%s slots stay visible (smaller) with the choice open' % tag)
        choose('me')
        check(ev('__game.state.party') == [PICK], tag + ' picked ' + PICK)
        page.wait_for_timeout(150)
        markers_ok('picked', 5, [PICK])
        P = panel_ok('picked')['panel']
        check(P['prompt'] and P['prompt']['text'] == COPY['gather'], tag + ' gathering prompt is COPY.gather')
        slots_ok('picked', [PICK], 2)
        shot('room-picked')

        party = [PICK]
        for k, job in enumerate(JOIN):
            check(ask(job), '%s walk to %s: choice opens' % (tag, job))
            markers_ok('asking ' + job, 5 - k, party)
            panel_ok('asking ' + job)
            if len(info()['panel']['slots']) == 4: slots_ok('asking ' + job, party)
            else: check(False, '%s asking %s: slots visible with the choice open' % (tag, job))
            if k == 1: shot('room-choice')
            choose('join')
            party.append(job)
            check(ev('__game.state.party') == party, '%s %s joined' % (tag, job))
            if len(party) < 4:
                page.wait_for_timeout(200)
                markers_ok('party of %d' % len(party), 6 - len(party), party)
                panel_ok('party of %d' % len(party))
                slots_ok('party of %d' % len(party), party, 2)
                if len(party) == 3: page.wait_for_timeout(700); shot('room-three')
        # Full.
        d = info()
        check(not d['gathering'] and d['done'], tag + ' party full: done beat running')
        markers_ok('full', 0, party)
        panel_ok('full')
        slots_ok('full', party)
        # Mid-shine: a little after the beat the done moment lands on.
        wait_s = ev('__game.room.debugInfo().doneBeat - __game.audio.now()') + 0.2
        page.wait_for_timeout(max(0, int(wait_s * 1000)))
        shot('room-full')
        check(wait('!__game.room.debugInfo().done', 4), tag + ' done beat ends')
        page.wait_for_timeout(100)
        P = info()['panel']
        check(not P['slots'] and not P['prompt'] and P['cons'], tag + ' after the beat: panel back to the Cons only')
        check(not errors, '%s no page or console errors %s' % (tag, errors[:3]))
        ctx.close()

    # Keyboard: arrows move the focus chevron, enter asks, enter picks; enter on a facing recruit joins.
    ctx = b.new_context(viewport={'width': 390, 'height': 740})
    page = ctx.new_page(); ev = page.evaluate; errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(URL)
    page.wait_for_function("__game.scene === 'room' && !__game.transitioning")
    ev("(() => { const n = __game.room.npcs.find(q => q.id === 'gotasec'); if (n) n.done = true; })()")
    page.keyboard.press('ArrowRight'); page.wait_for_timeout(100)
    ms = ev('__game.room.debugInfo().markers')
    check(len(ms) == 6 and sum(1 for m in ms if m['big']) == 1, 'keyboard: six markers, one focused (%s)' % [m['job'] for m in ms if m['big']])
    page.keyboard.press('Enter'); page.wait_for_function('__game.dialogue.choosing'); page.wait_for_timeout(300)
    page.keyboard.press('Enter'); page.wait_for_timeout(150)
    check(len(ev('__game.state.party')) == 1 and len(ev('__game.room.debugInfo().markers')) == 5, 'keyboard: enter picks, five markers left')
    check(not errors, 'keyboard: no page errors %s' % errors[:3])
    ctx.close()
    b.close()
srv.shutdown()
fails = [m for ok_, m in checks if not ok_]
print('\n%d checks, %d failed' % (len(checks), len(fails)))
sys.exit(1 if fails else 0)
