# Drives the whole core path at phone size. Run from repo root:
#   python3 tools/e2e.py            (expects public/ served on :8765)
import json, os, sys, time
from playwright.sync_api import sync_playwright
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from e2e_dodge import wait_safe
from e2e_derby import Player

URL = os.environ.get('AHC_URL', 'http://localhost:8765/')
SHOTS = os.path.join(os.path.dirname(__file__), '..', 'shots')
os.makedirs(SHOTS, exist_ok=True)
errors, checks = [], []

def check(cond, msg):
    checks.append((bool(cond), msg))
    print(('ok   ' if cond else 'FAIL ') + msg)

with sync_playwright() as p:
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 390, 'height': 740}, has_touch=True, is_mobile=True, device_scale_factor=2)
    page = ctx.new_page()
    page.on('console', lambda m: errors.append('console: ' + m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    cdp = ctx.new_cdp_session(page)

    def touch(kind, x, y):
        pts = [] if kind == 'touchEnd' else [{'x': x, 'y': y, 'id': 1}]
        cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})
    def tap(x, y):
        touch('touchStart', x, y); time.sleep(0.03); touch('touchEnd', x, y)
    def drag(x, y, dx, dy, hold):
        touch('touchStart', x, y)
        for i in range(1, 6):
            touch('touchMove', x + dx * i / 5, y + dy * i / 5); time.sleep(0.02)
        time.sleep(hold); touch('touchEnd', x + dx, y + dy)
    ev = page.evaluate
    def L(): return ev('__game.layout()')
    def tile_css(tx, ty):
        l = L(); return l['viewX'] + (tx * 16 + 8) * l['S'], l['viewY'] + (ty * 16 + 8) * l['S']
    def scene(): return ev('__game.scene')
    def wait(cond_js, timeout=8):
        t0 = time.time()
        while time.time() - t0 < timeout:
            if ev(cond_js): return True
            time.sleep(0.05)
        return False
    def shot(name): page.screenshot(path=os.path.join(SHOTS, name + '.png'))
    def panel_tap():
        l = L(); tap(l['panelX'] + l['panelW'] / 2, l['panelY'] + l['panelH'] * 0.6)
    def clear_dialogue(limit=40):
        n = 0
        while ev('__game.dialogue.active') and n < limit:
            panel_tap(); time.sleep(0.12); n += 1
    def leader(): return ev('__game.room.debugInfo().leader')
    def choice_xy(side):
        l = L(); pad = 8; dlg = min(176, l['panelH'] * 45 // 100)
        bw = (l['panelW'] - pad * 2 - 8) / 2
        x = l['panelX'] + pad + (0 if side == 'left' else bw + 8) + bw / 2
        return x, l['panelY'] + pad + dlg + 12 + 38
    def choose(side):
        page.wait_for_timeout(50)
        cs = sorted([b_ for b_ in ev('__game.buttons()') if b_['id'].startswith('choice:')], key=lambda b_: b_['x'])
        b_ = cs[0] if side == 'left' else cs[-1]
        tap(b_['x'] + b_['w'] / 2, b_['y'] + b_['h'] / 2); page.wait_for_timeout(150)
    def btn(id_):
        for bb in ev('__game.buttons()'):
            if bb['id'] == id_: return bb['x'] + bb['w'] / 2, bb['y'] + bb['h'] / 2
        return None
    def to_next_beat():
        return ev('(() => { const a = __game.audio; const n = a.now(); return a.beats(n).next.t - n; })()')
    def on_beat_tap(x, y):
        time.sleep(max(0, to_next_beat() - 0.005)); tap(x, y)
    BEST = {'copywriter': 1, 'artdirector': 1, 'suit': 0, 'strategist': 1, 'technologist': 0, 'ceo': 0}
    def fight(defend_turn, limit=150, shots_at=None, aim_perfect=lambda: True):
        # Plays a turn battle by touch until it ends. defend_turn(k) says whether to DEFEND the k-th enemy move.
        t0 = time.time(); first = True; forms_shot = set()
        while time.time() - t0 < limit:
            ph = ev('__game.sceneObj && __game.sceneObj.phase')
            if ph in ('end', 'done', None): return True
            if shots_at:
                f = ev('__game.sceneObj.b.forms[__game.sceneObj.b.form].id')
                if f not in forms_shot and ph == 'choose': forms_shot.add(f); shot(shots_at + '-' + f)
            if ph == 'choose':
                actor = ev('__game.sceneObj.actor.id')
                i = 0 if first else BEST.get(actor, 0); first = False
                xy = btn('move%d' % i)
                if xy: tap(*xy)
                wait("__game.sceneObj.phase !== 'choose'", 3)
            elif ph == 'aim':
                l = L(); x_, y_ = l['panelX'] + l['panelW'] / 2, l['panelY'] + l['panelH'] * 0.45
                if aim_perfect(): on_beat_tap(x_, y_)
                else:  # off the beat on purpose: half a beat after the next one
                    time.sleep(to_next_beat() + ev('__game.audio.beatDur()') / 2); tap(x_, y_)
                wait("__game.sceneObj.phase !== 'aim'", 3)
            elif ph == 'defend':
                k = ev("__game.sceneObj.log.filter(e => e.kind === 'enemy').length")
                if defend_turn(k):
                    xy = btn('defend'); on_beat_tap(*xy)
                wait("__game.sceneObj.phase !== 'defend'", 4)
            else:
                time.sleep(0.04)
        return False
    def log(): return ev('__game.sceneObj.log')
    def ask(tx, ty, timeout=8):
        x, y = tile_css(tx, ty); tap(x, y)
        ok_ = wait('__game.dialogue.choosing', timeout)
        page.wait_for_timeout(450)
        return ok_

    page.goto(URL)
    page.wait_for_timeout(600)
    shot('1-title')
    check(scene() == 'title', 'title scene')
    check(ev('document.title') == 'Happy Holidays From', 'page title')
    ta = ev('__game.sceneObj.titleAt'); l0 = L()
    check(ta and len(ta['lines']) == 1 and ta['y'] >= l0['viewY'] + 44, 'title on one line, under the speaker button: %s' % ta)
    check(ta and ta['y'] + ta['height'] < l0['viewY'] + 94 * l0['S'] and ta['barW'] < l0['viewW'] - 32, 'the blank sits under the title, above the people')
    check(ev('__game.basePath') == '/', 'base path at the root is /')
    check(ev('JSON.stringify(__game.run)') == '{"perfects":0,"kept":0,"killed":0,"blocked":[]}', 'a new game starts a fresh run')
    panel_tap()
    check(wait("__game.scene === 'room' && !__game.transitioning", 4), 'one tap: title -> room')
    check(ev('__game.audio.running && __game.audio.ctx && __game.audio.ctx.state') == 'running', 'audio unlocked and running after first tap')
    check(ev('__game.state.agency') is None, 'agency stays null')
    check(ev('__game.room.debugInfo().picking') and ev('__game.room.debugInfo().leader') is None, 'no player yet: picking')
    g0 = [n for n in ev('__game.room.debugInfo().npcs') if n['id'] == 'gotasec'][0]
    page.wait_for_timeout(900)
    g1 = [n for n in ev('__game.room.debugInfo().npcs') if n['id'] == 'gotasec'][0]
    check((g0['x'], g0['y']) == (g1['x'], g1['y']) == (16, 80), 'wanderer stands still at his first corner before there is a player')
    shot('2-pick')
    # Tap empty floor while picking: nothing happens.
    x, y = tile_css(6, 6); tap(x, y); page.wait_for_timeout(200)
    check(ev('__game.room.debugInfo().picking'), 'tapping floor does not pick')
    check(ask(3, 2), 'tap a recruit: a choice opens')
    cur = ev('__game.dialogue.current')
    check(cur['who'] == 'strategist' and cur['text'] == 'Has a framework for this.', 'pick dialogue: their face, name and line')
    check([c['text'] for c in cur['choices']] == ["NOT ME", "THAT'S ME"], 'pick choices: NOT ME left, THAT\'S ME right')
    shot('2b-pick-choice')
    x, y = tile_css(6, 6); tap(x, y); page.wait_for_timeout(200)
    panel_tap(); page.wait_for_timeout(200)
    check(ev('__game.dialogue.choosing'), 'tapping elsewhere does nothing while a choice is up')
    choose('left')
    check(not ev('__game.dialogue.active') and ev('__game.room.debugInfo().leader') is None, 'NOT ME leaves no leader')
    check(ev('__game.room.debugInfo().picking'), 'still picking after NOT ME')
    check(ask(3, 2), 'ask again')
    choose('right')
    check(ev('__game.state.party') == ['strategist'], 'THAT\'S ME: they become the leader')
    ld = leader()
    check(ld['tile'] == [3, 2] and ld['id'] == 'strategist', 'leader stands where they were')
    check(ev("__game.audio.stats.stingers.some(s => s.id === 'good')"), 'pick flourish plays the good stinger')
    check(not ev('__game.dialogue.active'), 'no dialogue on pick')
    # Gather: tap-to-walk to the art director; first say NOT NOW, then ask again and JOIN.
    check(ask(7, 2), 'walking to a recruit opens a choice')
    cur = ev('__game.dialogue.current')
    check(cur['who'] == 'artdirector' and cur['text'] == 'Sees everything. Likes nothing yet.', 'recruit dialogue: face, name and line')
    check([c['text'] for c in cur['choices']] == ['NOT NOW', 'JOIN US'], 'join choices: NOT NOW left, JOIN US right')
    shot('3a-join-choice')
    choose('left')
    check(ev('__game.state.party') == ['strategist'] and not ev('__game.dialogue.active'), 'NOT NOW leaves the party unchanged')
    check([r['status'] for r in ev('__game.room.debugInfo().recruits') if r['job'] == 'artdirector'] == ['idle'], 'recruit stays put after NOT NOW')
    page.wait_for_timeout(1400)
    check(ev("__game.scene") == 'room', 'no catch during or right after the choice')
    page.keyboard.press('Space')
    check(wait('__game.dialogue.choosing', 3), 'can be asked again (face + space)')
    page.wait_for_timeout(300)
    page.keyboard.press('Enter')
    check(ev('__game.state.party') == ['strategist', 'artdirector'], 'art director joins the back of the line')
    f = ev('__game.room.debugInfo().followers')[0]
    check(not f['attached'] and abs(f['x'] - 112) < 16, 'joiner starts from where they stood (eases in, no teleport)')
    page.wait_for_timeout(120)
    shot('3-gather-2of4')
    check(wait('__game.room.debugInfo().followers[0].attached', 3), 'joiner reaches the line')
    check(ask(9, 3), 'suit choice'); choose('right')
    check(len(ev('__game.state.party')) == 3, 'three in the party')
    # Boss refuses before four.
    x, y = tile_css(8, 4); tap(x, y)
    check(wait('__game.dialogue.active', 8), 'boss talks before four')
    check(ev('__game.dialogue.current.text') == ev("import('/data/copy.js').then(m => m.COPY.needFour[0])"), 'boss shows needFour')
    page.wait_for_timeout(500)
    shot('5-needfour')
    clear_dialogue()
    check(ev('__game.scene') == 'room' and not ev('__game.transitioning'), 'needFour starts no fight')
    check(ask(4, 4), 'copywriter choice')
    page.keyboard.press('ArrowLeft'); page.keyboard.press('ArrowRight'); page.keyboard.press('Enter'); page.wait_for_timeout(150)
    check(ev('__game.state.party') == ['strategist', 'artdirector', 'suit', 'copywriter'], 'party of four, in join order')
    check(sorted(ev('__game.state.bench')) == ['ceo', 'technologist'], 'bench set to the two left')
    check(not ev('__game.room.debugInfo().gathering'), 'gathering done')
    wait('__game.room.debugInfo().followers.every(f => f.attached)', 3)
    # Bench line once full.
    x, y = tile_css(11, 5); tap(x, y)
    check(wait('__game.dialogue.active', 8), 'bench recruit talks')
    cur = ev('__game.dialogue.current')
    check(cur['who'] == 'ceo' and cur['text'] == 'Put my dog on it.' and not cur.get('choices'), 'bench line after four, no choice')
    clear_dialogue()
    check(len(ev('__game.state.party')) == 4, 'bench recruit does not join')
    drag(195, 150, -60, 0, 0.5)
    page.wait_for_timeout(50)
    shot('4-full-party')
    fl = ev('__game.room.debugInfo().followers')
    check(len({(round(f['x']), round(f['y'])) for f in fl}) == 3, 'followers not stacked')

    # Drag to walk: from (8,2), row 2 is open to the left
    ev('__game.debug.warp(8,2,"down")')
    before = leader()
    drag(195, 150, -60, 0, 0.6)
    after = leader()
    check(after['x'] < before['x'] - 10, 'drag walks the leader left (%.1f -> %.1f)' % (before['x'], after['x']))
    # Keys: down
    before = leader()
    page.keyboard.down('ArrowDown'); page.wait_for_timeout(500); page.keyboard.up('ArrowDown')
    after = leader()
    check(after['y'] > before['y'] + 10, 'arrow key walks down')
    # Followers trail
    info = ev('__game.room.debugInfo()')
    fl = info['followers']; ld = info['leader']
    d1 = abs(fl[0]['x'] - ld['x']) + abs(fl[0]['y'] - ld['y'])
    check(14 <= d1 <= 18.5, 'first follower ~16px behind (%.1f)' % d1)
    check(len({(round(f['x']), round(f['y'])) for f in fl}) == 3, 'followers spread along the trail')
    # Collision: warp to (0,3) and hold right into the desk at (2,3)
    ev('__game.debug.warp(0,3,"right")')
    page.keyboard.down('ArrowRight'); page.wait_for_timeout(1200); page.keyboard.up('ArrowRight')
    ld = leader()
    check(ld['x'] < 32 and ld['tile'] == [1, 3] or ld['tile'][0] <= 1, "can't walk through desk (x=%.1f tile=%s)" % (ld['x'], ld['tile']))
    # Drag into a desk too
    ev('__game.debug.warp(5,3,"left")')
    drag(195, 150, -60, 0, 1.0)
    ld = leader()
    check(ld['x'] >= 4 * 16 - 2.01, "drag can't walk through desk either (x=%.1f)" % ld['x'])

    # Tap the whiteboard: walk there, face it, read.
    ev('__game.debug.warp(10,2,"down")')
    x, y = tile_css(3, 1); tap(x, y)
    check(wait('__game.dialogue.active', 6), 'tapping whiteboard opens dialogue after walking')
    ld = leader()
    check(ld['tile'] in ([3, 2], [4, 2]) and ld['dir'] == 'up', 'walked to whiteboard and faces it: %s %s' % (ld['tile'], ld['dir']))
    page.wait_for_timeout(700)
    shot('7-dialogue')
    seen_who = []
    for _ in range(20):
        if not ev('__game.dialogue.active'): break
        seen_who.append((ev('__game.dialogue.current.who'), ev('__game.dialogue.current.text')))
        if ev('__game.dialogue.current.text') == 'What are the pros?': shot('7b-you-line')
        panel_tap(); time.sleep(0.15)
    you = [w for w, t_ in seen_who if t_ == 'What are the pros?']
    check(you and you[0] == 'artdirector', "'you' line: the leader is the Strategist, so the next member says it (%s)" % you[:1])
    clear_dialogue()

    # Got-a-sec: stand in his path and wait. A turn battle now.
    ev('__game.debug.warp(3,8,"right")')
    check(wait("__game.scene === 'battle:gotasec'", 20), 'got-a-sec catches you')
    check(ev("__game.audio.stats.stingers.some(s => s.id === 'encounter')"), 'encounter stinger played')
    wait('!__game.transitioning', 3)
    page.wait_for_timeout(300)
    shot('8a-gotasec-open')
    check(wait("__game.sceneObj.phase === 'choose'", 6), 'got-a-sec: opening line, then the first member chooses')
    shot('8b-gotasec-choose')
    bm = [b_ for b_ in ev('__game.buttons()') if b_['id'].startswith('move')]
    check(len(bm) == 2 and all(b_['h'] >= 56 for b_ in bm), 'two thumb-sized move buttons (%s px tall)' % [b_['h'] for b_ in bm])
    xy = btn('move0'); tap(*xy)
    check(wait("__game.sceneObj.phase === 'aim'", 3), 'picking a move starts the beat ring')
    page.wait_for_timeout(250)
    shot('8c-gotasec-aim')
    l = L(); on_beat_tap(l['panelX'] + l['panelW'] / 2, l['panelY'] + l['panelH'] * 0.45)
    wait("__game.sceneObj.phase === 'result'", 3); page.wait_for_timeout(150)
    shot('8d-gotasec-result')
    shot_defend = {'done': False}
    def gs_defend(k):
        if not shot_defend['done']: shot('8e-gotasec-defend'); shot_defend['done'] = True
        return k == 0
    fight(gs_defend)
    lg = log()
    party_moves = [e for e in lg if e['kind'] == 'party']
    enemy_moves = [e for e in lg if e['kind'] == 'enemy']
    print('   got-a-sec log:', [(e.get('who') or e.get('move'), e.get('perfect'), e.get('blocked')) for e in lg if e['kind'] in ('party', 'enemy')])
    check(any(e['perfect'] for e in party_moves), 'a move landed PERFECT on the beat')
    check(len({e['move'] for e in party_moves}) >= 2, 'more than one move used')
    check(enemy_moves and enemy_moves[0]['blocked'] and not enemy_moves[0]['auto'], 'DEFEND on the beat blocked his first move')
    check(any(not e['blocked'] and e['drain'] > 0 for e in enemy_moves) or len(enemy_moves) == 1, 'an undefended move drained the clock')
    check(lg[-1]['kind'] == 'end' and lg[-1]['result'] == 'win', 'got-a-sec fight won')
    want_p = sum(1 for e in party_moves if e['perfect']) + sum(1 for e in enemy_moves if e['blocked'] and not e['auto'])
    check(ev('__game.run.perfects') == want_p and want_p > 0, 'run counts every PERFECT hit and on-beat block: %s' % ev('JSON.stringify(__game.run)'))
    check(ev('__game.run.blocked.length') == 0, 'no tweaks in the got-a-sec fight')
    page.wait_for_timeout(300)
    shot('8f-gotasec-win')
    clear_dialogue()
    check(wait("__game.scene === 'room' && !__game.transitioning", 4), 'back to room after got-a-sec')
    check('invite' in ev('__game.state.loot'), 'invite looted')
    npc = [n for n in ev('__game.room.debugInfo().npcs') if n['id'] == 'gotasec'][0]
    p1 = (npc['x'], npc['y']); page.wait_for_timeout(800)
    npc2 = [n for n in ev('__game.room.debugInfo().npcs') if n['id'] == 'gotasec'][0]
    check(npc['done'] and p1 == (npc2['x'], npc2['y']), 'got-a-sec stopped for good %s' % (p1,))
    x, y = tile_css(round(p1[0] / 16), round(p1[1] / 16)); tap(x, y)
    check(wait('__game.dialogue.active', 8) and ev('__game.dialogue.current.who') == 'gotasec' and ev('__game.dialogue.current.text') == 'Great sync.', 'the beaten Got-a-sec guy says his after line')
    page.wait_for_timeout(400); shot('8g-gotasec-after')
    clear_dialogue()

    # Chest: once only
    x, y = tile_css(0, 8); tap(x, y)
    check(wait('__game.dialogue.active', 8), 'chest opens dialogue')
    check(ev('__game.state.loot') == ['invite', 'snowflake'], 'snowflake looted')
    clear_dialogue()
    tap(x, y); page.wait_for_timeout(600)
    check(not ev('__game.dialogue.active') and ev('__game.state.loot') == ['invite', 'snowflake'], 'chest only once')

    # Concept fight: tap the brainstorm, then win it through the debug hook (Agent B owns the fight).
    x, y = tile_css(8, 4); tap(x, y)
    check(wait('__game.dialogue.active', 8), 'boss intro')
    clear_dialogue()
    check(wait("__game.scene === 'battle:concept' && !__game.transitioning", 4), 'concept fight starts')
    page.wait_for_timeout(600)
    check(not ev('__game.exitOpen()') and 'concept' not in ev('__game.consShown()'), 'before the win: elevator shut, no CONCEPT in the panel')
    ev('__game.debug.winConcept()')
    check(wait("__game.scene === 'room'", 3) and ev('__game.state.cons.concept'), 'concept won (debug)')
    check(wait('__game.exitAnnounced()', 3) and ev('__game.exitOpen()'), 'elevator opens and announces itself after Concept')
    check(ev("__game.audio.stats.stingers.slice(-3).some(s => s.id === 'chest')"), 'the ding plays')
    check(wait("__game.consShown().includes('concept')", 3), 'CONCEPT arrives in the panel')
    page.wait_for_timeout(350)
    shot('10a-concept-arrives')
    page.wait_for_timeout(1300)
    shot('10b-elevator-open')
    x, y = tile_css(8, 4); tap(x, y); page.wait_for_timeout(1200)
    check(not ev('__game.dialogue.active') and ev('__game.scene') == 'room', 'a beaten boss does nothing')

    # Elevator to the studio.
    x, y = tile_css(10, 1); tap(x, y)
    check(wait("__game.roomId === 'studio' && __game.scene === 'room' && !__game.transitioning", 10), 'elevator rides to the studio')
    fl = ev('__game.room.debugInfo().followers'); ld = leader()
    check(ld['tile'] == [10, 2] and len({(round(f['x']), round(f['y'])) for f in fl} | {(ld['x'], ld['y'])}) == 4, 'party arrives at the start in a line')
    page.wait_for_timeout(300)
    shot('11-studio')
    os.makedirs('/home/claude/shots/taste', exist_ok=True)
    page.screenshot(path='/home/claude/shots/taste/studio-arrival-390x740.png')
    x, y = tile_css(10, 1); tap(x, y)
    check(wait('__game.dialogue.active', 8) and ev('__game.dialogue.current.text').startswith("The elevator. It won't"), 'studio elevator refuses before Construction')
    clear_dialogue()
    # No clock on the wall any more: (4,1) is plain wall, and tapping it does nothing.
    x, y = tile_css(4, 1); tap(x, y); page.wait_for_timeout(700)
    check(not ev('__game.dialogue.active') and ev('__game.scene') == 'room', 'the plain wall at (4,1) does nothing')
    # The Deadline is the work table: dodge the follow-up guy and use it.
    check(wait_safe(ev, 5, 7), 'a clear moment to cross the studio')
    x, y = tile_css(5, 7); tap(x, y)
    check(wait('__game.dialogue.active', 8) and ev('__game.dialogue.current.text') == ev("import('/data/copy.js').then(m => m.COPY.construction.intro[0])"), 'deadline intro from construction.intro, from the table')
    wait('__game.dialogue.shown >= __game.dialogue.current.text.length', 4); page.wait_for_timeout(200)
    page.screenshot(path='/home/claude/shots/taste/deadline-intro-390x740.png')
    check(ev('__game.scene') == 'room' and not ev("__game.sides.followup"), 'dodged the follow-up on the way')
    clear_dialogue()
    check(wait("__game.scene === 'construct' && !__game.transitioning", 6), 'construction starts')
    page.wait_for_timeout(600)
    shot('11b-construct')
    for _ in range(12):  # the keyboard way: place the focused piece, four times
        if ev('__game.state.cons.construction'): break
        page.keyboard.press('Space'); page.wait_for_timeout(900)
    check(wait("__game.state.cons.construction", 15), 'construction won')
    placed_p = ev("(__game.sceneObj.placed || []).filter(q => q.perfect).length")
    check(ev('__game.run.perfects') == want_p + placed_p, 'run counts on-the-beat placements (%d)' % placed_p)
    p_before_committee = want_p + placed_p
    wait('__game.dialogue.active', 6)
    clear_dialogue()
    check(wait("__game.scene === 'room' && __game.roomId === 'studio' && !__game.transitioning", 30), 'back in the studio after Construction')
    check(ev('__game.state.card.bg') is not None, 'the card exists')
    check(wait('__game.exitAnnounced()', 4) and ev('__game.exitOpen()'), 'studio elevator opens after Construction')
    check(wait("__game.consShown().includes('construction')", 3) and 'consensus' not in ev('__game.consShown()'), 'CONSTRUCTION arrives, CONSENSUS not yet')
    page.wait_for_timeout(500)
    shot('12-studio-lights-out')

    # Elevator to the hallway (dodging him again): the Office Chair Derby. Race it, by touch.
    check(wait_safe(ev, 10, 1), 'a clear moment to reach the elevator')
    x, y = tile_css(10, 1); tap(x, y)
    check(wait("__game.scene === 'derby' && __game.dialogue.choosing && !__game.transitioning", 10), 'elevator rides to the hallway: the Intern asks')
    page.wait_for_timeout(700)
    shot('12b-derby-ask')
    yes = [q for q in ev('__game.buttons()') if q['id'] == 'choice:yes'][0]
    tap(yes['x'] + yes['w'] / 2, yes['y'] + yes['h'] / 2)
    check(wait("__game.derby && __game.derby.phase === 'count'", 12), 'derby: the name, then the count')
    Player(page, cdp).race('steady', seed=11, miss=(5,), max_s=50)
    d = ev('__game.derby')
    check(d and d['winner'] in ('you', 'intern'), 'derby: the race finishes (%s by %spx)' % (d and d['winner'], d and d['margin'] and round(d['margin'])))
    derby_won = d and d['winner'] == 'you'
    check(wait("__game.derby && __game.derby.phase === 'result'", 6), 'derby: the Intern has his say')
    page.wait_for_timeout(500)
    shot('12c-derby-result')
    clear_dialogue()
    check(wait("__game.roomId === 'boardroom' && __game.scene === 'room' && !__game.transitioning", 10), 'on to the boardroom')
    check(('cup' in ev('__game.state.loot')) == bool(derby_won), 'the cup only if the race was won (%s)' % ev('__game.state.loot'))
    page.wait_for_timeout(400)
    shot('13-boardroom')
    x, y = tile_css(10, 1); tap(x, y)
    check(wait('__game.dialogue.active', 8) and 'Nobody leaves' in ev('__game.dialogue.current.text'), 'boardroom elevator refuses before Consensus')
    clear_dialogue()
    # The Calendar Hold: stand in its way and fight it (on the beat, as above). Then it is gone.
    ev('__game.debug.warp(5,3,"left")')
    check(wait("__game.scene === 'battle:hold'", 20), 'the Hold catches you')
    wait('!__game.transitioning', 3)
    check(wait("__game.sceneObj.phase === 'choose'", 8), 'hold: opening line, then choose')
    fight(lambda k: True)
    hl = log()
    check(hl[-1]['result'] == 'win' and ev('__game.sides.hold') == 'win', 'the Hold is beaten')
    p_before_committee += sum(1 for e in hl if e['kind'] == 'party' and e['perfect']) + sum(1 for e in hl if e['kind'] == 'enemy' and e['blocked'] and not e['auto'])
    clear_dialogue()
    check(wait("__game.scene === 'room' && !__game.transitioning", 5), 'back in the boardroom after the Hold')
    check(not [n for n in ev('__game.room.debugInfo().npcs') if n['id'] == 'hold'], 'the Hold is gone')
    # The Committee: in from the end of its table.
    x, y = tile_css(5, 5); tap(x, y)
    check(wait('__game.dialogue.active', 8) and ev('__game.dialogue.current.text') == 'Everyone is in the room.', 'committee intro')
    clear_dialogue()
    check(wait("__game.scene === 'battle:committee' && !__game.transitioning", 5), 'committee fight starts')
    check(ev('__game.sceneObj.opts.shipsAt') == 300, 'committee clock counts up to 5:00')
    check(ev('__game.sceneObj.startClock') == 120 and ev('__game.sceneObj.clockShown') == '3:00', 'Hold beaten: the Committee opens at 3:00 (%s)' % ev('__game.sceneObj.clockShown'))
    # Don't defend the first move (the dog lands), defend the second (legal is saved), then defend everything.
    saw = {'saved': False}
    def cm_defend(k):
        if k == 1: shot('14x-committee-defend')
        return k >= 1
    fight(cm_defend, limit=240, shots_at='14',
          aim_perfect=lambda: ev("__game.sceneObj.b.form > 0 || __game.sceneObj.log.some(e => e.saved)"))
    lg = log()
    print('   committee log:', [(e.get('who') or e.get('move') or e.get('form'), e.get('perfect'), e.get('blocked'), e.get('tweak') or e.get('saved')) for e in lg if e['kind'] != 'end'])
    forms = [e['form'] for e in lg if e['kind'] == 'form']
    check(forms == ['aligned', 'tweak'], 'all three forms in sequence: %s' % forms)
    tw = ev('__game.state.card.tweaks')
    check('dog' in tw and 'legal' not in tw, 'an undefended tweak landed (dog), a defended one was saved (legal): %s' % tw)
    check(any(e['kind'] == 'enemy' and e.get('saved') == 'legal' for e in lg), 'saved tweak recorded')
    run = ev('__game.run')
    saved_order = []
    for e in lg:
        if e['kind'] == 'enemy' and e.get('saved') and e['saved'] not in saved_order: saved_order.append(e['saved'])
    check(run['blocked'] == [t_ for t_ in saved_order if t_ not in tw] and 'legal' in run['blocked'] and not set(run['blocked']) & set(tw), 'run.blocked: the stopped tweaks, in order, none on the card: %s' % run['blocked'])
    cp = sum(1 for e in lg if e['kind'] == 'party' and e['perfect']) + sum(1 for e in lg if e['kind'] == 'enemy' and e['blocked'] and not e['auto'])
    check(run['perfects'] == p_before_committee + cp, 'run perfects after the committee: %d' % run['perfects'])
    check('run' not in ev('__game.state') and 'perfects' not in ev('__game.toLink()'), 'run is not in the state or the link')
    check(lg[-1]['kind'] == 'end' and lg[-1]['result'] == 'win', 'committee won')
    check(ev('__game.state.cons.consensus') and ev('__game.audio.layers.has("consensus")'), 'consensus set, layer unlocked')
    page.wait_for_timeout(300)
    shot('15-committee-win')
    clear_dialogue()
    check(wait("__game.scene === 'room' && __game.roomId === 'boardroom' && !__game.transitioning", 5), 'back in the boardroom')
    check(wait('__game.exitAnnounced()', 4) and ev('__game.exitOpen()'), 'boardroom elevator opens after Consensus')
    check(wait("__game.consShown().includes('consensus')", 3), 'CONSENSUS arrives in the panel')
    page.wait_for_timeout(1600)
    x, y = tile_css(5, 5); tap(x, y); page.wait_for_timeout(1500)
    check(not ev('__game.dialogue.active') and ev('__game.scene') == 'room', 'the beaten committee does nothing')
    shot('16-boardroom-after')

    # Fit + audio health (before leaving the rooms)
    sz = ev('[document.documentElement.scrollWidth, document.documentElement.scrollHeight, innerWidth, innerHeight]')
    check(sz[0] <= 390 and sz[1] <= 740, 'no scroll at 390x740: %s' % sz)
    st = ev('__game.audio.stats')
    check(st['steps'] > 100 and st['errors'] == 0, 'scheduler advancing, no audio errors (steps=%d errors=%d %s)' % (st['steps'], st['errors'], st['lastError']))
    sw = ev('__game.audio.seq.switches')
    check(all(s_['pos'] % 16 == 0 for s_ in sw), 'all mode switches on bar lines')
    link = ev('__game.toLink()')
    check(ev('JSON.stringify(__game.fromLink(%s)) === JSON.stringify(__game.state)' % json.dumps(link)), 'state link round-trips in browser')

    # Elevator to the ending.
    x, y = tile_css(10, 1); tap(x, y)
    check(wait("__game.scene === 'ending' && !__game.transitioning", 10), 'elevator leads to the ending')
    page.wait_for_timeout(900)
    shot('17-ending')
    lines, who = [], []
    for _ in range(30):
        if ev("__game.scene") != 'ending' or not ev('__game.dialogue.active'): break
        cur = ev('__game.dialogue.current.text')
        if not lines or lines[-1] != cur: lines.append(cur); who.append(ev('__game.dialogue.current.who'))
        if cur == "Who's it from?": shot('17b-ending-suit')
        panel_tap(); page.wait_for_timeout(200)
    print('   ending lines:', lines, who)
    check(lines == ["It's done.", "Who's it from?"], 'ending lines one at a time')
    check(who == [None, 'suit'], 'the Suit asks who it is from')
    check(wait("__game.scene === 'card'", 4), 'card scene starts after the ending')
    check(all(ev('__game.audio.layers.has("%s")' % n) for n in ['concept', 'construction', 'consensus']), 'all three layers playing')

    # ---- other runs ----
    def newpage(q):
        pg = ctx.new_page()
        pg.on('pageerror', lambda e: errors.append('pageerror(%s): %s' % (q, e)))
        pg.on('console', lambda m: errors.append('console(%s): %s' % (q, m.text)) if m.type == 'error' else None)
        pg.goto(URL + q)
        pg.wait_for_function('typeof window.__game !== "undefined"', timeout=10000)
        pg.wait_for_timeout(900)
        pg.evaluate('__game.debug.unlockAudio()')
        return pg
    def pwait(pg, js, timeout=10):
        t0 = time.time()
        while time.time() - t0 < timeout:
            if pg.evaluate(js): return True
            time.sleep(0.05)
        return False

    # Got-a-sec with a party of one: the CEO plays Gotta Run, walks off, and the clock runs out.
    pg = newpage('?skip=gather')
    pg.evaluate("__game.debug.pick('ceo')")
    pg.evaluate("__game.debug.startFight('gotasec')")
    check(pwait(pg, "__game.sceneObj.phase === 'choose'", 8), 'party of one: choose')
    pg.evaluate('__game.sceneObj.pick(1)')
    pg.evaluate('__game.sceneObj.land(__game.audio.now())')
    pg.wait_for_timeout(500)
    pg.screenshot(path=os.path.join(SHOTS, '18-gotasec-ceo-leaves.png'))
    check(pwait(pg, "__game.sceneObj.phase === 'end'", 25), 'everyone left: the enemy talks until the clock runs out')
    lg = pg.evaluate('__game.sceneObj.log')
    check(lg[-1]['result'] == 'timeout' and pg.evaluate('__game.sceneObj.b.members[0].left'), 'timeout ending with the CEO gone')
    check(pg.evaluate('__game.dialogue.current.text') == "That's time. He'll follow up by email.", 'timeout line shows')
    pg.screenshot(path=os.path.join(SHOTS, '18b-gotasec-timeout.png'))
    check('invite' not in pg.evaluate('__game.state.loot'), 'no invite on timeout')
    pg.close()

    # Committee timeout: low clock, let a move land.
    pg = newpage('?skip=boardroom')
    pg.evaluate("__game.debug.startFight('committee')")
    check(pwait(pg, "__game.sceneObj.phase === 'choose'", 8), 'committee (timeout run) starts')
    pg.evaluate('__game.sceneObj.b.clock = 10; __game.sceneObj.shownClock = 10')
    for _ in range(3):
        if pg.evaluate("__game.sceneObj.phase") == 'choose':
            pg.evaluate('__game.sceneObj.pick(0)'); pg.evaluate('__game.sceneObj.land(null)')
        pwait(pg, "['choose','end'].includes(__game.sceneObj.phase)", 12)
    check(pwait(pg, "__game.sceneObj.phase === 'end'", 15), 'committee clock runs out')
    check(pg.evaluate('__game.sceneObj.log.at(-1).result') == 'timeout' and pg.evaluate('__game.state.cons.consensus'), 'timeout still sets consensus')
    pg.screenshot(path=os.path.join(SHOTS, '19-committee-timeout.png'))
    pg.close()

    # A card link opens the card scene.
    pg = newpage('?skip=room')
    lk = pg.evaluate('__game.toLink()')
    pg.close()
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append('pageerror(link): ' + str(e)))
    pg.goto(URL + lk); pg.wait_for_timeout(1000)
    check(pg.evaluate('__game.scene') == 'card' and pg.evaluate('__game.sceneObj.received') is True and len(pg.evaluate('__game.state.party')) == 4, 'a #c= link boots straight into the received card')
    pg.close()

    # The Suit speaks the ending even from the bench.
    pg = newpage('?skip=room')
    pg.evaluate("__game.state.party = ['copywriter','artdirector','strategist','ceo']; __game.state.bench = ['suit','technologist']; __game.debug.startEnding()")
    pwait(pg, "__game.scene === 'ending' && !__game.transitioning", 5)
    pg.evaluate('__game.dialogue.advance(); __game.dialogue.advance()'); pg.wait_for_timeout(600)
    check(pg.evaluate('__game.dialogue.current.who') == 'suit' and 'suit' in pg.evaluate('__game.sceneObj.people.map(p => p.id)'), 'benched Suit still stands in the ending and asks the question')
    pg.evaluate('__game.dialogue.advance(); __game.dialogue.advance()')
    check(pwait(pg, "__game.scene === 'card'", 4), 'ending -> card with the Suit on the bench')
    pg.close()

    # Served under /test/<from>: the page loads (absolute script path) and the base path is /test.
    pg = ctx.new_page(); pg.on('pageerror', lambda e: errors.append('pageerror(/test/x): ' + str(e)))
    resp = pg.goto(URL.rstrip('/') + '/test/acme-co')
    if resp and resp.status == 200:
        pg.wait_for_function('typeof window.__game !== "undefined"', timeout=10000)
        check(pg.evaluate('__game.basePath') == '/test' and pg.evaluate('__game.scene') == 'title', '/test/acme-co boots the game with base path /test')
        pg.goto(URL.rstrip('/') + '/test'); pg.wait_for_function('typeof window.__game !== "undefined"', timeout=10000)
        check(pg.evaluate('__game.basePath') == '/test', '/test has base path /test')
    else:
        print('   skip: this server has no /test rewrite (status %s)' % (resp.status if resp else None))
    pg.close()

    # 'you' when the leader isn't the Strategist.
    pg = newpage('?skip=gather')
    pg.evaluate("__game.debug.pick('copywriter')")
    pg.evaluate("__game.room.say(__game.room.room ? [{who:'strategist',text:'A'},{who:'you',text:'B'}] : [])")
    pg.evaluate('__game.dialogue.advance(); __game.dialogue.advance()')
    check(pg.evaluate('__game.dialogue.current.who') == 'copywriter', "'you' line: the leader's own portrait")
    pg.close()

    # Lenient use: half a tile off the whiteboard column still reads it.
    pg = newpage('?skip=room')
    pg.evaluate('__game.debug.warp(4,2,"up"); __game.room.leader.x = 4*16 + 7')
    pg.keyboard.press('Space'); pg.wait_for_timeout(200)
    check(pg.evaluate('__game.dialogue.active'), 'space uses the whiteboard from 7px off-line')
    pg.close()

    # First tap of a turn: tap right as the choice opens (or a moment before), 20 times.
    pg = newpage('?skip=room')
    cdp2 = ctx.new_cdp_session(pg)
    def tap2(x, y):
        cdp2.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x, 'y': y, 'id': 1}]})
        time.sleep(0.02); cdp2.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
    pg.evaluate("__game.debug.startFight('gotasec')")
    pwait(pg, "__game.sceneObj.phase === 'choose'", 8)
    got, tries = 0, 0
    t0 = time.time()
    while tries < 20 and time.time() - t0 < 120:
        ph = pg.evaluate('__game.sceneObj.phase')
        pg.evaluate('__game.sceneObj.b.hp = 10; __game.sceneObj.b.clock = 60')  # keep it going
        if ph == 'choose':
            r = pg.evaluate('__game.sceneObj.moveRects()[0]'); tap2(r['x'] + r['w'] / 2, r['y'] + r['h'] / 2)
            pwait(pg, "__game.sceneObj.phase !== 'choose'", 2)
        elif ph == 'aim':
            pg.evaluate('__game.sceneObj.land(__game.audio.now())')
        elif ph in ('result', 'enemyResult', 'skipped', 'intro', 'form') and not pg.evaluate('__game.sceneObj.enemyDueNext && false'):
            # One read, so the phase can't change between the checks.
            ph2, left, due = pg.evaluate("(() => { const s = __game.sceneObj; return [s.phase, s.stepLeft(), s.phase === 'result' && s.b.partyTurns >= 2]; })()")
            if ph2 in ('result', 'enemyResult', 'skipped') and left < 0.6 and not due:
                r = pg.evaluate('__game.sceneObj.moveRects()[0]')
                lead = [0.0, 0.08, 0.2][tries % 3]  # at the instant, or a little before
                time.sleep(max(0, left - lead))
                before = pg.evaluate("[__game.sceneObj.phase, __game.sceneObj.stepLeft(), __game.sceneObj.b.partyTurns]")
                tap2(r['x'] + r['w'] / 2, r['y'] + r['h'] / 2)
                tries += 1
                if pwait(pg, "__game.sceneObj.phase === 'aim'", 1.5): got += 1
                else: print('   missed first tap:', lead, ph, before, pg.evaluate("[__game.sceneObj.phase, JSON.stringify(__game.sceneObj.lastTap)]"))
            else:
                time.sleep(0.03)
        else:
            time.sleep(0.03)
    check(tries == 20 and got == 20, 'first tap of a turn registers: %d of %d' % (got, tries))
    pg.close()

    # Small phones: every screen at 360x640 and 375x667.
    for (vw, vh) in [(360, 640), (375, 667)]:
        sctx = b.new_context(viewport={'width': vw, 'height': vh}, has_touch=True, is_mobile=True, device_scale_factor=2)
        tag = '%dx%d' % (vw, vh)
        def spage(q):
            sp = sctx.new_page()
            sp.on('pageerror', lambda e: errors.append('pageerror(%s %s): %s' % (tag, q, e)))
            sp.on('console', lambda m: errors.append('console(%s %s): %s' % (tag, q, m.text)) if m.type == 'error' else None)
            sp.goto(URL + q); sp.wait_for_function('typeof window.__game !== "undefined"', timeout=10000); sp.wait_for_timeout(900)
            sp.evaluate('__game.debug.unlockAudio()')
            return sp
        def sshot(sp, name): sp.screenshot(path=os.path.join(SHOTS, 's%s-%s.png' % (tag, name)))
        def fits(sp, what):
            lay = sp.evaluate('__game.layout()')
            sz = sp.evaluate('[document.documentElement.scrollWidth, document.documentElement.scrollHeight]')
            bad_ = [b_ for b_ in sp.evaluate('__game.buttons()') if b_['id'] != 'mute' and (b_['y'] + b_['h'] > vh + 1 or b_['x'] < -1 or b_['x'] + b_['w'] > vw + 1 or b_['h'] < 56)]
            check(sz[0] <= vw and sz[1] <= vh and not bad_ and lay['S'] > 1.8, '%s %s: fits, S=%.3f, buttons ok %s' % (tag, what, lay['S'], bad_))
        sp = spage(''); sshot(sp, '1-title'); fits(sp, 'title'); sp.close()
        sp = spage('?skip=gather'); sshot(sp, '2-pick')
        sp.evaluate('__game.room.askPick(__game.room.recruits[0])'); sp.wait_for_timeout(500); sshot(sp, '2b-pick-choice'); fits(sp, 'pick choice')
        sp.evaluate("__game.dialogue.choose('me')"); sp.wait_for_timeout(200)
        sp.evaluate("__game.room.useRecruit(__game.room.recruits[1])"); sp.wait_for_timeout(500); sshot(sp, '3-join-choice'); fits(sp, 'join choice')
        sp.close()
        sp = spage('?skip=room')
        sp.evaluate("__game.room.say(__game.room.room.things[0] ? [{who:'strategist', text:'THE THREE CONS.'}] : [])"); sp.wait_for_timeout(500); sshot(sp, '4-room-dialogue'); fits(sp, 'room dialogue')
        sp.evaluate('__game.debug.finishDialogue()'); sp.wait_for_timeout(200); sshot(sp, '4b-room'); fits(sp, 'room')
        sp.evaluate("__game.debug.startFight('gotasec')"); pwait(sp, "__game.sceneObj.phase === 'choose'", 8); sp.wait_for_timeout(200)
        sshot(sp, '5-gotasec-choose'); fits(sp, 'got-a-sec choose')
        sp.evaluate('__game.sceneObj.pick(1)'); sp.wait_for_timeout(300); sshot(sp, '5b-gotasec-aim')
        sp.evaluate('__game.sceneObj.land(null)'); pwait(sp, "__game.sceneObj.phase === 'defend'", 10); sp.wait_for_timeout(200); sshot(sp, '5c-gotasec-defend'); fits(sp, 'defend')
        sp.close()
        sp = spage('?skip=studio'); sshot(sp, '6-studio'); sp.close()
        sp = spage('?skip=boardroom'); sshot(sp, '7-boardroom'); fits(sp, 'boardroom')
        sp.evaluate("__game.debug.startFight('committee')"); pwait(sp, "__game.sceneObj.phase === 'choose'", 8); sp.wait_for_timeout(200)
        sshot(sp, '8-committee'); fits(sp, 'committee')
        cr = sp.evaluate('__game.sceneObj.cardRect'); eb = sp.evaluate('__game.sceneObj.enemyBox'); lay = sp.evaluate('__game.layout()')
        etop = lay['viewY'] + eb['y'] * lay['S']; spk_x = lay['viewX'] + lay['viewW'] - 44
        check(cr['y'] + cr['h'] <= etop and cr['x'] + cr['w'] <= spk_x, '%s committee: live card clear of the enemy and the speaker %s' % (tag, cr))
        sp.close()
        sp = spage('?skip=ending'); sp.wait_for_timeout(400); sshot(sp, '9-ending'); fits(sp, 'ending'); sp.close()
        sctx.close()

    # Move buttons: name + desc inside the button, two lines at most, at every phone size.
    # And the numbers: a landed hit pops a damage number off the enemy; a drain pops off the clock.
    import re as _re
    for (vw, vh) in [(390, 740), (390, 664), (375, 667), (360, 640)]:
        dctx = b.new_context(viewport={'width': vw, 'height': vh}, has_touch=True, is_mobile=True, device_scale_factor=2)
        tag = '%dx%d' % (vw, vh)
        for party in (['copywriter', 'artdirector', 'suit', 'strategist'], ['technologist', 'ceo', 'suit', 'copywriter']):
            dp = dctx.new_page()
            dp.on('pageerror', lambda e: errors.append('pageerror(desc %s): %s' % (tag, e)))
            dp.on('console', lambda m: errors.append('console(desc %s): %s' % (tag, m.text)) if m.type == 'error' else None)
            dp.goto(URL + '?skip=room'); dp.wait_for_function('typeof window.__game !== "undefined"', timeout=10000); dp.wait_for_timeout(700)
            dp.evaluate('__game.debug.unlockAudio()')
            dp.evaluate("__game.state.party = %s; __game.debug.startFight('gotasec')" % json.dumps(party))
            pwait(dp, "__game.sceneObj.phase === 'choose'", 8)
            for i, job in enumerate(party):
                dp.evaluate('__game.sceneObj.b.next = %d' % i); dp.wait_for_timeout(120)
                if dp.evaluate('__game.sceneObj.actor.id') != job: check(False, '%s desc: could not make %s act' % (tag, job)); continue
                bm = sorted([b_ for b_ in dp.evaluate('__game.buttons()') if b_['id'].startswith('move')], key=lambda q: q['id'])
                bad = []
                for b_ in bm:
                    d, n = b_.get('descBox'), b_.get('nameBox')
                    inside = lambda r: r and r['x'] >= b_['x'] + 5 and r['x'] + r['w'] <= b_['x'] + b_['w'] - 5 and r['y'] >= b_['y'] + 5 and r['y'] + r['h'] <= b_['y'] + b_['h'] - 5
                    if not (d and n and inside(d) and inside(n) and d['lines'] <= 2 and d['px'] >= 13 and n['px'] >= 14 and n['y'] + n['h'] <= d['y'] and b_['h'] >= 72):
                        bad.append((b_['id'], b_['x'], b_['y'], b_['w'], b_['h'], n, d))
                check(len(bm) == 2 and not bad, '%s %s: both move names and descs drawn inside their buttons %s' % (tag, job, bad))
            # A landed hit pops a damage number off the enemy, drawn in the view.
            if party[0] == 'copywriter':
                dp.evaluate('__game.sceneObj.b.next = 0'); dp.wait_for_timeout(80)
                dp.evaluate('__game.sceneObj.pick(1)'); dp.wait_for_timeout(120)
                kept = dp.evaluate("(() => { const s = __game.sceneObj; const b = s.moveRects()[1]; const e = __game.buttons().find(q => q.id === 'move1'); return !!(e && e.descBox && e.descBox.y >= b.y); })()")
                check(kept, '%s: aiming, the chosen move still shows its desc' % tag)
                dp.evaluate('__game.sceneObj.land(__game.audio.nearestBeat().t)'); dp.wait_for_timeout(150)
                nums = dp.evaluate('__game.sceneObj.nums'); lay = dp.evaluate('__game.layout()')
                hit = [n for n in nums if n['at'] == 'enemy']
                check(hit and _re.fullmatch(r'-\d+', hit[0]['text']) and hit[0]['tone'] == 'perfect' and hit[0].get('drawn') and hit[0]['drawn']['y'] < lay['viewY'] + lay['viewH'] and 0 < hit[0]['drawn']['x'] < vw,
                      '%s: a PERFECT hit pops a yellow damage number off the enemy %s' % (tag, hit))
                check(dp.evaluate("__game.sceneObj.popups.some(p => p.text === 'PERFECT' && p.tag === '+1')"), '%s: PERFECT shows its +1' % tag)
                pwait(dp, "__game.sceneObj.phase === 'choose'", 8); dp.evaluate('__game.sceneObj.pick(0)'); dp.evaluate('__game.sceneObj.land(null)')
                dp.wait_for_timeout(120)
                g = [n for n in dp.evaluate('__game.sceneObj.nums') if n['at'] == 'enemy' and n['tone'] == 'hit']
                check(g and _re.fullmatch(r'-\d+', g[-1]['text']), '%s: a GOOD hit pops a plain damage number %s' % (tag, g))
                check(pwait(dp, "__game.sceneObj.phase === 'enemyResult'", 15), '%s: the enemy move lands undefended' % tag)
                dp.wait_for_timeout(100)
                dr = [n for n in dp.evaluate('__game.sceneObj.nums') if n['at'] == 'clock']
                check(dr and _re.fullmatch(r'-\d+:\d\d', dr[0]['text']) and dr[0]['tone'] == 'drain' and dr[0].get('drawn') and dr[0]['drawn']['x'] > 0, '%s: the drain pops off the clock %s' % (tag, dr))
            dp.close()
        dctx.close()

    # Skips.
    for q, want in [('?skip=studio', 'room'), ('?skip=derby', 'derby'), ('?skip=boardroom', 'room'), ('?skip=ending', 'ending'), ('?skip=card', 'card')]:
        pg = newpage(q)
        check(pg.evaluate('__game.scene') == want, '%s -> %s' % (q, want))
        pg.close()
    # Keyboard in a turn battle.
    pg = newpage('?skip=room')
    pg.evaluate("__game.debug.startFight('gotasec')")
    pwait(pg, "__game.sceneObj.phase === 'choose'", 8)
    pg.keyboard.press('ArrowRight'); pg.keyboard.press('Enter'); pg.wait_for_timeout(100)
    check(pg.evaluate("__game.sceneObj.phase") == 'aim' and pg.evaluate('__game.sceneObj.sel') == 1, 'keyboard: right + enter picks the second move')
    pg.keyboard.press('Space'); pg.wait_for_timeout(100)
    check(pg.evaluate("__game.sceneObj.phase") == 'result', 'keyboard: space lands it')
    pg.close()
    # Keyboard in the derby: enter takes RACE (focus starts there), up/down change lane, space kicks.
    pg = newpage('?skip=derby')
    pwait(pg, '__game.dialogue.choosing', 8); pg.wait_for_timeout(300)
    check(pg.evaluate('__game.state.cons.construction') and pg.evaluate('__game.derby.phase') == 'ask', '?skip=derby: the hallway, Construction done')
    pg.keyboard.press('ArrowLeft'); pg.keyboard.press('ArrowRight'); pg.keyboard.press('Enter')
    check(pwait(pg, "__game.derby.phase === 'race'", 12), 'keyboard: enter races')
    pg.keyboard.press('ArrowUp'); pg.wait_for_timeout(50)
    l0 = pg.evaluate('__game.derby.you.lane')
    pg.keyboard.press('KeyS'); pg.wait_for_timeout(50)
    check(l0 == 0 and pg.evaluate('__game.derby.you.lane') == 1, 'keyboard: up / S change lane')
    pg.wait_for_timeout(300); pg.keyboard.press('Space'); pg.wait_for_timeout(100)
    check(len(pg.evaluate('__game.derby.kicks')) == 1, 'keyboard: space kicks')
    pg.evaluate("__game.debug.derbyForce('lose')")
    check(pwait(pg, "__game.derby && __game.derby.phase === 'result'", 8), 'keyboard: forced lose, he speaks')
    for _ in range(16):
        pg.keyboard.press('Enter'); pg.wait_for_timeout(300)
    check(pwait(pg, "__game.roomId === 'boardroom' && __game.scene === 'room'", 6) and 'cup' not in pg.evaluate('__game.state.loot'), 'keyboard: on to the boardroom, no cup')
    pg.close()
    b.close()

for e in errors: print('ERR', e)
bad = [m for okk, m in checks if not okk]
print('%d checks, %d failed, %d page/console errors' % (len(checks), len(bad), len(errors)))
sys.exit(1 if bad or errors else 0)
