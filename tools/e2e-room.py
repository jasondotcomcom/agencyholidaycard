# The bullpen's picking and gathering at four phone sizes, by touch: markers over who can still be
# picked, the four party slots, and nothing in the panel overlapping. Then the studio and the boardroom
# at 390x740 by touch: the people who stand and talk, the wanderers (dodged, fought, gone after),
# the Hold's penalty on the Committee clock, and a run to the card that skips everything optional.
# Room shots go to $AHC_SHOTS/rooms. Run from repo root:
#   python3 tools/e2e-room.py        (serves public/ itself on :8768)
import functools, http.server, os, sys, threading, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_dodge import wait_safe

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

    # ================= the studio and the boardroom (390x740, touch) =================
    RSHOTS = os.path.join(SHOTS, 'rooms'); os.makedirs(RSHOTS, exist_ok=True)
    BASE = 'http://127.0.0.1:%d/' % PORT
    PEOPLE = {}
    def rooms_page(q, size=(390, 740)):
        ctx = b.new_context(viewport={'width': size[0], 'height': size[1]}, has_touch=True, is_mobile=True, device_scale_factor=2)
        page = ctx.new_page(); errs = []
        page.on('console', lambda m: errs.append('console(%s): %s' % (q, m.text)) if m.type == 'error' else None)
        page.on('pageerror', lambda e: errs.append('pageerror(%s): %s' % (q, e)))
        cdp = ctx.new_cdp_session(page)
        page.goto(BASE + q)
        page.wait_for_function('typeof window.__game !== "undefined"', timeout=10000)
        return ctx, page, cdp, errs

    class R:
        # Small helpers bound to one page.
        def __init__(s, page, cdp): s.page, s.cdp, s.ev = page, cdp, page.evaluate
        def touch(s, kind, x, y):
            pts = [] if kind == 'touchEnd' else [{'x': x, 'y': y, 'id': 1}]
            s.cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})
        def tap(s, x, y): s.touch('touchStart', x, y); time.sleep(0.03); s.touch('touchEnd', x, y)
        def wait(s, js, timeout=8):
            t0 = time.time()
            while time.time() - t0 < timeout:
                if s.ev(js): return True
                time.sleep(0.05)
            return False
        def tile(s, tx, ty):
            l = s.ev('__game.layout()'); return l['viewX'] + (tx * 16 + 8) * l['S'], l['viewY'] + (ty * 16 + 8) * l['S']
        def tap_tile(s, tx, ty): s.tap(*s.tile(tx, ty))
        def panel_tap(s):
            l = s.ev('__game.layout()'); s.tap(l['panelX'] + l['panelW'] / 2, l['panelY'] + l['panelH'] * 0.6)
        def clear(s, limit=40):
            n = 0
            while s.ev('__game.dialogue.active') and n < limit: s.panel_tap(); time.sleep(0.12); n += 1
        def info(s): return s.ev('__game.room.debugInfo()')
        def npc(s, id_):
            ns = [n for n in s.info()['npcs'] if n['id'] == id_]; return ns[0] if ns else None
        def shot(s, name): s.page.screenshot(path=os.path.join(RSHOTS, name + '.png'))
        def btn(s, id_):
            for bb in s.ev('__game.buttons()'):
                if bb['id'] == id_: return bb['x'] + bb['w'] / 2, bb['y'] + bb['h'] / 2
            return None
        def to_beat(s): return s.ev('(() => { const a = __game.audio; const n = a.now(); return a.beats(n).next.t - n; })()')
        def fight(s, defend=True, limit=120, on_choose=None):
            # Play a side fight by touch: first move each turn, on the beat; DEFEND on the beat if asked.
            t0 = time.time()
            while time.time() - t0 < limit:
                ph = s.ev('__game.sceneObj && __game.sceneObj.phase')
                if ph in ('end', 'done', None): return True
                if ph == 'choose':
                    if on_choose: on_choose(); on_choose = None
                    xy = s.btn('move0')
                    if xy: s.tap(*xy)
                    s.wait("__game.sceneObj.phase !== 'choose'", 3)
                elif ph == 'aim':
                    l = s.ev('__game.layout()'); time.sleep(max(0, s.to_beat() - 0.005))
                    s.tap(l['panelX'] + l['panelW'] / 2, l['panelY'] + l['panelH'] * 0.45)
                    s.wait("__game.sceneObj.phase !== 'aim'", 3)
                elif ph == 'defend':
                    if defend:
                        xy = s.btn('defend'); time.sleep(max(0, s.to_beat() - 0.005)); s.tap(*xy)
                    s.wait("__game.sceneObj.phase !== 'defend'", 4)
                else: time.sleep(0.04)
            return False

    COPYP = None

    # ---- the studio on arrival: people, the wanderer, the clock over the table ----
    ctx, page, cdp, errs = rooms_page('?skip=studio'); r = R(page, cdp)
    COPYP = r.ev("import('/data/copy.js').then(m => m.COPY.people)")
    still = True
    while r.ev('__game.transitioning || __game.scene !== "room"'):
        n = r.npc('followup')
        if n and (n['x'], n['y']) != (32, 96): still = False
        time.sleep(0.03)
    check(still, 'studio: the follow-up stands still while the screen opens')
    page.wait_for_timeout(500)
    d = r.info()
    check(d['people'] == [{'id': 'producer', 'x': 4, 'y': 2, 'dir': 'down'}, {'id': 'intern', 'x': 10, 'y': 5, 'dir': 'left'}], 'studio: the Producer and the Intern stand where the data puts them %s' % d['people'])
    n = r.npc('followup')
    check(n and n['kind'] == 'wander' and n['sprite'] == 'gotasec' and not n['done'] and (n['x'], n['y']) != (32, 96), 'studio: the follow-up walks his loop %s' % n)
    mk = d['markerAt'].get('deadline')
    check(mk and mk['icon'] == 'clock' and mk['x'] == 5 * 16 + 8 - 8 and mk['y'] <= 7 * 16 - 8, 'studio: the clock bobs over the middle of the table %s' % mk)
    r.shot('studio-arrival')
    # No clock on the wall any more: (4,1) is plain wall.
    r.tap_tile(4, 1); page.wait_for_timeout(900)
    check(not r.ev('__game.dialogue.active') and r.ev('__game.scene') == 'room', 'studio: tapping the plain wall at (4,1) does nothing')

    def talk(rr, pid, tx, ty, name):
        # Tap them, they say their line with their face and name.
        if not wait_safe(rr.ev, tx, ty): check(False, 'no clear moment to walk to ' + pid)
        rr.tap_tile(tx, ty)
        ok_ = rr.wait('__game.dialogue.active', 10); rr.wait('__game.dialogue.shown >= __game.dialogue.current.text.length', 4); rr.page.wait_for_timeout(200)
        cur = rr.ev('__game.dialogue.current'); dl = rr.ev('__game.dialogue.drawnLine')
        want = COPYP[pid]
        check(ok_ and cur['who'] == pid and cur['text'] == want['line'][0] and dl['face'] == pid and dl['name'] == want['name'],
              'talk to %s: their face, the name %r, the line %r (%s %s)' % (pid, want['name'], want['line'][0], cur, dl))
        lay = rr.ev('__game.layout()'); bx = dl['box']
        check(bx['x'] >= lay['panelX'] and bx['x'] + bx['w'] <= lay['panelX'] + lay['panelW'] and bx['y'] + bx['h'] <= lay['panelY'] + lay['panelH'], '%s: the dialogue box fits the panel' % pid)
        rr.shot(name)
        # Nobody catches you while you talk.
        rr.page.wait_for_timeout(2500)
        check(rr.ev('__game.scene') == 'room' and rr.ev('__game.dialogue.active'), '%s: still talking, nobody caught you' % pid)
        rr.clear()
        g = rr.info()['grace']
        check(g > 0.8, '%s: after talking, the same grace period as any talk (%.2f)' % (pid, g))

    talk(r, 'producer', 4, 2, 'talk-producer')
    talk(r, 'intern', 10, 5, 'talk-intern')
    # Keyboard: use from a neighbouring tile talks too.
    r.ev('__game.debug.warp(5,2,"left")'); page.keyboard.press('Space'); page.wait_for_timeout(200)
    check(r.ev('__game.dialogue.active') and r.ev('__game.dialogue.current.who') == 'producer', 'keyboard: use next to the Producer talks')
    r.clear()
    check(r.info()['people'][0]['dir'] == 'down', 'the Producer turns back once the talk is over')
    # A person is solid: you can't walk onto them.
    r.ev('__game.debug.warp(4,3,"up")'); page.keyboard.down('ArrowUp'); page.wait_for_timeout(500); page.keyboard.up('ArrowUp')
    check(r.info()['leader']['tile'] == [4, 3], 'the Producer is solid')

    # ---- the follow-up fight: stand in his way, fight him, he is gone ----
    r.ev('__game.debug.warp(5,6,"left")')
    check(r.wait("__game.scene === 'battle:followup'", 20), 'studio: the follow-up catches you')
    r.wait('!__game.transitioning', 3); page.wait_for_timeout(250)
    check(r.ev('__game.sceneObj.bubbleWho') == 'gotasec' and r.ev('__game.sceneObj.bubble') == 'Just following up.' and (r.ev('__game.sceneObj.bubbleFace') or {}).get('who') == 'gotasec', 'followup: the open line, with his face')
    r.shot('followup-open')
    check(r.fight(on_choose=lambda: r.shot('followup-fight')), 'followup: fought to the end')
    lg = r.ev('__game.sceneObj.log')
    res = lg[-1]['result']
    want_line = {'win': 'Good catch-up. Same time tomorrow?', 'timeout': "That's time. He's put a hold on your calendar."}[res]
    check(r.ev('__game.dialogue.current.text') == want_line, 'followup: the %s line' % res)
    check(r.ev('__game.sides.followup') == res and r.ev('__game.state.loot') == [], 'followup: recorded as %s, no loot' % res)
    r.clear()
    check(r.wait("__game.scene === 'room' && __game.roomId === 'studio' && !__game.transitioning", 6), 'followup: back in the studio')
    check(r.npc('followup') is None, 'followup: he is gone')
    check('sides' not in r.ev('__game.state') and 'followup' not in r.ev('__game.toLink()'), 'side fights are not in the card state')
    r.ev("__game.debug.goRoom('studio')"); r.wait("__game.scene === 'room' && !__game.transitioning", 6); page.wait_for_timeout(300)
    check(r.npc('followup') is None, 'followup: still gone when the room is built again')
    check(not errs, 'studio: no page or console errors %s' % errs[:3])
    ctx.close()

    # ---- the boardroom: people, the Hold, and its penalty ----
    ctx, page, cdp, errs = rooms_page('?skip=boardroom'); r = R(page, cdp)
    still = True
    while r.ev('__game.transitioning || __game.scene !== "room"'):
        n = r.npc('hold')
        if n and (n['x'], n['y']) != (32, 112): still = False
        time.sleep(0.03)
    check(still, 'boardroom: the Hold waits for the screen to open')
    page.wait_for_timeout(500)
    d = r.info()
    check(d['people'] == [{'id': 'it', 'x': 1, 'y': 2, 'dir': 'right'}, {'id': 'catering', 'x': 9, 'y': 8, 'dir': 'down'}], 'boardroom: IT and Catering stand where the data puts them %s' % d['people'])
    n = r.npc('hold')
    check(n and n['sprite'] == 'hold' and n['after'] == 'leave' and not n['done'], 'boardroom: the Hold is out %s' % n)
    frames = set()
    for _ in range(8):
        frames.add(r.ev("(() => { const n = __game.room.npcs.find(q => q.id === 'hold'); return Math.floor(n.dist / 8) % 2; })()")); page.wait_for_timeout(90)
    check(frames == {0, 1}, 'boardroom: the Hold bobs (alternates frames) while it moves')
    mk = d['markerAt'].get('committee')
    check(mk and mk['icon'] == 'eyes', 'boardroom: the eyes over the Committee table')
    r.shot('boardroom-arrival')
    talk(r, 'it', 1, 2, 'talk-it')
    talk(r, 'catering', 9, 8, 'talk-catering')

    # The Hold: stand in its way. Let it run out the clock.
    r.ev('__game.debug.warp(5,3,"left")')
    check(r.wait("__game.scene === 'battle:hold'", 20), 'the Hold catches you')
    r.wait('!__game.transitioning', 3); page.wait_for_timeout(250)
    check(r.ev('__game.sceneObj.bubble') == 'HOLD: 30 MIN.' and (r.ev('__game.sceneObj.bubbleFace') or {}).get('who') == 'hold', 'hold: the open line, with its face')
    r.shot('hold-open')
    check(r.fight(defend=False, on_choose=lambda: r.shot('hold-fight')), 'hold: fought, undefended')
    res = r.ev('__game.sceneObj.log.at(-1).result')
    check(res in ('win', 'timeout'), 'hold: the fight ends (%s)' % res)
    ctx.close()
    # A sure timeout: play on with the clock nearly gone.
    ctx, page, cdp, errs2 = rooms_page('?skip=boardroom'); r = R(page, cdp); errs += errs2
    r.wait("__game.scene === 'room' && !__game.transitioning", 6)
    r.ev('__game.debug.warp(5,3,"left")')
    check(r.wait("__game.scene === 'battle:hold'", 20), 'the Hold catches you again (new run)')
    r.wait("__game.sceneObj.phase === 'choose'", 8)
    r.ev('__game.sceneObj.b.clock = 5; __game.sceneObj.shownClock = 5')
    r.fight(defend=False)
    check(r.ev('__game.sceneObj.log.at(-1).result') == 'timeout' and r.ev('__game.dialogue.current.text') == 'It ran over. Of course it did.', 'hold: timeout, and its line')
    check(r.ev('__game.sides.hold') == 'timeout', 'hold: recorded as a timeout')
    r.clear()
    check(r.wait("__game.scene === 'room' && __game.roomId === 'boardroom' && !__game.transitioning", 6), 'hold: back in the boardroom')
    check(r.npc('hold') is None, 'hold: gone after its fight')
    r.ev("__game.debug.goRoom('boardroom')"); r.wait("__game.scene === 'room' && !__game.transitioning", 6); page.wait_for_timeout(300)
    check(r.npc('hold') is None, 'hold: still gone when the room is built again')
    r.tap_tile(5, 5)
    check(r.wait('__game.dialogue.active', 10) and r.ev('__game.dialogue.current.text') == 'Everyone is in the room.', 'committee intro from the end of the table')
    r.clear()
    check(r.wait("__game.scene === 'battle:committee' && !__game.transitioning", 6), 'committee starts')
    page.wait_for_timeout(300)
    check(r.ev('__game.sceneObj.penalty') == 15 and r.ev('__game.sceneObj.startClock') == 105 and r.ev('__game.sceneObj.b.maxClock') == 120, 'after a Hold timeout: the Committee starts with 105 of 120 minutes')
    check(r.ev('__game.sceneObj.clockShown') == '3:15', 'after a Hold timeout: the Committee opens at 3:15 (%s)' % r.ev('__game.sceneObj.clockShown'))
    r.wait("__game.sceneObj.phase === 'choose'", 8); page.wait_for_timeout(200)
    r.shot('committee-after-hold-timeout')
    check(not errs, 'boardroom: no page or console errors %s' % errs[:3])
    ctx.close()

    # Hold won, or never met: the Committee opens at 3:00.
    for how in ('win', 'never'):
        ctx, page, cdp, errs = rooms_page('?skip=boardroom'); r = R(page, cdp)
        r.wait("__game.scene === 'room' && !__game.transitioning", 6)
        if how == 'win':
            r.ev('__game.debug.warp(5,3,"left")')
            r.wait("__game.scene === 'battle:hold'", 20); r.wait("__game.sceneObj.phase === 'choose'", 8)
            r.ev('__game.sceneObj.b.hp = 1')
            r.fight(defend=True)
            check(r.ev('__game.sides.hold') == 'win' and r.ev('__game.dialogue.current.text') == 'Declined.', 'hold: won, and its line')
            r.clear(); r.wait("__game.scene === 'room' && !__game.transitioning", 6)
            check(r.npc('hold') is None, 'hold: gone after a win too')
        else:
            check(wait_safe(r.ev, 5, 5), 'a clear moment to slip past the Hold')
        r.tap_tile(5, 5)
        r.wait('__game.dialogue.active', 10); r.clear()
        check(r.wait("__game.scene === 'battle:committee' && !__game.transitioning", 6), 'committee starts (hold %s)' % how)
        page.wait_for_timeout(300)
        check(r.ev('__game.sceneObj.penalty') == 0 and r.ev('__game.sceneObj.startClock') == 120 and r.ev('__game.sceneObj.clockShown') == '3:00', 'hold %s: the Committee opens at 3:00 (%s)' % (how, r.ev('__game.sceneObj.clockShown')))
        check(not errs, 'hold %s: no page or console errors %s' % (how, errs[:3]))
        ctx.close()

    # Talking at 360 wide: the names and lines fit.
    ctx, page, cdp, errs = rooms_page('?skip=boardroom', (360, 640)); r = R(page, cdp)
    r.wait("__game.scene === 'room' && !__game.transitioning", 6)
    for pid in ('it', 'catering', 'producer', 'intern'):
        r.ev("import('/data/copy.js').then(m => __game.room.say(m.COPY.people['%s'].line.map(t => ({ who: '%s', text: t }))))" % (pid, pid))
        r.wait('__game.dialogue.active && __game.dialogue.shown >= __game.dialogue.current.text.length', 4); page.wait_for_timeout(200)
        dl = r.ev('__game.dialogue.drawnLine'); lay = r.ev('__game.layout()')
        check(dl['name'] == COPYP[pid]['name'] and dl['box']['x'] + dl['box']['w'] <= lay['panelX'] + lay['panelW'] and dl['box']['y'] + dl['box']['h'] <= lay['panelY'] + lay['panelH'], '360x640 %s: name and line inside the panel' % pid)
        r.shot('talk-%s-360' % pid)
        r.ev('__game.debug.finishDialogue()')
    r.ev("__game.debug.startFight('hold')"); r.wait("__game.scene === 'battle:hold' && __game.sceneObj.phase === 'intro'", 8); page.wait_for_timeout(500)
    r.shot('hold-open-360')
    check(not errs, '360: no page or console errors %s' % errs[:3])
    ctx.close()

    # Built with Consensus already won: no Hold.
    ctx, page, cdp, errs = rooms_page('?skip=ending'); r = R(page, cdp)
    r.ev("__game.debug.goRoom('boardroom')"); r.wait("__game.scene === 'room' && __game.roomId === 'boardroom' && !__game.transitioning", 8)
    check(r.npc('hold') is None and r.ev('JSON.stringify(__game.sides)') == '{}', 'boardroom built after Consensus: no Hold, nothing recorded')
    check(not errs, 'until: no page or console errors %s' % errs[:3])
    ctx.close()

    # ---- skip everything optional: dodge every wanderer, talk to nobody, open nothing ----
    ctx, page, cdp, errs = rooms_page('?skip=room'); r = R(page, cdp)
    r.wait("__game.scene === 'room' && !__game.transitioning", 6); r.ev('__game.debug.unlockAudio()')
    check(wait_safe(r.ev, 8, 4), 'skip run: a clear moment to reach the brainstorm')
    r.tap_tile(8, 4)
    check(r.wait('__game.dialogue.active', 10) and r.ev('__game.scene') == 'room', 'skip run: the brainstorm, Got-a-sec dodged')
    r.clear()
    check(r.wait("__game.scene === 'battle:concept' && !__game.transitioning", 6), 'skip run: concept starts')
    r.ev('__game.debug.winConcept()')
    r.wait("__game.scene === 'room' && !__game.transitioning", 6); page.wait_for_timeout(1500)
    def ride(to):
        check(wait_safe(r.ev, 10, 1), 'skip run: a clear moment to reach the elevator')
        r.tap_tile(10, 1)
        if to == 'ending': return r.wait("__game.scene === 'ending' && !__game.transitioning", 12)
        if to == 'boardroom':
            # the hallway first: the Intern asks for a race; skipping everything optional, NOT NOW
            check(r.wait("__game.scene === 'derby' && __game.dialogue.choosing && !__game.transitioning", 12), 'skip run: the hallway, the Intern asks')
            page.wait_for_timeout(300)
            no = [q for q in r.ev('__game.buttons()') if q['id'] == 'choice:no'][0]
            r.tap(no['x'] + no['w'] / 2, no['y'] + no['h'] / 2)
            ok_ = r.wait("__game.roomId === 'boardroom' && __game.scene === 'room' && !__game.transitioning", 12)
            check(ok_ and 'cup' not in r.ev('__game.state.loot') and r.ev('__game.derbyDone'), 'skip run: NOT NOW, on to the boardroom, no cup')
            return ok_
        return r.wait("__game.roomId === '%s' && __game.scene === 'room' && !__game.transitioning" % to, 12)
    check(ride('studio'), 'skip run: up to the studio')
    check(wait_safe(r.ev, 5, 7), 'skip run: a clear moment to reach the table')
    r.tap_tile(5, 7)
    check(r.wait('__game.dialogue.active', 10) and r.ev('__game.scene') == 'room', 'skip run: the table, the follow-up dodged')
    r.clear()
    check(r.wait("__game.scene === 'construct' && !__game.transitioning", 6), 'skip run: construction starts from the table')
    for _ in range(14):
        if r.ev('__game.state.cons.construction'): break
        page.keyboard.press('Space'); page.wait_for_timeout(900)
    check(r.wait('__game.state.cons.construction', 15), 'skip run: construction won')
    r.wait('__game.dialogue.active', 6); r.clear()
    check(r.wait("__game.scene === 'room' && __game.roomId === 'studio' && !__game.transitioning", 30), 'skip run: back in the studio')
    page.wait_for_timeout(1500)
    check(ride('boardroom'), 'skip run: up to the boardroom')
    check(wait_safe(r.ev, 5, 5), 'skip run: a clear moment to reach the Committee')
    r.tap_tile(5, 5)
    check(r.wait('__game.dialogue.active', 10) and r.ev('__game.scene') == 'room', 'skip run: the Committee, the Hold dodged')
    r.clear()
    check(r.wait("__game.scene === 'battle:committee' && !__game.transitioning", 6), 'skip run: the Committee starts')
    check(r.ev('__game.sceneObj.clockShown') in ('3:00', None) or r.ev('__game.sceneObj.startClock') == 120, 'skip run: no penalty')
    r.wait("__game.sceneObj.phase === 'choose'", 8)
    r.ev("__game.debug.endBattle('win')"); page.wait_for_timeout(300); r.clear()
    check(r.wait("__game.scene === 'room' && !__game.transitioning", 8) and r.ev('__game.state.cons.consensus'), 'skip run: consensus')
    # The Hold was dodged, and it has `until: 'consensus'`: now Consensus is won it is gone, with nothing recorded.
    check(r.npc('hold') is None and r.ev('JSON.stringify(__game.sides)') == '{}', 'skip run: the dodged Hold is gone once Consensus is won, no result recorded')
    page.wait_for_timeout(1500)
    r.tap_tile(10, 1)
    ok_ = r.wait("__game.scene === 'ending' && !__game.transitioning", 12)
    check(ok_, 'skip run: the elevator to the ending (%s)' % ('' if ok_ else [r.ev('__game.scene'), r.ev('__game.dialogue.active') and r.ev('__game.dialogue.current.text'), r.info()['leader']['tile'], [n['tile'] for n in r.info()['npcs']]]))
    for _ in range(30):
        if r.ev('__game.scene') == 'card': break
        if r.ev('__game.dialogue.active'): r.panel_tap()
        page.wait_for_timeout(250)
    check(r.wait("__game.scene === 'card'", 8), 'skip run: the card arrives')
    check(r.ev('JSON.stringify(__game.sides)') == '{}' and r.ev('__game.state.loot') == [], 'skip run: no side fights, no loot (%s)' % r.ev('JSON.stringify(__game.sides)'))
    check(not errs, 'skip run: no page or console errors %s' % errs[:3])
    ctx.close()
    b.close()
srv.shutdown()
fails = [m for ok_, m in checks if not ok_]
print('\n%d checks, %d failed' % (len(checks), len(fails)))
sys.exit(1 if fails else 0)
