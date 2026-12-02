#!/usr/bin/env python3
"""The title's "Which one's you?" and the team screen's flourishes, on a phone-sized screen.
Needs the game served with /test sent to index.html:  node tools/dev-server.mjs 8765
Run:  python3 tools/e2e-title.py [http://127.0.0.1:8765/test]
"""
import sys, time
from playwright.sync_api import sync_playwright

URL = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8765/test'
JOBS = ['copywriter', 'artdirector', 'suit', 'strategist', 'technologist', 'ceo']
DEFAULT = ['copywriter', 'artdirector', 'strategist', 'technologist']
n = fails = 0
def check(c, m):
    global n, fails
    n += 1
    if not c: fails += 1
    print(('ok   ' if c else 'FAIL ') + m)

with sync_playwright() as p:
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    errs = []
    for (W, H) in [(390, 740), (360, 640)]:
        tag = f'{W}x{H}'
        ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=True, is_mobile=True, device_scale_factor=2)
        def fresh():
            page = ctx.new_page()
            page.on('pageerror', lambda e: errs.append(str(e)))
            page.on('console', lambda m: errs.append(m.text) if m.type == 'error' else None)
            page.goto(URL); page.wait_for_timeout(700)
            cdp = ctx.new_cdp_session(page)
            def tap(x, y):
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y, 'id': 1}]}); time.sleep(0.03)
                cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
            return page, tap
        def wait(page, js, secs=4):
            t0 = time.time()
            while time.time() - t0 < secs:
                if page.evaluate(js): return True
                time.sleep(0.05)
            return False
        def person(page, i, vy=110):
            L = page.evaluate('__game.layout()')
            return L['viewX'] + (18 + i * 28 + 8) * L['S'], L['viewY'] + vy * L['S']

        # the title still leads with the name of the game; the prompt is the small line under the picture
        page, tap = fresh()
        copy = page.evaluate("import('/data/copy.js').then((m) => ({ start: m.COPY.start, jobs: m.COPY.jobs, title: m.COPY.title }))")
        ta = page.evaluate('__game.sceneObj.titleAt'); L = page.evaluate('__game.layout()')
        check(copy['start'] == "Which one's you?" and copy['title'] == 'HAPPY HOLIDAYS FROM', f'{tag}: the words')
        check(ta and len(ta['lines']) == 1 and ta['px'] >= 20 and ta['y'] + ta['height'] < L['viewY'] + 84 * L['S'], f"{tag}: HAPPY HOLIDAYS FROM and its blank are as big as before, clear of the people ({ta['px']}px)")
        page.close()

        # tap each of the six: they step forward, say their line, and lead the team
        for i, job in enumerate(JOBS):
            page, tap = fresh()
            tap(*person(page, i)); page.wait_for_timeout(350)
            pk = page.evaluate('__game.sceneObj.picked'); said = page.evaluate('__game.sceneObj.said')
            check(page.evaluate('__game.scene') == 'title' and pk and pk['job'] == job, f'{tag}: a tap on the {job} picks them')
            check(said and said['name'] == copy['jobs'][job]['name'] and said['line'] == copy['jobs'][job]['line'] and said['px'] >= 14 and said['lines'] <= 2, f"{tag}: they say their line ({said and said['line']})")
            if i == 5: page.screenshot(path=f'shots/t-{tag}-picked.png')
            t0 = time.time()
            check(wait(page, "__game.scene === 'team' && !__game.transitioning", 4), f'{tag}: {job}: on to the team screen by itself ({time.time() - t0 + 0.35:.1f}s after the tap)')
            slots = page.evaluate('__game.team.slots')
            check(slots[0] == job and len(set(slots)) == 4 and all(s in DEFAULT for s in slots[1:]), f'{tag}: {job} is YOU, with three of the usual team ({slots})')
            check(page.evaluate('__game.audio.running'), f'{tag}: {job}: the tap started the song')
            page.close()

        # a tap anywhere else: the default team, straight away, as before
        for what, at in [('the panel', lambda L: (L['panelX'] + L['panelW'] / 2, L['panelY'] + L['panelH'] * 0.6)), ('the title', lambda L: (L['viewX'] + L['viewW'] / 2, L['viewY'] + 60 * L['S'] if L['S'] >= 2 else L['viewY'] + 70))]:
            page, tap = fresh()
            tap(*at(page.evaluate('__game.layout()')))
            check(wait(page, "__game.scene === 'team' && !__game.transitioning", 3) and page.evaluate('__game.team.slots') == DEFAULT, f'{tag}: a tap on {what}: the default team')
            page.close()

        # a second tap skips the line
        page, tap = fresh()
        tap(*person(page, 2)); page.wait_for_timeout(150); t0 = time.time(); tap(*person(page, 0))
        check(wait(page, "__game.scene === 'team'", 1.0) and page.evaluate('__game.team.slots')[0] == 'suit', f'{tag}: a second tap goes straight on, and does not change who you picked ({time.time() - t0:.2f}s)')

        # the team screen: you show your move as it arrives; so does anyone you flip to or select
        seen = set()
        t0 = time.time()
        while time.time() - t0 < 1.8:
            fx = page.evaluate('(__game.team.rects.slots[0] || {}).fx')
            if fx: seen.add(fx)
            time.sleep(0.04)
        check(len(seen) > 0, f'{tag}: slot one shows its flourish as the screen arrives ({seen})')
        R = page.evaluate('__game.team.rects')
        shown = {}
        for k in range(7):
            s = R['slots'][2]; tap(s['x'] + s['w'] / 2, s['down']['y'] + s['down']['h'] / 2)
            t0 = time.time(); got = None
            while time.time() - t0 < 1.3 and not got:
                info = page.evaluate('__game.team'); got = info['rects']['slots'][2].get('fx'); time.sleep(0.04)
            shown[info['slots'][2]] = got
            if k == 1: page.screenshot(path=f'shots/t-{tag}-flourish.png')
        check(len(shown) >= 3 and all(shown.values()), f'{tag}: everyone flipped to shows a flourish ({shown})')
        box0 = page.evaluate('__game.team.rects.detail')
        page.wait_for_timeout(1300)
        check(all(not s.get('fx') for s in page.evaluate('__game.team.rects.slots')), f'{tag}: and then stands easy again')
        check(page.evaluate('__game.team.rects.detail')['y'] == box0['y'], f'{tag}: nothing on the screen moved for it')
        s3 = R['slots'][3]; tap(s3['x'] + s3['w'] / 2, s3['mid']['y'] + s3['mid']['h'] / 2)
        check(wait(page, "!!__game.team.rects.slots[3].fx", 1.0), f'{tag}: selecting someone plays theirs too')
        page.close(); ctx.close()

    # keyboard: arrows mark someone, enter picks them; enter alone takes the default team
    d = b.new_page(viewport={'width': 1100, 'height': 800}); d.goto(URL); d.wait_for_timeout(700)
    d.keyboard.press('ArrowRight'); d.keyboard.press('ArrowRight'); d.keyboard.press('ArrowLeft')
    check(d.evaluate('__game.sceneObj.marked') == 0, 'keyboard: the arrows move a marker along the row')
    d.keyboard.press('ArrowLeft')
    check(d.evaluate('__game.sceneObj.marked') == 5, 'keyboard: it wraps')
    d.keyboard.press('Enter'); d.wait_for_timeout(200)
    check((d.evaluate('__game.sceneObj.picked') or {}).get('job') == 'ceo', 'keyboard: enter picks the marked one')
    d.wait_for_function("__game.scene === 'team'", timeout=4000)
    check(d.evaluate('__game.team.slots')[0] == 'ceo', 'keyboard: they lead the team')
    d.close()
    d = b.new_page(viewport={'width': 1100, 'height': 800}); d.goto(URL); d.wait_for_timeout(700)
    d.keyboard.press('Enter'); d.wait_for_function("__game.scene === 'team'", timeout=3000)
    check(d.evaluate('__game.team.slots') == DEFAULT, 'keyboard: enter alone still starts with the default team')
    d.close()

    # reduced motion: the prompt is steady, picking still works, no flourish plays
    ctx = b.new_context(viewport={'width': 390, 'height': 740}, has_touch=True, is_mobile=True, reduced_motion='reduce')
    page = ctx.new_page(); page.goto(URL); page.wait_for_timeout(700)
    page.evaluate("__game.sceneObj.pick(1)")
    check(page.evaluate("__game.sceneObj.picked.job") == 'artdirector', 'reduced motion: picking works')
    page.wait_for_function("__game.scene === 'team'", timeout=4000); page.wait_for_timeout(700)
    check(not page.evaluate('__game.team.rects.slots[0].fx'), 'reduced motion: no flourish')
    ctx.close()
    b.close()

check(not errs, f'no page or console errors ({errs[:3]})')
print(f'{n} checks, {fails} failed')
sys.exit(1 if fails else 0)
