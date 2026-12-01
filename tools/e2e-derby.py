# The Office Chair Derby at phone size, by touch. Declining goes straight on to the boardroom with
# no cup; racing (real taps and swipes, human timing) finishes; the win and the lose endings each show
# the Intern's face, name and the right line; a win adds the cup, and the finished card shows it as
# a sticker. Screenshots go to $AHC_SHOTS/derby (default /home/claude/shots/derby).
# Run from repo root:  python3 tools/e2e-derby.py      (serves public/ itself on :8769)
import functools, http.server, json, os, sys, threading, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_derby import Player

PORT = 8769
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SHOTS = os.path.join(os.environ.get('AHC_SHOTS', '/home/claude/shots'), 'derby')
os.makedirs(SHOTS, exist_ok=True)

class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(H, directory=os.path.join(ROOT, 'public')))
threading.Thread(target=srv.serve_forever, daemon=True).start()
URL = 'http://127.0.0.1:%d/?skip=derby' % PORT

checks, errors = [], []
def check(cond, msg):
    checks.append((bool(cond), msg))
    print(('ok   ' if cond else 'FAIL ') + msg)
    return cond

COPYJS = "(async () => (await import('/data/copy.js')).COPY)()"

with sync_playwright() as p:
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])

    def phone(W=390, Hh=740):
        ctx = b.new_context(viewport={'width': W, 'height': Hh}, has_touch=True, is_mobile=True, device_scale_factor=2)
        page = ctx.new_page()
        tag = '%dx%d' % (W, Hh)
        page.on('console', lambda m: errors.append(tag + ' console: ' + m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: errors.append(tag + ' pageerror: ' + str(e)))
        cdp = ctx.new_cdp_session(page)
        page.goto(URL)
        return ctx, page, Player(page, cdp)

    def wait(page, js, timeout=10):
        t0 = time.time()
        while time.time() - t0 < timeout:
            if page.evaluate(js): return True
            time.sleep(0.04)
        return False

    def shot(page, name): page.screenshot(path=os.path.join(SHOTS, name))

    def button(page, bid):
        for x in page.evaluate('__game.buttons()'):
            if x['id'] == bid: return x
        return None

    def tap_button(pl, page, bid):
        r = button(page, bid)
        if r: pl.tap(r['x'] + r['w'] / 2, r['y'] + r['h'] / 2)
        return r

    def drawn(page):
        return page.evaluate('__game.dialogue.active ? { text: __game.dialogue.current.text, face: __game.dialogue.drawnLine && __game.dialogue.drawnLine.face, name: __game.dialogue.drawnLine && __game.dialogue.drawnLine.name } : null')

    # ---------------------------------------------------------------- 1. NOT NOW
    ctx, page, pl = phone()
    COPY = page.evaluate(COPYJS)
    D = COPY['derby']
    check(wait(page, "__game.scene === 'derby' && __game.dialogue.choosing", 6), 'arrive in the hallway: the Intern asks, with two choices')
    time.sleep(0.9)
    shot(page, '01-arrival-ask.png')
    # DERBY.skin: every hallway tile is drawn as '<tile>@<skin>' (the wall, floor, top band, plants, elevator, doors, line).
    sk = page.evaluate('''(async () => { const D = (await import('/data/derby.js')).DERBY; const A = await import('/data/art.js');
      const ids = __game.sceneObj.hall.ids;
      const want = [...new Set([...D.wall, ...D.floor, ...D.finishWall, D.finishTile, D.startWall.tile, 'wallTop', 'plant'])];
      return { skin: D.skin, ids, want, missing: want.filter((t) => !ids.includes(t + '@' + D.skin)), plain: ids.filter((t) => !t.includes('@')),
        fallback: (await import('/js/derby.js')).skinned('nosuchtile', D.skin) }; })()''')
    check(sk['skin'] and not sk['missing'] and not sk['plain'] and sk['fallback'] == 'nosuchtile', f"the hallway wears DERBY.skin ({sk['skin']}): every tile skinned, missing {sk['missing']}, plain {sk['plain']}; a missing skinned tile falls back to the plain one")
    d = drawn(page)
    check(d and d['face'] == 'intern' and d['name'] == COPY['people']['intern']['name'] and d['text'] == D['ask'][-1]['text'], f'the ask: his face, his name, his line ({d})')
    no, yes = button(page, 'choice:no'), button(page, 'choice:yes')
    check(no and yes and no['x'] < yes['x'], 'decline on the left, RACE on the right')
    check(page.evaluate('__game.dialogue.focus') == 1, 'keyboard focus starts on the affirmative, as elsewhere')
    info = page.evaluate('__game.derby')
    check(info['phase'] == 'ask' and page.evaluate('__game.state.cons.construction'), 'Construction is done; lights down')
    tap_button(pl, page, 'choice:no')
    check(wait(page, "__game.roomId === 'boardroom' && __game.scene === 'room' && !__game.transitioning", 6), 'NOT NOW: straight on to the boardroom')
    check('cup' not in page.evaluate('__game.state.loot'), 'no cup for declining')
    check(page.evaluate('__game.derbyDone'), 'the derby is done for this run')
    check(page.evaluate('__game.audio.mode') == 'walk', 'the boardroom has the walking tune')
    ctx.close()

    # ---------------------------------------------------------------- 2. races, by touch
    results = {}
    def race(style, seed, miss=(), want=None, force=None, name=''):
        ctx, page, pl = phone()
        wait(page, "__game.scene === 'derby' && __game.dialogue.choosing", 6)
        time.sleep(0.6)
        tap_button(pl, page, 'choice:yes')
        first = not results
        check(wait(page, "__game.derby && __game.derby.phase === 'sit'", 3), f'{name}: RACE: your leader goes to the empty chair')
        if first:
            time.sleep(0.35); shot(page, '02-sit.png')
        check(wait(page, "__game.derby.phase === 'name'", 3), f'{name}: the name comes up')
        if first:
            time.sleep(0.4); shot(page, '03-name-card.png')
        check(wait(page, "__game.derby.phase === 'count'", 6), f'{name}: then the count')
        if first:
            time.sleep(0.05); shot(page, '04-count.png')
        song = page.evaluate("(async () => (await import('/data/derby.js')).DERBY.song)()")
        check(page.evaluate("__game.audio.mode") == song, f'{name}: the race has DERBY.song ({song})')
        shots = {}
        if first:
            S = lambda n: os.path.join(SHOTS, n)
            st = {'t': 0}
            shots = {
                S('05-race-coasting.png'): lambda i: i and i['phase'] == 'race' and i['x'] > 140 and page.evaluate("(() => { const d = __game.derby; return !__game.sceneObj.popups.length && __game.audio.now() - (d.kicks.length ? d.kicks[d.kicks.length - 1].t : 0) > 0.3; })()"),
                S('06-kick-perfect.png'): lambda i: i and page.evaluate("(() => { const d = __game.derby, k = d.kicks[d.kicks.length - 1]; return !!k && k.perfect && __game.audio.now() - k.t < 0.12 && __game.audio.now() - k.t > 0.04; })()"),
                S('07-chevron.png'): lambda i: i and i['chevron'] is not None and i['o'] and i['o']['x'] - i['x'] < 80,
                S('08-crash-spin.png'): lambda i: i and i['spin'] and i['spin'] < 0.42,
            }
        if force:
            page.evaluate("__game.debug.derbyForce('%s')" % force) if wait(page, "__game.derby.phase === 'race'", 5) and (time.sleep(3) or True) else None
        taps = pl.race(style, seed=seed, miss=miss, shots=shots, max_s=60)
        info = page.evaluate('__game.derby')
        if first:
            # a chevron before every thing that came at you in your lane, from about 1.5 s out (recorded by the game)
            ch = info['chevrons']
            check(len(ch) >= 4 and all(0.25 <= c['eta'] <= 1.52 for c in ch.values()), f"{name}: a chevron before every thing in your lane, about 1.5 s out ({ {k: round(c['eta'], 2) for k, c in ch.items()} })")
            check(all(c['up'] == (c['lane'] == 1) for c in ch.values()), f'{name}: each chevron points the way to the free lane')
            pops = page.evaluate("__game.derby.kicks.map((k) => k.perfect)")
            check(len(pops) > 5, f'{name}: kicks landed ({sum(pops)} perfect of {len(pops)})')
        if first:
            seen = page.evaluate("__game.derby.log.filter((l) => l.phase).map((l) => l.phase)")
            check('race' in seen, f'{name}: phases {seen}')
        check(info['winner'] in ('you', 'intern'), f"{name}: the race finishes ({taps} touches, winner {info['winner']}, margin {info['margin'] and round(info['margin'])}px, {len(info['kicks'])} kicks, {sum(1 for k in info['kicks'] if k['perfect'])} perfect, {len(info['crashes'])} crashes, {info['crossed']})")
        if first:
            time.sleep(0.25); shot(page, '09-finish.png')
            for n in shots: print('     (no shot: %s)' % os.path.basename(n))
        win = info['winner'] == 'you'
        check(wait(page, "__game.derby.phase === 'result' && __game.dialogue.active", 6), f'{name}: both chairs roll to a stop, then he speaks')
        # a thumb still kicking at the finish can't skip his line
        for _ in range(6):
            pl.tap(195, 600, hold=0.03); time.sleep(0.08)
        d = drawn(page)
        line = (D['win'] if win else D['lose'])[0]['text']
        check(d and d['text'] == line, f'{name}: fast taps at the finish do not skip the result line')
        time.sleep(0.4)
        d = drawn(page)
        check(d and d['face'] == 'intern' and d['name'] == COPY['people']['intern']['name'] and d['text'] == line, f"{name}: {'win' if win else 'lose'} line with his face and name ({d})")
        shot(page, '10-win-line.png' if win else '11-lose-line.png')
        loot = page.evaluate('__game.state.loot')
        check(('cup' in loot) == win, f'{name}: cup in the loot only for a win ({loot})')
        if win: check(page.evaluate("__game.audio.stats.stingers.some((s) => s.id === 'victory')"), f'{name}: the victory sound')
        # tap through
        lootline = str(COPY['chest']).replace('{loot}', COPY['loot']['cup'])
        saw_loot = False
        for _ in range(12):
            if page.evaluate("__game.scene") != 'derby' or not page.evaluate('__game.dialogue.active'): break
            d = drawn(page)
            if d and d['text'] == lootline and not saw_loot:
                saw_loot = True; time.sleep(0.5); shot(page, '12-loot-line.png')
            pl.tap(195, 400); time.sleep(0.6)
        check(saw_loot == win, f'{name}: the loot line ({lootline}) {"shows" if win else "does not show"}')
        check(wait(page, "__game.roomId === 'boardroom' && __game.scene === 'room' && !__game.transitioning", 6), f'{name}: on to the boardroom')
        check(page.evaluate('__game.audio.mode') == 'walk', f'{name}: back to the walking tune')
        results[name] = info['winner']
        return ctx, page, pl, win

    ctx, page, pl, w1 = race('steady', 3, miss=(2,), name='steady, every other beat, dodging most')
    if w1:
        won = (ctx, page, pl)
    else:
        ctx.close(); won = None
    ctx2, page2, pl2, w2 = race('off', 5, name='off the beat, every beat')
    check(not w2, 'off the beat: the Intern wins')
    if not w2: ctx2.close()
    # whatever real play gave, both endings get seen
    if 'you' not in results.values():
        ctx, page, pl, _ = race('steady', 7, force='win', name='forced win'); won = (ctx, page, pl)
    if 'intern' not in results.values():
        c, _, _, _ = race('steady', 8, force='lose', name='forced lose'); c.close()
    check(w1, 'steady on-beat play with real touches wins')

    # ---------------------------------------------------------------- 3. the card with the cup
    if won:
        ctx, page, pl = won
        page.evaluate("""async () => { const g = __game.sceneObj.game; g.state.cons.consensus = true; g.state.card.tweaks = []; g.startCard(); }""")
        wait(page, "__game.scene === 'card' && __game.sceneObj.phase === 'name'", 6)
        time.sleep(0.8)
        r = page.evaluate('__game.sceneObj.nameRects()')
        pl.tap(r['done']['x'] + r['done']['w'] / 2, r['done']['y'] + r['done']['h'] / 2)
        check(wait(page, "__game.sceneObj.phase === 'shown' && __game.sceneObj.buttonsUp()", 8), 'the finished card lands')
        lay = page.evaluate("""(async () => { const V = await import('/js/cardview.js'); const { r, lay } = V.cardLayout(__game.state);
          return { loot: r.loot, stickers: lay.stuck.stickers.length }; })()""")
        check('cup' in lay['loot'] and lay['stickers'] == len(lay['loot']), f'the card has the cup as a sticker ({lay})')
        time.sleep(0.6); shot(page, '13-card-with-cup.png')
        # five stickers and the dog
        page.evaluate("""async () => { const g = __game.sceneObj.game; g.state.loot = ['snowflake', 'invite', 'ribbon', 'star', 'cup']; g.state.card.tweaks = ['dog'];
          const { CardScene } = await import('/js/cardscene.js'); g.setScene(new CardScene(g, { received: false })); }""")
        time.sleep(0.8)
        r = page.evaluate('__game.sceneObj.nameRects()')
        if r and r.get('done'): pl.tap(r['done']['x'] + r['done']['w'] / 2, r['done']['y'] + r['done']['h'] / 2)
        wait(page, "__game.sceneObj.phase === 'shown' && __game.sceneObj.buttonsUp()", 8)
        lay = page.evaluate("""(async () => { const V = await import('/js/cardview.js'); const LC = await import('/js/logic-card.js'); const { lay } = V.cardLayout(__game.state);
          return { stickers: lay.stuck.stickers.length, dog: !!lay.stuck.dog, problems: LC.layoutProblems(lay) }; })()""")
        check(lay['stickers'] == 5 and lay['dog'] and not lay['problems'], f'five stickers and the dog, nothing overlapping ({lay})')
        time.sleep(0.6); shot(page, '14-card-five-stickers-dog.png')
        ctx.close()

    # ---------------------------------------------------------------- 3b. the beat, frozen around one beat; GOOD and PERFECT
    ctx, page, pl = phone()
    wait(page, "__game.scene === 'derby' && __game.dialogue.choosing", 6); time.sleep(0.6)
    tap_button(pl, page, 'choice:yes')
    check(wait(page, "__game.derby && __game.derby.phase === 'count'", 12), 'beat: the count')
    name = 'beat'
    if True:
        counts = set()
        while page.evaluate("__game.derby.phase") == 'count':
            c = page.evaluate("__game.derby.panel && __game.derby.panel.count && __game.derby.panel.count.text")
            if c: counts.add(c)
            time.sleep(0.03)
        go_t = None
        until = time.time() + 3
        while time.time() < until:
            c = page.evaluate("[__game.derby.phase, __game.derby.panel && __game.derby.panel.count && __game.derby.panel.count.text, __game.audio.now(), __game.derby.goAt]")
            if c[1]: counts.add(c[1])
            if c[1] == D['count'][-1] and go_t is None: go_t = c[2] - c[3]; shot(page, '04b-go.png')
            if c[1] is None and c[0] == 'race': break
            time.sleep(0.02)
        check(counts == set(D['count']), f'{name}: every entry of the count shows ({sorted(counts)})')
        bd = page.evaluate('__game.audio.beatDur()')
        gone = page.evaluate('__game.audio.now() - __game.derby.goAt')
        check(go_t is not None and gone >= bd * 0.9, f'{name}: GO stays up for a full beat ({gone:.2f}s, a beat is {bd:.2f}s)')
    check(wait(page, "__game.derby && __game.derby.phase === 'race'", 12), 'beat: the race is on')
    time.sleep(1.2)
    # Three frames around one beat: the ring closing in, meeting the circle (the hit flash), opening again.
    rings = []
    t_beat = page.evaluate("(() => { const a = __game.audio; a._now = a.now; const n = a.now(); return a.beats(n).prev.t; })()")   # a beat already scheduled
    for k, off in enumerate([-0.09, 0.02, 0.16]):
        page.evaluate("(t) => { __game.audio.now = () => t; }", t_beat + off)
        time.sleep(0.15)
        shot(page, '17-beat-%d.png' % (k + 1))
        rings.append(page.evaluate("__game.derby.panel.ring"))
    page.evaluate("(() => { const a = __game.audio; a.now = a._now; })()")
    check(rings[0]['closing'] > rings[0]['r'] and rings[0]['hit'] == 0 and rings[1]['hit'] > 0.5 and rings[2]['hit'] == 0 and rings[2]['closing'] > rings[0]['closing'],
          'beat: the ring closes onto the circle, the circle flashes on the beat, then the ring opens again %s' % [(round(r['closing']), round(r['hit'], 2)) for r in rings])
    # A kick off the beat: GOOD, small and dim. One on the beat: PERFECT.
    time.sleep(0.6)
    nb = page.evaluate("(() => { const a = __game.audio, n = a.now(), b = a.beats(n); return [b.next.t - n, a.beatDur()]; })()")
    time.sleep(max(0, nb[0] + nb[1] * 0.5))
    page.keyboard.press('Space'); time.sleep(0.05)
    pp = page.evaluate("__game.derby.popups")
    k = page.evaluate("__game.derby.kicks.slice(-1)[0]")
    check(k and not k['perfect'] and pp and pp[0]['dim'] and not pp[0]['big'] and pp[0]['text'] == page.evaluate("(async () => (await import('/data/battles.js')).BATTLE_COPY.good)()"), f'beat: a kick off the beat shows GOOD, small and dim ({pp})')
    shot(page, '18-good.png')
    ctx.close()

    # ---------------------------------------------------------------- 4. 360 wide
    ctx, page, pl = phone(360, 640)
    wait(page, "__game.scene === 'derby' && __game.dialogue.choosing", 6)
    time.sleep(0.9)
    shot(page, '15-360-ask.png')
    bx = page.evaluate('[__game.dialogue.drawnLine.box, __game.buttons().filter((b) => b.id.startsWith("choice:"))]')
    check(all(q['x'] >= 0 and q['x'] + q['w'] <= 360 and q['y'] + q['h'] <= 640 for q in [bx[0]] + bx[1]), '360x640: the ask and its choices fit')
    tap_button(pl, page, 'choice:yes')
    wait(page, "__game.derby.phase === 'race'", 10)
    shots = {os.path.join(SHOTS, '16-360-race.png'): lambda i: i and i['phase'] == 'race' and i['x'] > 300}
    pl.race('every', seed=2, shots=shots, max_s=40)
    info = page.evaluate('__game.derby')
    check(info['winner'] in ('you', 'intern'), f"360x640: the race finishes (winner {info['winner']}, margin {info['margin'] and round(info['margin'])})")
    ctx.close()

    b.close()

srv.shutdown()
bad = [m for ok, m in checks if not ok]
print('\n%d checks, %d failed' % (len(checks), len(bad)))
print('errors:', errors or 'none')
sys.exit(1 if bad or errors else 0)
