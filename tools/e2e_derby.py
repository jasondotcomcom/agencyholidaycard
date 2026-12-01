# Shared by the playthroughs: play the Office Chair Derby with real touches, the way a person does.
# Taps land near the beat with a human wobble; a swipe goes into the free lane when something is
# coming in yours. Nothing here reads the race's rules: only the hooks on window.__game.derby.
import random, time

NEXT_OBSTACLE = """(() => { const d = __game.derby; if (!d) return null;
  const o = d.obstacles.filter((q) => !q.hit && q.x + q.w > d.you.x - 18).sort((a, b) => a.x - b.x)[0];
  return { phase: d.phase, x: d.you.x, lane: d.you.lane, spin: d.you.spin, o: o || null, winner: d.winner, chevron: d.chevron }; })()"""


class Player:
    def __init__(self, page, cdp):
        self.page, self.cdp, self.ev = page, cdp, page.evaluate
        self.busy_until = 0.0
        self.chevrons = {}
        self.last_tap = 0.0   # obstacle index -> how it looked when its chevron first showed

    def touch(self, kind, x, y):
        pts = [] if kind == 'touchEnd' else [{'x': x, 'y': y, 'id': 1}]
        self.cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})

    def tap(self, x, y, hold=0.05):
        self.touch('touchStart', x, y); time.sleep(hold); self.touch('touchEnd', x, y)

    def swipe(self, x, y, dy):
        self.touch('touchStart', x, y)
        for k in range(1, 5):
            time.sleep(0.012); self.touch('touchMove', x + k, y + dy * k / 4)
        time.sleep(0.012); self.touch('touchEnd', x + 4, y + dy)

    def clock(self):
        # game clock - local clock, from the midpoint of a round trip
        best = None
        for _ in range(5):
            a = time.monotonic(); g = self.ev('__game.audio.now()'); b = time.monotonic()
            if best is None or b - a < best[0]: best = (b - a, g - (a + b) / 2)
        return best[1]

    def race(self, style='steady', seed=1, miss=(), shots=None, max_s=60, area=None):
        """style: 'steady' (every other beat, on it), 'every' (every beat), 'off' (every beat, late),
        'mash' (as fast as a thumb goes). miss: obstacle indexes not to dodge. shots: {name: fn(info)}"""
        R = random.Random(seed)
        L = self.ev('__game.layout()')
        W, H = L['cssW'], L['cssH']
        tx, ty = (area or (W / 2, L['panelY'] + L['panelH'] * 0.7))
        off = self.clock()
        bd = self.ev('__game.audio.beatDur()')
        go = self.ev('__game.derby.goAt')
        while go is None:
            time.sleep(0.05); go = self.ev('__game.derby.goAt')
        last_i = -10**9
        jit = {}
        t_end = time.monotonic() + max_s
        swiped = set()
        taps = 0
        while time.monotonic() < t_end:
            info = self.ev(NEXT_OBSTACLE)
            if not info or info['winner'] or info['phase'] not in ('count', 'race'):
                if info and info['winner']: break
                if info and info['phase'] not in ('name', 'count', 'race'): break
            ch = info and info.get('chevron')
            if ch and ch['obstacle'] not in self.chevrons: self.chevrons[ch['obstacle']] = {'eta': ch['eta'], 'w': ch['w'], 'up': ch['up'], 'lane': info['lane']}
            if shots:
                for name, fn in list(shots.items()):
                    if fn(info):
                        self.page.screenshot(path=name); del shots[name]
            # dodge: something in your lane, close, and not one we mean to hit
            o = info['o'] if info else None
            if o and info['phase'] == 'race' and o['lane'] == info['lane'] and o['i'] not in miss and o['i'] not in swiped:
                ahead = o['x'] - info['x']
                # a thumb swipes between kicks, not on top of one: soon after a tap, or when it can't wait
                since_tap = time.monotonic() - self.last_tap
                if ahead < 80 and (since_tap < 0.3 or ahead < 36):
                    swiped.add(o['i'])
                    dy = -70 if info['lane'] == 1 else 70
                    self.swipe(tx + R.uniform(-30, 30), ty - dy / 2, dy)
                    continue
            # the next tap
            if style == 'mash':
                self.tap(tx + R.uniform(-20, 20), ty + R.uniform(-20, 20), hold=0.04); taps += 1
                time.sleep(R.uniform(0.05, 0.11)); continue
            # where the beats are, from the game (its clock can drift from ours, as a song does)
            bt = self.ev("(() => { const n = __game.audio.now(), b = __game.audio.beats(n); return [n, b.prev.i, b.prev.t, b.next.t - b.prev.t]; })()")
            off = bt[0] - time.monotonic()
            now = bt[0]
            lag = 0.4 if style == 'off' else 0.0
            i = bt[1]
            if bt[2] + lag * bt[3] < now - 0.05: i += 1
            if style == 'steady' and i % 2: i += 1
            if i <= last_i: i = last_i + (2 if style == 'steady' else 1)
            target = bt[2] + (i - bt[1] + lag) * bt[3]
            if style != 'off':
                if i not in jit: jit[i] = R.gauss(0, 0.035)
                target += jit[i]
            target += 0.03   # input.js takes off its touch latency
            wait = target - now
            if wait > 0.06:
                time.sleep(0.03); continue      # come back for another look at the lanes
            if wait > 0: time.sleep(wait)
            self.tap(tx + R.uniform(-25, 25), ty + R.uniform(-25, 25), hold=R.uniform(0.03, 0.07)); taps += 1
            self.last_tap = time.monotonic()
            last_i = i
        return taps
