# A tap below the room uses what the leader is next to (the thumb that steers there never has to
# reach up). 390x740, touch. Run from repo root:  python3 tools/e2e-pad.py   (serves public/ on :8771)
import functools, http.server, os, sys, threading, time
from playwright.sync_api import sync_playwright

PORT = 8771
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
class H(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(H, directory=os.path.join(ROOT, 'public')))
threading.Thread(target=srv.serve_forever, daemon=True).start()

fails = 0
def check(cond, msg):
    global fails
    fails += 0 if cond else 1
    print(('ok   ' if cond else 'FAIL ') + msg)

with sync_playwright() as p:
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])
    ctx = b.new_context(viewport={'width': 390, 'height': 740}, has_touch=True, is_mobile=True, device_scale_factor=2)
    page = ctx.new_page()
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    cdp = ctx.new_cdp_session(page)
    ev = page.evaluate
    def touch(kind, x, y, ):
        cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': [] if kind == 'touchEnd' else [{'x': x, 'y': y, 'id': 1}]})
    def tap(x, y): touch('touchStart', x, y); time.sleep(0.03); touch('touchEnd', x, y)
    def below():
        l = ev('__game.layout()'); return (l['viewX'] + l['viewW'] / 2, min(730, l['viewY'] + l['viewH'] + (740 - l['viewY'] - l['viewH']) * 0.7))
    def talking(): return ev('__game.dialogue.active')
    def close():
        n = 0
        while talking() and n < 30: tap(*below()); time.sleep(0.12); n += 1
    page.goto('http://127.0.0.1:%d/?skip=room' % PORT)
    page.wait_for_function("window.__game && __game.scene === 'room' && !__game.transitioning", timeout=10000)
    tap(*below()); time.sleep(0.2); close(); time.sleep(0.6)

    # a floor tile beside something to read: [x, y, dir towards it, dir away from it]
    spot = ev("""(() => { const r = __game.room, D = { up: [0,-1], down: [0,1], left: [-1,0], right: [1,0] }, O = { up: 'down', down: 'up', left: 'right', right: 'left' };
      for (let y = 0; y < r.room.h; y++) for (let x = 0; x < r.room.w; x++) { if (r.blocked(x, y)) continue;
        for (const d in D) { const t = r.thingAt(x + D[d][0], y + D[d][1]); if (t && t.kind === 'read' && !r.thingAt(x + D[O[d]][0], y + D[O[d]][1]) && !r.blocked(x + D[O[d]][0], y + D[O[d]][1])) return [x, y, d, O[d]]; } }
      return null; })()""")
    print('spot', spot)
    ev('__game.debug.warp(%d,%d,"%s")' % (spot[0], spot[1], spot[2])); time.sleep(0.5)
    tap(*below()); time.sleep(0.25)
    check(talking(), 'facing a thing: a tap below the room uses it')
    close()
    check(not talking(), 'the tap that closes the line does not reopen it')
    time.sleep(0.6)

    ev('__game.debug.warp(%d,%d,"%s")' % (spot[0], spot[1], spot[3])); time.sleep(0.5)
    tap(*below()); time.sleep(0.25)
    check(talking(), 'beside a thing but facing away: a tap below still uses it')
    check(ev('__game.room.leader.dir') == spot[2], 'and the leader turns to it')
    close(); time.sleep(0.6)

    ev('__game.debug.warp(5,5,"down")'); time.sleep(0.5)
    near = ev("(() => { const r = __game.room, [x, y] = r.leaderTile(); return [[0,1],[0,-1],[1,0],[-1,0]].some(([a, b]) => r.blocked(x + a, y + b) || r.thingAt(x + a, y + b)); })()")
    tap(*below()); time.sleep(0.25)
    if not near: check(not talking(), 'open floor: a tap below does nothing')
    else: print('skip  (5,5) is not open floor'); close()

    # sliding below the room still walks, and lifting does not use anything
    ev('__game.debug.warp(5,5,"down")'); time.sleep(0.4)
    x, y = below(); x0 = ev('__game.room.leader.x')
    touch('touchStart', x, y)
    for i in range(1, 9): touch('touchMove', x + i * 6, y); time.sleep(0.03)
    time.sleep(0.4); touch('touchEnd', x + 48, y); time.sleep(0.2)
    check(ev('__game.room.leader.x') > x0, 'sliding below the room still walks')
    check(not errors, 'no page errors %s' % errors)
    b.close()
srv.shutdown()
sys.exit(1 if fails else 0)
