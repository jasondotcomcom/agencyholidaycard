# Drives the drag scenes (the Brainstorm and Construction) at phone size, with real touch drags.
#   python3 -m http.server 8766 --directory public     (in another shell)
#   python3 tools/e2e-drag.py
import os, sys, time
from playwright.sync_api import sync_playwright

URL = os.environ.get('AHC_URL', 'http://localhost:8766/')
SHOTS = os.path.join(os.path.dirname(__file__), '..', 'shots')
os.makedirs(SHOTS, exist_ok=True)
errors, checks = [], []

def check(cond, msg):
    checks.append((bool(cond), msg))
    print(('ok   ' if cond else 'FAIL ') + msg)


def run_phone(p, W, H, prefix, reduced=False):
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=True, is_mobile=True, device_scale_factor=2,
                          reduced_motion='reduce' if reduced else 'no-preference')
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'{prefix} console: ' + m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'{prefix} pageerror: ' + str(e)))
    cdp = ctx.new_cdp_session(page)
    ev = page.evaluate

    def touch(kind, x, y):
        pts = [] if kind == 'touchEnd' else [{'x': x, 'y': y, 'id': 1}]
        cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})
    def tap(x, y):
        touch('touchStart', x, y); time.sleep(0.03); touch('touchEnd', x, y)
    def shot(name): page.screenshot(path=os.path.join(SHOTS, f'b-{prefix}{name}.png'))
    def wait(js, timeout=10):
        t0 = time.time()
        while time.time() - t0 < timeout:
            if ev(js): return True
            time.sleep(0.04)
        return False
    def until_beat():
        # seconds until just after the next beat (the game subtracts 30 ms tap latency)
        return ev('(() => { const a = __game.audio; const n = a.now(); return a.beats(n).next.t - n; })()')
    def press_drag(x0, y0, x1, y1, steps=10, dt=0.016, hold=0.0, on_beat=False, mid=None):
        touch('touchStart', x0, y0); time.sleep(0.05)
        for i in range(1, steps + 1):
            touch('touchMove', x0 + (x1 - x0) * i / steps, y0 + (y1 - y0) * i / steps); time.sleep(dt)
        if mid: mid()
        if hold: time.sleep(hold)
        if on_beat:
            w = until_beat()
            if w < 0.12: w += ev('__game.audio.beatDur()')
            time.sleep(max(0, w + 0.02))
        touch('touchEnd', x1, y1)

    page.goto(URL + '?skip=room')
    wait('__game.scene && __game.scene.startsWith("room") && !__game.transitioning')
    L = ev('__game.layout()')
    tap(L['cssW'] / 2, L['panelY'] + 40)  # wakes the audio
    time.sleep(0.2)
    ev('__game.debug.finishDialogue()')

    # ---------------- the Brainstorm ----------------
    ev('__game.debug.startFight("concept")')
    check(wait('__game.scene === "battle:concept" && !__game.transitioning'), f'{prefix}: brainstorm starts')
    check(wait('!!__game.sceneObj.current'), f'{prefix}: an idea arrives')
    taste0 = ev('JSON.stringify(__game.state.taste)')
    lay = ev('__game.sceneObj.lay()')
    rest = lay['rest']
    board = lay['board']; shred = lay['shred']
    bc = (board['x'] + board['w'] / 2, board['y'] + board['h'] / 2)
    sc = (shred['x'] + shred['w'] / 2, shred['y'] + shred['h'] / 2)
    time.sleep(0.25)
    shot('01-note-rest')
    check(ev('__game.sceneObj.current.first'), f'{prefix}: first idea is marked for the hint')
    if reduced:
        time.sleep(2.5)
        check(not ev('__game.sceneObj.current && __game.sceneObj.current.nudged'), f'{prefix}: reduced motion: no hint lean')
    else:
        check(wait('__game.sceneObj.current && __game.sceneObj.current.nudged', 6), f'{prefix}: untouched first idea nudges (hint by motion)')
        time.sleep(0.3); shot('02-nudge')
        wait('__game.sceneObj.current && !__game.sceneObj.current.nudge', 3)

    def answered(): return ev('__game.sceneObj.answers.length')
    def next_idea(): return wait('!!__game.sceneObj.current && !__game.sceneObj.fly && __game.sceneObj.phase === "fight"', 8)

    # 1. drag to the pinboard, holding near it for a screenshot
    n0 = answered()
    press_drag(rest['x'], rest['y'], bc[0], bc[1] - 10, steps=14, mid=lambda: (time.sleep(0.1), shot('03-held-near-board')))
    time.sleep(0.05)
    a = ev('__game.sceneObj.answers')
    check(len(a) == n0 + 1 and a[-1]['love'] is True, f'{prefix}: drop on pinboard = keep')
    time.sleep(0.6)
    check(ev('__game.sceneObj.pinned.length') == 1, f'{prefix}: kept note stays on the board')

    # 2. drag to the shredder
    next_idea(); n0 = answered()
    press_drag(rest['x'], rest['y'], sc[0], sc[1], steps=14, mid=lambda: (time.sleep(0.1), shot('04-held-near-shredder')))
    time.sleep(0.15); shot('05-shredding')
    a = ev('__game.sceneObj.answers')
    check(len(a) == n0 + 1 and a[-1]['love'] is False, f'{prefix}: drop on shredder = kill')

    # 3. let go in the middle: springs back
    next_idea(); n0 = answered()
    press_drag(rest['x'], rest['y'], rest['x'] + 30, rest['y'] + 40, steps=6, hold=0.15)
    time.sleep(0.03)
    check(answered() == n0 and ev('!!__game.sceneObj.spring'), f'{prefix}: release in the middle springs back')
    time.sleep(0.4)
    pos = ev('__game.sceneObj.notePos()')
    check(abs(pos['x'] - rest['x']) < 1 and abs(pos['y'] - rest['y']) < 1, f'{prefix}: note is home again')

    # 4. a fast flick to the left that lifts short of the shredder
    n0 = answered()
    ev('''(() => { const s = __game.sceneObj; if (s.__spy) return; s.__spy = 1; const o = s.onUp.bind(s);
      s.onUp = (p, t) => { const h = s.held; if (h) { const q = h.samples.concat([{ x: p.x, y: p.y, t: performance.now() / 1000 }]);
        const a = q[q.length - 1], z = q[Math.max(0, q.length - 3)]; window.__flickSpeed = Math.round(Math.hypot(a.x - z.x, a.y - z.y) / Math.max(1e-3, a.t - z.t)); } o(p, t); }; })()''')
    touch('touchStart', rest['x'], rest['y']); time.sleep(0.05)
    for i in range(1, 4):
        touch('touchMove', rest['x'] - 50 * i, rest['y'] + 12 * i)
    touch('touchEnd', rest['x'] - 150, rest['y'] + 36)
    time.sleep(0.03)
    a = ev('__game.sceneObj.answers'); ld = ev('__game.sceneObj.lastDrop'); spd = ev('window.__flickSpeed')
    check(rest['y'] + 36 < shred['y'] - 20, f'{prefix}: flick lifts short of the shredder')
    check(len(a) == n0 + 1 and a[-1]['love'] is False and ld and ld['how'] == 'flick', f'{prefix}: short fast flick left = shredder (flick at ~{spd} px/s)')

    # 5. leave one alone: it gets pinned for later, he heals
    next_idea()
    pins0, hp0 = ev('__game.sceneObj.pins'), ev('__game.sceneObj.hp')
    check(wait(f'__game.sceneObj.pins > {pins0}', 10), f'{prefix}: untouched idea times out (pin)')
    check(ev('__game.sceneObj.hp') == min(12, hp0 + 1), f'{prefix}: pin heals the boss by 1')
    shot('06-pin')

    # 6. win it by dragging, trying for the beat
    k = 0
    while ev('__game.sceneObj.phase') == 'fight' and k < 30:
        if not next_idea(): break
        if ev('__game.sceneObj.phase') != 'fight': break
        tgt = bc if k % 3 != 2 else sc
        press_drag(rest['x'], rest['y'], tgt[0], tgt[1], steps=8, on_beat=True)
        k += 1
        if k == 4: time.sleep(0.7); shot('07-board-filling')
    hits = ev('__game.sceneObj.answers')
    perf = sum(1 for h in hits if h['perfect'])
    print('     release deltas (ms):', [round(h['delta'] * 1000) for h in ev('__game.sceneObj.hits')])
    check(ev('__game.sceneObj.phase') != 'fight', f'{prefix}: brainstorm beaten by dragging ({len(hits)} answers, {perf} perfect)')
    check(perf > 0, f'{prefix}: some releases judged PERFECT')
    run = ev('__game.run')
    kept = sum(1 for h in hits if h['love']); killed = len(hits) - kept
    check(run['kept'] == kept and run['killed'] == killed and kept > 0 and killed > 0, f'{prefix}: run counts ideas kept {run["kept"]}/{kept} and killed {run["killed"]}/{killed}')
    check(run['perfects'] == perf, f'{prefix}: run counts PERFECT drops {run["perfects"]}/{perf}')
    time.sleep(0.2); shot('08-break')
    h0 = ev('__game.dialogue.history.length')
    wait('__game.sceneObj.phase === "talk"', 4); time.sleep(0.6); shot('09-win-dialogue')
    n = 0
    while ev('__game.scene') == 'battle:concept' and n < 40:
        tap(L['cssW'] / 2, L['panelY'] + 80); time.sleep(0.15); n += 1
    said = ev(f'__game.dialogue.history.slice({h0})')
    tc = ev('(async () => (await import("/data/copy.js")).COPY.taste)()')
    check(said and said[-1].startswith(tc['lead']) and tc['killedAll'] not in said and tc['keptAll'] not in said,
          f'{prefix}: mixed brainstorm: only the taste line after the win, no sweep line {said[-2:]}')
    check(ev('__game.state.cons.concept'), f'{prefix}: cons.concept set')
    wait('__game.scene && __game.scene.startsWith("room") && !__game.transitioning', 4)
    time.sleep(0.8)
    check(ev('__game.scene').startswith('room') and not ev('__game.transitioning'), f'{prefix}: concept exits once, back in the room')
    check(ev('JSON.stringify(__game.state.taste)') != taste0, f'{prefix}: taste changed')
    check('concept' in ev('[...__game.audio.layers]'), f'{prefix}: concept layer unlocked')
    wait('__game.scene && __game.scene.startsWith("room") && !__game.transitioning')

    # ---------------- Construction ----------------
    ev('window.__afterC = 0; window.__g = __game.sceneObj.game; __g.startConstruct(() => { window.__afterC++; __g.returnToRoom(); })')
    check(wait('__game.scene === "construct" && !__game.transitioning'), f'{prefix}: construction starts')
    time.sleep(0.3)
    card = ev('__game.sceneObj.card()')
    cc = (card['x'] + card['w'] / 2, card['y'] + card['h'] / 2)
    names = ev('(async () => (await import("/data/card.js")).CARD.steps)()')
    check(names[-1] == 'line', f'{prefix}: steps {names}')
    for si, step in enumerate(names):
        wait(f'__game.sceneObj.step === {si} && !__game.sceneObj.fly')
        time.sleep(0.15)
        shot(f'1{si}-step-{step}')
        items = ev('__game.sceneObj.tray().items')
        pick = [1, 0, 2, 1][si]
        it = items[pick]; ic = (it['x'] + it['w'] / 2, it['y'] + it['h'] / 2)
        if si == 0:
            # off the card first: springs back
            press_drag(ic[0], ic[1], ic[0] + 40, L['cssH'] - 20, steps=6)
            time.sleep(0.03)
            check(ev('__game.sceneObj.step') == 0 and ev('!!__game.sceneObj.spring') and ev('__game.state.card.bg') is None, f'{prefix}: piece dropped off the card springs back')
            time.sleep(0.4)
        real = ev('!!__game.sceneObj.realSlot(__game.sceneObj.stepId) && !!__game.sceneObj.realSlot(__game.sceneObj.stepId, 0)')
        if step in ('pic', 'line'): check(real, f'{prefix}: {step} glow comes from cardLayout')
        hp0 = ev('__game.sceneObj.hp')
        press_drag(ic[0], ic[1], cc[0], cc[1], steps=12, on_beat=(si % 2 == 1),
                   mid=(lambda s=step: (time.sleep(0.08), shot(f'1{names.index(s)}b-held-{s}'))))
        time.sleep(0.05)
        check(ev('__game.sceneObj.hp') == hp0 - 1, f'{prefix}: {step} placed, deadline hit')
        val = ev(f'__game.state.card.{step}')
        check(val is not None, f'{prefix}: state.card.{step} = {val!r}')
        time.sleep(0.1); shot(f'1{si}c-placed-{step}')
    pl = ev('__game.sceneObj.placed')
    crooked = ev('__game.state.card.crooked')
    check(sorted(crooked) == sorted([q['step'] for q in pl if not q['perfect']]), f'{prefix}: crooked recorded {crooked} (placed {[(q["step"], q["perfect"]) for q in pl]})')
    check(ev('__game.state.card.line') in (0, 1, 2), f'{prefix}: line is an index')
    pp = sum(1 for q in pl if q['perfect'])
    check(ev('__game.run.perfects') == perf + pp, f'{prefix}: run counts on-the-beat placements ({pp})')
    wait('__game.sceneObj.phase === "talk"', 4); time.sleep(0.6); shot('15-finished-card')
    check(ev('__game.state.cons.construction'), f'{prefix}: cons.construction set')
    check('construction' in ev('[...__game.audio.layers]'), f'{prefix}: construction layer unlocked')
    n = 0
    while ev('__game.scene') == 'construct' and n < 40:
        tap(L['cssW'] / 2, L['panelY'] + 80); time.sleep(0.15); n += 1
    check(ev('window.__afterC') == 1, f'{prefix}: after() called once')
    check(wait('__game.scene && __game.scene.startsWith("room") && !__game.transitioning', 4), f'{prefix}: back in the room')
    time.sleep(0.8)
    check(ev('window.__afterC') == 1 and ev('__game.scene').startswith('room'), f'{prefix}: no second exit')
    check(ev('JSON.stringify(__game.state.card)') is not None, f'{prefix}: card = ' + ev('JSON.stringify(__game.state.card)'))
    b.close()


# Drag every idea one way: the line for that (killedAll / keptAll) comes right before the taste
# line, and fits the box. Two brainstorms in one page (kill all, then keep all): each counts only
# its own ideas, so the second is not mixed by the first.
TASTE_SHOTS = os.environ.get('AHC_TASTE_SHOTS', '/home/claude/shots/taste')

def run_sweep(p, W, H, prefix, shots=False):
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=True, is_mobile=True, device_scale_factor=2)
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'{prefix} console: ' + m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'{prefix} pageerror: ' + str(e)))
    cdp = ctx.new_cdp_session(page)
    ev = page.evaluate
    def touch(kind, x, y):
        pts = [] if kind == 'touchEnd' else [{'x': x, 'y': y, 'id': 1}]
        cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})
    def tap(x, y):
        touch('touchStart', x, y); time.sleep(0.03); touch('touchEnd', x, y)
    def wait(js, timeout=10):
        t0 = time.time()
        while time.time() - t0 < timeout:
            if ev(js): return True
            time.sleep(0.04)
        return False
    page.goto(URL + '?skip=room')
    wait('__game.scene && __game.scene.startsWith("room") && !__game.transitioning')
    L = ev('__game.layout()')
    tap(L['cssW'] / 2, L['panelY'] + 40); time.sleep(0.2)
    ev('__game.debug.finishDialogue()')
    tc = ev('(async () => (await import("/data/copy.js")).COPY.taste)()')
    for love, key in ((False, 'killedAll'), (True, 'keptAll')):
        tag = f'{prefix}{key}'
        wait('__game.scene && __game.scene.startsWith("room") && !__game.transitioning')
        ev('__game.debug.startFight("concept")')
        check(wait('__game.scene === "battle:concept" && !__game.transitioning && !!__game.sceneObj.current'), f'{tag}: brainstorm starts')
        lay = ev('__game.sceneObj.lay()'); rest = lay['rest']; t = lay['board'] if love else lay['shred']
        tx, ty = t['x'] + t['w'] / 2, t['y'] + t['h'] / 2
        k = 0
        while ev('__game.sceneObj.phase') == 'fight' and k < 40:
            if not wait('!!__game.sceneObj.current && !__game.sceneObj.fly && __game.sceneObj.phase === "fight"', 8): break
            touch('touchStart', rest['x'], rest['y']); time.sleep(0.04)
            for i in range(1, 9):
                touch('touchMove', rest['x'] + (tx - rest['x']) * i / 8, rest['y'] + (ty - rest['y']) * i / 8); time.sleep(0.016)
            touch('touchEnd', tx, ty); k += 1
        a = ev('__game.sceneObj.answers')
        check(ev('__game.sceneObj.phase') != 'fight' and a and all(x['love'] is love for x in a), f'{tag}: every idea dragged one way ({len(a)})')
        h0 = ev('__game.dialogue.history.length')
        # Tap through the win line(s) until the sweep line is up, then let it type out.
        n = 0
        while n < 40 and ev('__game.scene') == 'battle:concept' and not ev(f'__game.dialogue.active && __game.dialogue.current.text === {tc[key]!r}'):
            if ev('__game.sceneObj.phase === "talk" && __game.dialogue.active'): tap(L['cssW'] / 2, L['panelY'] + 80)
            time.sleep(0.15); n += 1
        check(ev(f'__game.dialogue.active && __game.dialogue.current.text === {tc[key]!r}'), f'{tag}: the {key} line is said')
        wait('__game.dialogue.shown >= __game.dialogue.current.text.length', 4); time.sleep(0.2)
        dl = ev('__game.dialogue.drawnLine'); f = dl['fit']; bx = dl['box']
        check(f['textBottom'] + 16 <= bx['h'] <= f['maxH'] and bx['x'] + bx['w'] <= W, f'{tag}: fits the box at {W} wide ({f["lines"]} lines at {f["px"]}px, text to {f["textBottom"]} of {bx["h"]})')
        if shots:
            os.makedirs(TASTE_SHOTS, exist_ok=True)
            page.screenshot(path=os.path.join(TASTE_SHOTS, f'{key}-{W}x{H}.png'))
        n = 0
        while ev('__game.scene') == 'battle:concept' and n < 40:
            tap(L['cssW'] / 2, L['panelY'] + 80); time.sleep(0.15); n += 1
        said = ev(f'__game.dialogue.history.slice({h0})')
        check(len(said) >= 2 and said[-2] == tc[key] and said[-1].startswith(tc['lead']), f'{tag}: {key} then the taste line {said[-2:]}')
        other = 'keptAll' if key == 'killedAll' else 'killedAll'
        check(tc[other] not in said, f'{tag}: not the {other} line')
    b.close()


# Tapping the targets (no drag at all). The playtester's way: a tap on the shredder or the
# pinboard sends the note there. Two brainstorms in one page: kill everything by taps only,
# then a mixed run of drags and taps.
TAP_SHOTS = os.environ.get('AHC_TAP_SHOTS', '/home/claude/shots/taptarget')

def run_taps(p, W, H, prefix, shots=False):
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=True, is_mobile=True, device_scale_factor=2)
    page = ctx.new_page()
    page.on('console', lambda m: errors.append(f'{prefix} console: ' + m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(f'{prefix} pageerror: ' + str(e)))
    cdp = ctx.new_cdp_session(page)
    ev = page.evaluate
    def touch(kind, x, y):
        pts = [] if kind == 'touchEnd' else [{'x': x, 'y': y, 'id': 1}]
        cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})
    def tap(x, y, hold=0.03):
        touch('touchStart', x, y); time.sleep(hold); touch('touchEnd', x, y)
    def wait(js, timeout=10):
        t0 = time.time()
        while time.time() - t0 < timeout:
            if ev(js): return True
            time.sleep(0.02)
        return False
    def shot(name):
        if shots:
            os.makedirs(TAP_SHOTS, exist_ok=True)
            page.screenshot(path=os.path.join(TAP_SHOTS, name + '.png'))
    def tap_on_beat(x, y):
        # touch down just after the next beat (the game takes 30 ms off for latency)
        w = ev('(() => { const a = __game.audio; const n = a.now(); return a.beats(n).next.t - n; })()')
        if w < 0.1: w += ev('__game.audio.beatDur()')
        time.sleep(max(0, w + 0.02)); tap(x, y)
    S = '__game.sceneObj'
    def ready(): return wait(f'!!{S}.current && !{S}.fly && !{S}.toss && {S}.phase === "fight" && {S}.t - {S}.current.born > 0.15', 8)
    def gap_left():
        # Seconds until the next note can arrive (0 once one is there). The loops that tap "between notes"
        # used to ask "is there a note?" and then tap: on a busy machine the note arrived in between, the
        # press landed while it was popping in and the lift after it was tappable, so the game (rightly,
        # as it is written) sent it: one LOVE IT among the kills. Tap only while the next note is well off.
        return ev(f"""(() => {{ const s = {S}, a = __game.audio; if (s.phase !== 'fight' || s.current || s.nextIdx == null) return 0;
          const n = a.now(), b = a.beats(n); return b.next.t + (s.nextIdx - b.next.i) * a.beatDur() - n; }})()""")
    SAFE = 0.2
    def spy():
        # every pin records how many beats its note had had (must be >= IDEA_BEATS)
        ev(f"""(() => {{ const s = {S}; window.__pinAt = []; const o = s.pin.bind(s);
          s.pin = (bi, lay) => {{ window.__pinAt.push(bi - s.current.startBeat); o(bi, lay); }}; }})()""")

    page.goto(URL + '?skip=room')
    wait('__game.scene && __game.scene.startsWith("room") && !__game.transitioning')
    L = ev('__game.layout()')
    tap(L['cssW'] / 2, L['panelY'] + 40); time.sleep(0.2)
    ev('__game.debug.finishDialogue()')
    tc = ev('(async () => (await import("/data/copy.js")).COPY.taste)()')

    # ---------- 1. kill everything by tapping the shredder ----------
    tag = f'{prefix}taps-kill'
    ev('__game.debug.startFight("concept")')
    check(wait('__game.scene === "battle:concept" && !__game.transitioning'), f'{tag}: brainstorm starts')
    spy()
    lay = ev(f'{S}.lay()'); rest = lay['rest']; shred = lay['shred']; board = lay['board']
    sc = (shred['x'] + shred['w'] / 2, shred['y'] + shred['h'] / 2)
    bc = (board['x'] + board['w'] / 2, board['y'] + board['h'] / 2)
    slabel = (sc[0], shred['y'] + 10)
    # before the first note: taps on the targets do nothing
    n = 0
    while gap_left() > SAFE and n < 12:
        tap(*(sc if n % 2 else bc)); time.sleep(0.05); n += 1
    check(ev(f'{S}.answers.length') == 0 and ev(f'{S}.hits.length') == 0 and ev(f'{S}.pins') == 0 and not ev(f'!!{S}.toss'),
          f'{tag}: {n} taps on the targets before any note: nothing happens')
    wait(f'!!{S}.current')
    c0 = ev(f'{S}.current.startBeat'); b0 = ev('__game.audio.beatIndex()')
    check(b0 - c0 <= 1, f'{tag}: the first note arrives with all its beats (startBeat {c0}, now {b0})')
    # the hint: taps elsewhere (on the view, away from note and targets) don't cancel it
    for _ in range(3): tap(L['cssW'] / 2, 30); time.sleep(0.12)
    check(wait(f'{S}.current && {S}.current.nudged', 6), f"{tag}: the hint plays for a tapper (taps elsewhere don't cancel it)")
    # furthest lean each way: sample during the hint, shoot at the peaks
    reach = ev(f"""(() => {{ const s = {S}, l = s.lay(), r = l.rest; const d = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
      const c = (q) => ({{ x: q.x + q.w / 2, y: q.y + q.h / 2 }}); return {{ kill: d(r, c(l.shred)), love: d(r, c(l.board)) }}; }})()""")
    wait(f'{S}.current.nudge && {S}.current.nudge.t >= 0.31', 2); shot('01-hint-lean-left')
    pl = ev(f'{S}.notePos()')
    wait(f'{S}.current.nudge && {S}.current.nudge.t >= 0.96', 2); shot('02-hint-lean-right')
    pr = ev(f'{S}.notePos()')
    dl = ((pl['x'] - rest['x']) ** 2 + (pl['y'] - rest['y']) ** 2) ** 0.5
    dr = ((pr['x'] - rest['x']) ** 2 + (pr['y'] - rest['y']) ** 2) ** 0.5
    check(pl['x'] < rest['x'] and pr['x'] > rest['x'] and dl > 0.27 * reach['kill'] and dr > 0.27 * reach['love'],
          f'{tag}: the hint leans clearly each way ({dl:.0f}px left, {dr:.0f}px right; old reach ~{0.16 * reach["kill"]:.0f}px)')
    wait(f'{S}.current && !{S}.current.nudge', 3)
    # taps on the shredder, trying for the beat: the first flies there; some are PERFECT
    perfect_shot = False
    k = 0; deltas = []
    while ev(f'{S}.phase') == 'fight' and k < 50:
        if not ready(): break
        if ev(f'{S}.phase') != 'fight': break
        h0 = ev(f'{S}.answers.length')
        tap_on_beat(*(slabel if k % 3 == 1 else sc))
        if k == 0:
            check(wait(f'!!{S}.toss', 0.15), f'{tag}: a tap on the shredder sends the note flying')
            time.sleep(0.07); shot('03-tap-mid-flight')
            fp = ev(f'{S}.notePos()')
            check(fp['y'] > rest['y'] + 10 and fp['x'] < rest['x'], f'{tag}: mid-flight, on its way to the shredder ({fp["x"]:.0f},{fp["y"]:.0f})')
        if not wait(f'{S}.answers.length === {h0 + 1}', 1.5):
            check(False, f'{tag}: tap {k} answered'); break
        last = ev(f'{S}.answers[{h0}]'); deltas.append(round(last['delta'] * 1000))
        if last['perfect'] and not perfect_shot:
            time.sleep(0.12); shot('04-tapped-perfect'); perfect_shot = True
        if k == 1:
            # between notes: taps on both targets do nothing
            a0, h0b = ev(f'{S}.answers.length'), ev(f'{S}.hits.length')
            m = 0
            while gap_left() > SAFE and m < 10:
                tap(*(bc if m % 2 else sc)); time.sleep(0.04); m += 1
            check(m > 0 and ev(f'{S}.answers.length') == a0 and ev(f'{S}.hits.length') == h0b, f'{tag}: {m} taps between notes do nothing')
        if k == 2:
            # leave one alone: it gets pinned; during the pin line, taps on the targets do nothing
            ready(); p0 = ev(f'{S}.pins')
            check(wait(f'{S}.pins > {p0}', 10), f'{tag}: an untouched note is pinned')
            a0, h0b = ev(f'{S}.answers.length'), ev(f'{S}.hits.length')
            m = 0
            while gap_left() > SAFE and m < 10:
                tap(*(bc if m % 2 else sc)); time.sleep(0.03); m += 1
            check(m > 0 and ev(f'{S}.answers.length') == a0 and ev(f'{S}.hits.length') == h0b and ev(f'{S}.pinToast') > 0,
                  f'{tag}: {m} taps during the pin line do nothing')
        k += 1
    a = ev(f'{S}.answers')
    perf = sum(1 for x in a if x['perfect'])
    print('     tap deltas (ms):', deltas)
    check(ev(f'{S}.phase') != 'fight' and a and all(x['love'] is False for x in a), f'{tag}: brainstorm beaten by taps only ({len(a)} kills, {perf} perfect)')
    check(perf > 0, f'{tag}: a tap on the beat scores PERFECT')
    check(ev(f'{S}.lastTap && {S}.lastTap.how') == 'tap', f'{tag}: answered by tap')
    pa = ev('window.__pinAt')
    check(pa and all(x >= 8 for x in pa), f'{tag}: the pin line only ever after the full beats {pa}')
    run = ev('__game.run')
    check(run['killed'] == len(a) and run['perfects'] == perf and run['kept'] == 0, f'{tag}: run strip counts taps {run}')
    # a tap on a target after the win (break / talk) does nothing to the fight
    tap(*sc); time.sleep(0.1)
    check(ev(f'{S}.answers.length') == len(a), f'{tag}: a tap on a target after the win does nothing')
    h0 = ev('__game.dialogue.history.length')
    n = 0
    while ev('__game.scene') == 'battle:concept' and n < 40:
        tap(L['cssW'] / 2, L['panelY'] + 80); time.sleep(0.15); n += 1
    said = ev(f'__game.dialogue.history.slice({h0})')
    check(len(said) >= 2 and said[-2] == tc['killedAll'] and said[-1].startswith(tc['lead']), f'{tag}: killed all by taps: the killedAll line, then taste {said[-2:]}')

    # ---------- 2. a mixed run: drags and taps ----------
    tag = f'{prefix}taps-mixed'
    wait('__game.scene && __game.scene.startsWith("room") && !__game.transitioning')
    ev('__game.debug.startFight("concept")')
    check(wait(f'__game.scene === "battle:concept" && !__game.transitioning && !!{S}.current'), f'{tag}: brainstorm starts')
    hows = []
    k = 0
    while ev(f'{S}.phase') == 'fight' and k < 50:
        if not ready(): break
        if ev(f'{S}.phase') != 'fight': break
        h0 = ev(f'{S}.answers.length')
        mode = k % 4  # 0 drag to board, 1 tap shredder, 2 tap board, 3 drag to shredder
        if mode in (0, 3):
            tx, ty = bc if mode == 0 else sc
            touch('touchStart', rest['x'], rest['y']); time.sleep(0.04)
            for i in range(1, 9):
                touch('touchMove', rest['x'] + (tx - rest['x']) * i / 8, rest['y'] + (ty - rest['y']) * i / 8); time.sleep(0.016)
            touch('touchEnd', tx, ty)
        else:
            tap(*(sc if mode == 1 else bc))
        if not wait(f'{S}.answers.length === {h0 + 1}', 1.5):
            check(False, f'{tag}: answer {k} (mode {mode})'); break
        hows.append((ev(f'{S}.lastDrop.how'), ev(f'{S}.answers[{h0}].love')))
        k += 1
    want = [('drop', True), ('tap', False), ('tap', True), ('drop', False)]
    check(ev(f'{S}.phase') != 'fight' and all(h == want[i % 4] for i, h in enumerate(hows)), f'{tag}: drags and taps both land where aimed ({len(hows)}: {hows[:4]})')
    run = ev('__game.run')
    check(run['kept'] >= sum(1 for h in hows if h[1]), f'{tag}: run strip counts kept ideas {run}')
    h0 = ev('__game.dialogue.history.length')
    n = 0
    while ev('__game.scene') == 'battle:concept' and n < 40:
        tap(L['cssW'] / 2, L['panelY'] + 80); time.sleep(0.15); n += 1
    said = ev(f'__game.dialogue.history.slice({h0})')
    check(said and said[-1].startswith(tc['lead']) and tc['killedAll'] not in said and tc['keptAll'] not in said, f'{tag}: mixed: just the taste line')
    b.close()


def run_desktop(p):
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 1280, 'height': 800})
    page = ctx.new_page()
    page.on('console', lambda m: errors.append('desk console: ' + m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append('desk pageerror: ' + str(e)))
    ev = page.evaluate
    def wait(js, timeout=10):
        t0 = time.time()
        while time.time() - t0 < timeout:
            if ev(js): return True
            time.sleep(0.04)
        return False
    page.goto(URL + '?skip=room')
    wait('__game.scene && __game.scene.startsWith("room") && !__game.transitioning')
    ev('__game.debug.startFight("concept")')
    wait('__game.scene === "battle:concept" && !__game.transitioning && !!__game.sceneObj.current')
    lay = ev('__game.sceneObj.lay()'); r = lay['rest']; bd = lay['board']
    page.mouse.move(r['x'], r['y']); page.mouse.down()
    page.mouse.move(bd['x'] + bd['w'] / 2, bd['y'] + bd['h'] / 2, steps=12)
    page.mouse.up(); time.sleep(0.05)
    a = ev('__game.sceneObj.answers')
    check(len(a) == 1 and a[0]['love'], 'desktop: mouse drag to pinboard')
    wait('!!__game.sceneObj.current && !__game.sceneObj.fly')
    page.keyboard.press('ArrowLeft'); time.sleep(0.05)
    a = ev('__game.sceneObj.answers')
    check(len(a) == 2 and a[1]['love'] is False, 'desktop: left arrow = shredder')
    wait('!!__game.sceneObj.current && !__game.sceneObj.fly')
    page.keyboard.press('ArrowRight'); time.sleep(0.05)
    a = ev('__game.sceneObj.answers')
    check(len(a) == 3 and a[2]['love'] is True, 'desktop: right arrow = pinboard')
    wait('!!__game.sceneObj.current && !__game.sceneObj.fly'); time.sleep(0.15)
    sh = lay['shred']
    page.mouse.click(sh['x'] + sh['w'] / 2, sh['y'] + 10)  # a click on its label
    check(wait('__game.sceneObj.answers.length === 4', 2) and ev('__game.sceneObj.answers[3].love') is False
          and ev('__game.sceneObj.lastTap && __game.sceneObj.lastTap.how') == 'tap', 'desktop: a mouse click on the shredder kills it')
    time.sleep(0.5)
    page.screenshot(path=os.path.join(SHOTS, 'b-desk-01-brainstorm.png'))
    # Construction by keys
    ev('window.__g = __game.sceneObj.game; __g.startConstruct(() => { window.__afterC = 1; __g.returnToRoom(); })')
    wait('__game.scene === "construct" && !__game.transitioning')
    for si in range(4):
        wait(f'__game.sceneObj.step === {si} && !__game.sceneObj.fly')
        if si == 0: check(not ev('!!__game.sceneObj.keyed'), 'desktop: prompt showing before any key')
        page.keyboard.press('ArrowRight'); page.keyboard.press('ArrowRight'); page.keyboard.press('ArrowRight')
        if si == 0: check(ev('!!__game.sceneObj.keyed'), 'desktop: a key hides the prompt')
        check(ev('__game.sceneObj.focus') == 2, f'desktop: focus moves and clamps (step {si})')
        page.keyboard.press('ArrowLeft')
        if si == 0: time.sleep(0.2); page.screenshot(path=os.path.join(SHOTS, 'b-desk-02-construct.png'))
        page.keyboard.press('Enter'); time.sleep(0.05)
    # Backgrounds, pictures and finishes are three of nine, picked per game: the middle one offered is the one placed.
    mid = ev('({ bg: __game.sceneObj.options("bg")[1].id, pic: __game.sceneObj.options("pic")[1].id, finish: __game.sceneObj.options("finish")[1].id, n: [__game.sceneObj.options("bg").length, __game.sceneObj.options("pic").length, __game.sceneObj.options("finish").length] })')
    wait('__game.sceneObj.phase === "talk"', 5)
    c = ev('__game.state.card')
    check(mid['n'] == [3, 3, 3], f'desktop: three backgrounds, three pictures and three finishes offered {mid}')
    check(c['bg'] == mid['bg'] and c['pic'] == mid['pic'] and c['line'] == 1 and c['finish'] == mid['finish'], f'desktop: keys place the highlighted piece {c}')
    b.close()


with sync_playwright() as p:
    run_phone(p, 390, 740, 'p-')
    run_taps(p, 390, 740, 'p-', shots=True)
    run_sweep(p, 390, 740, 'p-', shots=True)
    run_sweep(p, 360, 640, 's-')
    if '--quick' not in sys.argv:
        run_phone(p, 375, 667, 'm-')
        run_phone(p, 360, 640, 's-', reduced=True)  # small phone, reduced motion
        run_desktop(p)

for e in errors: print('ERR ', e)
bad = [m for c, m in checks if not c]
print(f'{len(checks) - len(bad)} ok, {len(bad)} failed, {len(errors)} errors')
sys.exit(1 if bad or errors else 0)
