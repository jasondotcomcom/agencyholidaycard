#!/usr/bin/env python3
"""The title's "Which one's you?" (tap to look, THAT'S ME to choose, then locked in) and the team screen's flourishes, on a phone-sized screen.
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
        pa = page.evaluate('__game.sceneObj.promptAt'); sa = page.evaluate('__game.sceneObj.soundAt')
        feet = L['viewY'] + 122 * L['S']; tap_bottom = L['viewY'] + 142 * L['S']; view_bottom = L['viewY'] + 160 * L['S']
        check(pa and pa['text'] == copy['start'] and pa['y'] > tap_bottom and pa['y'] + pa['px'] <= view_bottom and pa['px'] >= 15, f"{tag}: 'Which one\'s you?' sits on the floor right under the six, below where a tap picks anyone ({pa})")
        check(sa and sa['y'] > view_bottom + 40, f'{tag}: the sound line sits lower, in the panel ({sa})')
        page.screenshot(path=f'shots/t-{tag}-title.png')
        page.close()

        def me_btn(page):
            r = page.evaluate("(__game.buttons() || []).find((b) => b.id === 'me')")
            return (r['x'] + r['w'] / 2, r['y'] + r['h'] / 2) if r else None
        # tap each of the six: they step forward and say their line. That only LOOKS. THAT'S ME chooses.
        for i, job in enumerate(JOBS):
            page, tap = fresh()
            tap(*person(page, i)); page.wait_for_timeout(350)
            pk = page.evaluate('__game.sceneObj.picked'); said = page.evaluate('__game.sceneObj.said')
            check(page.evaluate('__game.scene') == 'title' and pk and pk['job'] == job, f'{tag}: a tap on the {job} brings them forward')
            check(said and said['name'] == copy['jobs'][job]['name'] and said['line'] == copy['jobs'][job]['line'] and said['px'] >= 14 and said['lines'] <= 2, f"{tag}: they say their line ({said and said['line']})")
            btn = page.evaluate("(__game.buttons() || []).find((b) => b.id === 'me')"); L = page.evaluate('__game.layout()')
            check(page.evaluate('__game.sceneObj.promptAt') is None and page.evaluate('__game.sceneObj.soundAt') is None, f'{tag}: with someone forward the prompt and the sound line step aside for their line')
            check(btn and btn['h'] >= 56 and btn['w'] >= 200 and btn['y'] + btn['h'] <= L['cssH'] - 8 and btn['x'] >= 8 and btn['x'] + btn['w'] <= L['cssW'] - 8, f"{tag}: THAT'S ME is under the line, big and on screen ({btn})")
            if i == 5: page.screenshot(path=f'shots/t-{tag}-picked.png')
            if i == 0:
                page.wait_for_timeout(1600)
                check(page.evaluate('__game.scene') == 'title' and not page.evaluate('__game.transitioning'), f'{tag}: looking chooses nothing: still on the title two seconds later')
                tap(*person(page, 3)); page.wait_for_timeout(250)
                check(page.evaluate('__game.sceneObj.picked.job') == 'strategist' and page.evaluate('__game.sceneObj.said.name') == copy['jobs']['strategist']['name'], f'{tag}: a tap on someone else looks at them instead')
                L = page.evaluate('__game.layout()'); tap(L['panelX'] + 12, L['panelY'] + L['panelH'] - 10); page.wait_for_timeout(250)
                check(page.evaluate('__game.scene') == 'title' and page.evaluate('__game.sceneObj.picked.job') == 'strategist', f'{tag}: with someone forward, a stray tap does nothing')
                tap(*person(page, 0)); page.wait_for_timeout(250)
            tap(*me_btn(page))
            check(wait(page, "__game.scene === 'team' && !__game.transitioning", 4), f"{tag}: {job}: THAT'S ME goes on to the team screen")
            T = page.evaluate('__game.team'); slots = T['slots']
            check(slots[0] == job and len(set(slots)) == 4 and all(s in DEFAULT for s in slots[1:]), f'{tag}: {job} is YOU, with three of the usual team ({slots})')
            check(T['locked'] and T['selected'] == 1, f'{tag}: {job}: YOU is locked in; the screen opens on the first teammate')
            s0 = T['rects']['slots'][0]
            tap(s0['x'] + s0['w'] / 2, s0['down']['y'] + s0['down']['h'] / 2); page.wait_for_timeout(150)
            tap(s0['x'] + s0['w'] / 2, s0['up']['y'] + s0['up']['h'] / 2); page.wait_for_timeout(150)
            check(page.evaluate('__game.team.slots') == slots and page.evaluate('__game.team.selected') == 0, f'{tag}: {job}: tapping YOU shows them but cannot change them')
            if i == 5: page.screenshot(path=f'shots/t-{tag}-locked.png')
            s1 = T['rects']['slots'][1]
            tap(s1['x'] + s1['w'] / 2, s1['down']['y'] + s1['down']['h'] / 2); page.wait_for_timeout(200)
            after = page.evaluate('__game.team.slots')
            check(after[0] == job and after[1] != slots[1] and len(set(after)) == 4, f'{tag}: {job}: the other three still flip, never onto you ({after})')
            check(page.evaluate('__game.audio.running'), f'{tag}: {job}: the taps started the song')
            page.close()

        # a tap anywhere else, with nobody forward: the default team straight away, and slot one can still be changed
        for what, at in [('the panel', lambda L: (L['panelX'] + L['panelW'] / 2, L['panelY'] + L['panelH'] * 0.6)), ('the title', lambda L: (L['viewX'] + L['viewW'] / 2, L['viewY'] + 60 * L['S'] if L['S'] >= 2 else L['viewY'] + 70))]:
            page, tap = fresh()
            tap(*at(page.evaluate('__game.layout()')))
            check(wait(page, "__game.scene === 'team' && !__game.transitioning", 3) and page.evaluate('__game.team.slots') == DEFAULT, f'{tag}: a tap on {what}: the default team')
            T = page.evaluate('__game.team'); s0 = T['rects']['slots'][0]
            tap(s0['x'] + s0['w'] / 2, s0['down']['y'] + s0['down']['h'] / 2); page.wait_for_timeout(200)
            check(not T['locked'] and T['selected'] == 0 and page.evaluate('__game.team.slots[0]') != 'copywriter', f'{tag}: nobody was chosen, so YOU can still be flipped')
            page.close()

        page, tap = fresh()
        tap(*person(page, 2)); page.wait_for_timeout(250); tap(*me_btn(page))
        wait(page, "__game.scene === 'team' && !__game.transitioning", 4)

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

    # keyboard: arrows look along the row, enter says THAT'S ME; enter alone takes the default team
    d = b.new_page(viewport={'width': 1100, 'height': 800}); d.goto(URL); d.wait_for_timeout(700)
    d.keyboard.press('ArrowRight'); d.keyboard.press('ArrowRight'); d.keyboard.press('ArrowLeft')
    check(d.evaluate('__game.sceneObj.picked.job') == 'copywriter', 'keyboard: the arrows look along the row')
    d.keyboard.press('ArrowLeft')
    check(d.evaluate('__game.sceneObj.picked.job') == 'ceo' and d.evaluate('__game.scene') == 'title', 'keyboard: it wraps, and looking chooses nothing')
    d.keyboard.press('Enter')
    d.wait_for_function("__game.scene === 'team'", timeout=4000)
    check(d.evaluate('__game.team.slots')[0] == 'ceo' and d.evaluate('__game.team.locked'), "keyboard: enter is THAT'S ME")
    d.keyboard.press('ArrowLeft'); d.keyboard.press('ArrowDown'); d.keyboard.press('ArrowUp')
    check(d.evaluate('__game.team.slots')[0] == 'ceo', 'keyboard: YOU cannot be flipped')
    d.close()
    d = b.new_page(viewport={'width': 1100, 'height': 800}); d.goto(URL); d.wait_for_timeout(700)
    d.keyboard.press('Enter'); d.wait_for_function("__game.scene === 'team'", timeout=3000)
    check(d.evaluate('__game.team.slots') == DEFAULT and not d.evaluate('__game.team.locked'), 'keyboard: enter alone still starts with the default team')
    d.close()

    # reduced motion: the prompt is steady, picking still works, no flourish plays
    ctx = b.new_context(viewport={'width': 390, 'height': 740}, has_touch=True, is_mobile=True, reduced_motion='reduce')
    page = ctx.new_page(); page.goto(URL); page.wait_for_timeout(700)
    page.evaluate("__game.sceneObj.look(1)")
    check(page.evaluate("__game.sceneObj.picked.job") == 'artdirector', 'reduced motion: looking works')
    page.evaluate("__game.sceneObj.choose()")
    page.wait_for_function("__game.scene === 'team'", timeout=4000); page.wait_for_timeout(700)
    check(not page.evaluate('__game.team.rects.slots[0].fx'), 'reduced motion: no flourish')
    ctx.close()
    b.close()

check(not errs, f'no page or console errors ({errs[:3]})')
print(f'{n} checks, {fails} failed')
sys.exit(1 if fails else 0)
