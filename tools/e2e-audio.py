# Music survives an app switch. Simulates what iOS Safari does to Web Audio when you leave
# and come back (no real iPhone here), and checks the song recovers each time.
# Run from the repo root:   python3 tools/e2e-audio.py     (serves public/ on :8768 if nothing is there)
import http.server, functools, os, socket, sys, threading, time
from playwright.sync_api import sync_playwright

PORT = 8768
URL = os.environ.get('AHC_URL', f'http://localhost:{PORT}/')
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'public')
checks, errors = [], []

def check(cond, msg):
    checks.append((bool(cond), msg))
    print(('ok   ' if cond else 'FAIL ') + msg)

def up():
    with socket.socket() as s:
        return s.connect_ex(('127.0.0.1', PORT)) == 0
if 'AHC_URL' not in os.environ and not up():
    class H(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', PORT), functools.partial(H, directory=ROOT))
    srv.daemon_threads = True
    threading.Thread(target=srv.serve_forever, daemon=True).start()

# Installed before the game loads:
#  - document.hidden / visibilityState can be flipped by the test (__setHidden).
#  - window.__gest is true only while a touch/pointer/key event is being dispatched, so a patched
#    resume() can behave like iOS: allowed inside a gesture, refused or hanging outside one.
INIT = r"""
(() => {
  let hidden = false;
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => hidden ? 'hidden' : 'visible' });
  window.__setHidden = (h) => { hidden = h; document.dispatchEvent(new Event('visibilitychange')); };
  window.__gest = false;
  for (const ev of ['touchstart', 'touchend', 'pointerdown', 'pointerup', 'keydown'])
    window.addEventListener(ev, () => { window.__gest = true; setTimeout(() => { window.__gest = false; }, 0); }, true);
})();
"""

with sync_playwright() as p:
    # Default autoplay policy (a gesture is needed), closer to a phone than the other suites.
    b = p.chromium.launch()
    ctx = b.new_context(viewport={'width': 390, 'height': 740}, has_touch=True, is_mobile=True, device_scale_factor=2)
    ctx.add_init_script(INIT)
    page = ctx.new_page()
    page.on('console', lambda m: errors.append('console: ' + m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append('pageerror: ' + str(e)))
    cdp = ctx.new_cdp_session(page)
    ev = page.evaluate

    def touch(kind, x, y):
        pts = [] if kind == 'touchEnd' else [{'x': x, 'y': y, 'id': 1}]
        cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})
    def tap(x=None, y=None):
        if x is None:
            l = ev('__game.layout()'); x, y = l['viewX'] + l['viewW'] * 0.3, l['viewY'] + l['viewH'] * 0.5
        touch('touchStart', x, y); time.sleep(0.03); touch('touchEnd', x, y); time.sleep(0.05)
    def H(): return ev('__game.audio.health()')
    def wait(js, timeout=4):
        t0 = time.time()
        while time.time() - t0 < timeout:
            if ev(js): return True
            time.sleep(0.03)
        return False
    def sounding(dur=0.6):
        a = H()['sounded']; time.sleep(dur); return H()['sounded'] > a
    def stepping(dur=0.4):
        a = H()['steps']; time.sleep(dur); return H()['steps'] > a
    def ctx_state(): return ev('__game.audio.ctx && __game.audio.ctx.state')
    def btn(id_):
        for bb in ev('__game.buttons()'):
            if bb['id'] == id_: return bb['x'] + bb['w'] / 2, bb['y'] + bb['h'] / 2
        return None
    STEP = None
    # (g) No burst: from the moment of waking, the first 200ms schedule no more steps than
    # 200ms of playback plus the look-ahead window, and nothing lands in the past.
    def burst_ok(label, fire):
        a = H(); fire(); time.sleep(0.2); z = H()
        n = z['steps'] - a['steps']
        limit = int((0.2 + 0.12) / STEP) + 2
        check(n <= limit, f'{label}: {n} steps in the first 200ms after waking (limit {limit}, steady ~{0.2 / STEP:.1f})')
        check(z['late'] == a['late'], f'{label}: no note scheduled in the past ({z["late"] - a["late"]} late)')
    def mute_ok(label, muted):
        h = H()
        want = 0 if muted else 0.5
        ok = h['muted'] == muted and h['master'] is not None and abs(h['master'] - want) < 0.02
        check(ok, f'{label}: muted={h["muted"]} master gain {h["master"]} (want {want})')

    # The title tap wakes the song; it plays on, unchanged, through the team screen.
    page.goto(URL)
    wait('__game.scene === "title"', 8)
    check(H()['running'] is False, 'title: song not running before the first tap')
    tap()
    check(wait('__game.scene === "team" && __game.audio.health().running && __game.audio.health().ctx === "running"', 6), 'title tap: the team screen, the song running')
    m0 = H()['mode']; check(sounding(), 'team screen: notes sounding')
    s_ = ev('__game.team.rects.slots[1].down'); tap(s_['x'] + s_['w'] / 2, s_['y'] + s_['h'] / 2)
    check(H()['mode'] == m0 == 'walk' and H()['rebuilds'] == 0 and sounding(), 'team screen: flipping keeps the walking song going')
    page.goto(URL + '?skip=room')
    wait('__game.scene === "room" && !__game.transitioning', 8)
    check(H()['running'] is False, 'song not running before the first tap')
    tap()
    check(wait('__game.audio.health().running && __game.audio.health().ctx === "running"'), 'first tap starts the song and the context runs')
    check(sounding(), 'notes are being scheduled to the context')
    STEP = ev('__game.audio.seq.stepDur()')
    a = H(); time.sleep(1.0); z = H()
    print(f'     steady: {(z["steps"] - a["steps"]):.0f} steps/s, step {STEP * 1000:.0f}ms, {z["sounded"] - a["sounded"]} notes/s')

    # (a) hidden then visible, plain.
    ev('__setHidden(true)')
    check(wait('!__game.audio.health().timer && __game.audio.ctx.state === "suspended"'), '(a) hidden: timer stopped, context suspended')
    check(not stepping(0.5), '(a) hidden: nothing scheduled')
    time.sleep(1.0)
    burst_ok('(a) visible', lambda: ev('__setHidden(false)'))
    check(wait('__game.audio.health().timer && __game.audio.ctx.state === "running"'), '(a) visible: timer back, context running')
    check(sounding(), '(a) visible: notes sounding again')

    # (b) the iOS case: resume() outside a gesture hangs for ever; inside a gesture it works.
    ev('''(() => { const c = __game.audio.ctx, real = c.resume.bind(c);
        c.resume = () => window.__gest ? real() : new Promise(() => {}); })()''')
    ev('__setHidden(true)'); wait('__game.audio.ctx.state === "suspended"'); time.sleep(0.8)
    ev('__setHidden(false)'); time.sleep(0.4)
    h = H()
    check(h['ctx'] == 'suspended', f'(b) visible without a gesture: context still {h["ctx"]} (resume hangs, as on iOS)')
    check(h['timer'], '(b) visible: scheduler timer restarted anyway (old code waited on the hung promise)')
    burst_ok('(b) tap', tap)
    check(wait('__game.audio.ctx.state === "running"'), '(b) tap: context running again')
    check(sounding(), '(b) tap: notes sounding again')
    check(H()['rebuilds'] == 0, '(b) no rebuild needed when the gesture resume works')

    # (b2) resume() hangs even inside a gesture: after ~1s the next tap builds a fresh context.
    ev('''(() => { const c = __game.audio.ctx; c.resume = () => new Promise(() => {}); })()''')
    ev('__setHidden(true)'); wait('__game.audio.ctx.state === "suspended"'); time.sleep(0.5)
    ev('__setHidden(false)')
    tap()
    check(ctx_state() == 'suspended' and H()['rebuilds'] == 0, '(b2) first tap: resume hangs, still suspended, no rebuild yet')
    time.sleep(1.2)
    tap()
    check(wait('__game.audio.ctx.state === "running"') and H()['rebuilds'] == 1, '(b2) tap after 1s: fresh context, running')
    check(sounding(), '(b2) notes sounding on the fresh context')

    # (f) mute from here on, with the speaker button.
    mx, my = btn('mute'); tap(mx, my); time.sleep(0.2)
    mute_ok('(f) mute button', True)

    # (c) the system suspends the context behind our back; no visibility event.
    ev('__game.audio.ctx.suspend()')
    check(wait('__game.audio.ctx.state === "suspended"'), '(c) context suspended behind the engine')
    check(H()['timer'] and stepping(), '(c) timer keeps the song position going')
    check(not sounding(0.4), '(c) nothing sent to a suspended context')
    tap()
    check(wait('__game.audio.ctx.state === "running"'), '(c) tap: context running again')
    check(sounding(), '(c) notes sounding again')
    mute_ok('(c) still muted', True)

    # (d) resume() always refused (iOS 'interrupted'): taps fall back to a fresh context that keeps
    # mode, layers and mute.
    ev("__game.audio.unlockLayer('concept'); __game.audio.setMode('battle')")
    time.sleep(1.0)
    before = H()
    ev('''(() => { const c = __game.audio.ctx; c.resume = () => Promise.reject(new Error('interrupted')); c.suspend(); })()''')
    wait('__game.audio.ctx.state === "suspended"')
    # Shift key presses: one gesture each, with no paired events and no game action.
    page.keyboard.press('Shift'); time.sleep(0.1)
    check(ctx_state() == 'suspended' and H()['rebuilds'] == before['rebuilds'], '(d) first gesture: resume refused, still suspended, no rebuild yet')
    burst_ok('(d) next gesture', lambda: page.keyboard.press('Shift'))
    check(wait('__game.audio.ctx.state === "running"') and H()['rebuilds'] == before['rebuilds'] + 1, '(d) next gesture: context rebuilt and running')
    h = H()
    check(h['mode'] == before['mode'] == 'battle', f'(d) mode kept: {h["mode"]}')
    check('concept' in h['layers'], f'(d) layers kept: {h["layers"]}')
    ln = h['layerNotes'].get('concept', 0); time.sleep(1.5)
    check(H()['layerNotes'].get('concept', 0) > ln, '(d) the concept layer keeps playing on the fresh context')
    check(sounding(), '(d) notes sounding on the fresh context')
    mute_ok('(d) still muted after rebuild', True)
    check(ev('__game.audio.master.context === __game.audio.ctx && __game.audio.leadBus.context === __game.audio.ctx && __game.audio.stingBus.context === __game.audio.ctx'),
          '(d) buses belong to the new context')
    ev("__game.audio.stinger('encounter')")
    check(H()['errors'] == 0, '(d) a stinger plays on the fresh graph without errors')

    # (e) pageshow alone and focus alone restart a stopped timer.
    for evname in ('pageshow', 'focus'):
        ev('__game.audio.pause()')
        wait('!__game.audio.health().timer && __game.audio.ctx.state === "suspended"')
        time.sleep(0.6)
        fire = (lambda e=evname: ev(f"window.dispatchEvent(new {'PageTransitionEvent' if e == 'pageshow' else 'Event'}('{e}'))"))
        burst_ok(f'(e) {evname}', fire)
        check(wait('__game.audio.health().timer && __game.audio.ctx.state === "running"'), f'(e) {evname}: timer restarted, context running')
        check(sounding(), f'(e) {evname}: notes sounding')
        mute_ok(f'(e) {evname}: still muted', True)
    # pagehide stops sound like hidden does.
    ev("window.dispatchEvent(new PageTransitionEvent('pagehide'))")
    check(wait('!__game.audio.health().timer && __game.audio.ctx.state === "suspended"'), '(e) pagehide: timer stopped, context suspended')
    ev("window.dispatchEvent(new PageTransitionEvent('pageshow'))")
    check(wait('__game.audio.health().timer && __game.audio.ctx.state === "running"'), '(e) pageshow after pagehide: back')

    # (f) a hidden page does not wake on focus; mute toggle still works after all of this.
    ev('__setHidden(true)'); wait('!__game.audio.health().timer')
    ev("window.dispatchEvent(new Event('focus'))"); time.sleep(0.2)
    check(not H()['timer'], 'focus while hidden does not restart the song')
    ev('__setHidden(false)'); wait('__game.audio.health().timer')
    mx, my = btn('mute'); tap(mx, my); time.sleep(0.3)
    mute_ok('(f) unmute after waking', False)
    mx, my = btn('mute'); tap(mx, my); time.sleep(0.3)
    mute_ok('(f) mute again', True)

    h = H()
    check(h['errors'] == 0, f'engine errors: {h["errors"]} {h["lastError"] or ""}')
    check(not errors, 'no console errors' + ('' if not errors else ': ' + '; '.join(errors[:5])))
    b.close()

bad = [m for ok, m in checks if not ok]
print(f'\n{len(checks) - len(bad)}/{len(checks)} checks passed')
sys.exit(1 if bad else 0)
