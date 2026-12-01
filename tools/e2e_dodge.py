# Shared by the playthroughs: dodge a room's wanderers by timing, the way a player would.
# safe_to_go(ev, tx, ty) predicts where every moving wanderer will be while the leader walks the
# path a tap on tx,ty would take, and says whether that walk stays clear of all of them.
import time

T = 16
LEADER = 64.0      # px/s, room.js SPEED
WANDER = 34.0      # px/s, room.js WANDER_SPEED


def _wander_track(n, secs, dt):
    # Positions (px) of a wanderer walking its loop, from now, every dt.
    x, y, seg, loop = float(n['x']), float(n['y']), n['seg'], n['loop']
    out = []
    d = 'down'
    for _ in range(int(secs / dt) + 1):
        out.append((x, y, d))
        step = WANDER * dt
        guard = 0
        while step > 1e-9 and guard < 10:
            guard += 1
            gx, gy = loop[seg % len(loop)][0] * T, loop[seg % len(loop)][1] * T
            dx, dy = gx - x, gy - y
            if abs(dx) < 1e-6 and abs(dy) < 1e-6:
                seg = (seg + 1) % len(loop); continue
            m = min(step, abs(dx) or abs(dy))
            if abs(dx) > 1e-6:
                d = 'left' if dx < 0 else 'right'; x += m * (1 if dx > 0 else -1)
            else:
                d = 'up' if dy < 0 else 'down'; y += m * (1 if dy > 0 else -1)
            step -= m
    return out


def _leader_track(start, path, secs, dt, delay):
    # Tile positions of the leader walking the path (after `delay` seconds), then standing at the end.
    pts = [start] + [tuple(p) for p in path]
    out = []
    for i in range(int(secs / dt) + 1):
        t = max(0.0, i * dt - delay)
        k = t * LEADER / T
        j = min(int(k), len(pts) - 1)
        nxt = pts[min(j + 1, len(pts) - 1)]
        f = k - int(k) if j < len(pts) - 1 else 0
        out.append((pts[j][0] + (nxt[0] - pts[j][0]) * f, pts[j][1] + (nxt[1] - pts[j][1]) * f))
    return out


def safe_to_go(ev, tx, ty, margin=2):
    info = ev('__game.room.debugInfo()')
    path = ev('__game.debug.plan(%d, %d)' % (tx, ty))
    if path is None or not info['leader']:
        return False
    start = tuple(info['leader']['tile'])
    secs = (len(path) + 1) * T / LEADER + 1.0   # the walk, plus a second standing there
    dt = 0.04
    movers = [n for n in info['npcs'] if n['kind'] == 'wander' and not n['done'] and n['loop']]
    for n in movers:
        wt = _wander_track(n, secs + 0.4, dt)
        for delay in (0.0, 0.2, 0.4):
            lt = _leader_track(start, path, secs, dt, delay)
            for (wx, wy, _), (lx, ly) in zip(wt, lt):
                if abs(wx / T - lx) + abs(wy / T - ly) < margin:
                    return False
    return True


def wait_safe(ev, tx, ty, timeout=30, margin=2):
    t0 = time.time()
    while time.time() - t0 < timeout:
        if safe_to_go(ev, tx, ty, margin):
            return True
        time.sleep(0.05)
    return False
