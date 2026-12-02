# The card: a gallery of cards for many states, then the card scene at phone size
# (name -> reveal -> share -> play again) and the received flow (envelope -> open -> make your own).
# Then link previews: what a preview bot is given for a signed card, a skipped signature and an old #c= link.
# Run from the repo root:   python3 tools/e2e-card.py           (starts tools/dev-server.mjs on :8767 if nothing is there)
#                           python3 tools/e2e-card.py gallery   (gallery only)
import json, os, re, socket, struct, subprocess, sys, time, urllib.request, zlib
from playwright.sync_api import sync_playwright

PORT = 8767
URL = os.environ.get('AHC_URL', f'http://localhost:{PORT}/')
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SHOTS = os.path.join(ROOT, 'shots')
NAMED = os.environ.get('AHC_SHOTS', '/home/claude/shots')   # the screenshots asked for by name
os.makedirs(NAMED, exist_ok=True)
os.makedirs(SHOTS, exist_ok=True)
errors, checks = [], []
ONLY = sys.argv[1] if len(sys.argv) > 1 else None

def check(cond, msg):
    checks.append((bool(cond), msg))
    print(('ok   ' if cond else 'FAIL ') + msg)

def serving():
    with socket.socket() as s:
        s.settimeout(0.3)
        return s.connect_ex(('127.0.0.1', PORT)) == 0

# The site as the host serves it: tools/dev-server.mjs does the rewrites (/test, /test/<slug> and
# /<slug> are the game page) and runs the two functions in api/, so a link carrying ?c= gets its
# own preview tags and picture, as it does on the host.
class DevServer:
    def __init__(self):
        self.proc = subprocess.Popen(['node', os.path.join(ROOT, 'tools', 'dev-server.mjs'), str(PORT)], stdout=subprocess.DEVNULL, stderr=subprocess.STDOUT)
    def shutdown(self):
        self.proc.terminate()

server = None
if not serving():
    server = DevServer()
    for _ in range(80):
        if serving(): break
        time.sleep(0.1)

# ---- the states for the gallery (built in the page, from the data) ----------------------
GALLERY_JS = r"""
async () => {
  const { CARD } = await import('/data/card.js');
  const { COPY } = await import('/data/copy.js');
  const V = await import('/js/cardview.js');
  const LC = await import('/js/logic-card.js');
  const ART = await import('/data/art.js');
  const party = ['copywriter', 'artdirector', 'suit', 'ceo'];
  const tasteFor = (key, era = 'nostalgic', volume = 'quiet') => {
    const [tone, about] = key.split('/');
    const side = (a, b, w) => ({ [a]: w === a ? 1 : 0, [b]: w === b ? 1 : 0 });
    return { tone: side('funny', 'sincere', tone), era: side('nostalgic', 'modern', era), volume: side('loud', 'quiet', volume), about: side('us', 'them', about) };
  };
  const longest = (() => { let best = ['funny/us', 0], n = 0; for (const [k, ls] of Object.entries(CARD.lines)) ls.forEach((l, i) => { if (l.length > n) { n = l.length; best = [k, i]; } }); return best; })();
  const mk = (o = {}) => ({
    agency: 'agency' in o ? o.agency : 'Acme',
    party: o.party || party, bench: [], loot: o.loot || [],
    taste: tasteFor(o.key || 'sincere/them', o.era, o.volume),
    cons: { concept: true, construction: true, consensus: true },
    card: { bg: 'bg' in o ? o.bg : 'night', pic: 'pic' in o ? o.pic : 'team', line: 'line' in o ? o.line : 0, finish: 'finish' in o ? o.finish : 'gold', crooked: o.crooked || [], tweaks: o.tweaks || [] },
  });
  const S = [];
  const add = (label, o) => S.push({ label, state: mk(o) });
  add('blank', { bg: null, pic: null, line: null, finish: null });
  for (const b of CARD.bg) {
    add(`build ${b.id} 1: bg`, { bg: b.id, finish: null, pic: null, line: null, agency: null });
    add(`build ${b.id} 2: + finish`, { bg: b.id, finish: 'gold', pic: null, line: null, agency: null });
    add(`build ${b.id} 3: + pic`, { bg: b.id, finish: 'gold', pic: 'team', line: null, agency: null });
    add(`build ${b.id} 4: + line`, { bg: b.id, finish: 'gold', pic: 'team', line: 0, agency: null });
    add(`build ${b.id} 5: + name`, { bg: b.id, finish: 'gold', pic: 'team', line: 0, agency: 'A Rather Long Agency Name Co' });
  }
  add('unknown bg id "plain" (old link)', { bg: 'plain', finish: 'gold', key: 'funny/them', line: 0, agency: 'Acme West' });
  add('paper gold, QA state', { bg: 'paper', finish: 'gold', key: 'funny/them', line: 0, agency: 'Acme West', loot: ['snowflake', 'invite'], volume: 'loud' });
  add('paper lights, QA state', { bg: 'paper', finish: 'lights', key: 'funny/them', line: 0, agency: 'Acme West', loot: ['snowflake', 'invite'], volume: 'loud' });
  add('storm, short line, no ribbon', { pic: 'storm', key: 'funny/them', line: 2, bg: 'night', finish: 'lights' });
  add('28-char name', { agency: 'A Rather Long Agency Name Co', bg: 'paper' });
  add('4 loot + crooked bg (tape has no free corner)', { loot: ['snowflake', 'invite', 'ribbon', 'star'], crooked: ['bg'], bg: 'night', finish: 'lights' });
  add('QA: dog + 4 loot + crooked bg/finish', { loot: ['snowflake', 'invite', 'ribbon', 'star'], crooked: ['bg', 'finish'], tweaks: ['dog'], bg: 'night', finish: 'lights', key: 'funny/them', line: 1, agency: 'Hollis & Pike', era: 'modern', volume: 'loud' });
  for (const b of CARD.bg) add('bg only ' + b.id, { bg: b.id, pic: null, line: null, finish: null });
  add('bg + pic, no line yet', { pic: 'team', line: null, finish: null });
  add('bg + pic + line, no finish', { finish: null });
  for (const b of CARD.bg) for (const p of CARD.pic) for (const f of CARD.finish) add(`${b.id} ${p.id} ${f.id}`, { bg: b.id, pic: p.id, finish: f.id, key: 'funny/us', line: 1 });
  for (const [k, ls] of Object.entries(CARD.lines)) ls.forEach((_, i) => add(`line ${k} #${i}`, { key: k, line: i, bg: ['night', 'candy', 'paper'][i % 3], pic: ['team', 'tree', 'storm'][(i + 1) % 3] }));
  for (const t of Object.keys(CARD.tweaks)) for (const b of CARD.bg) add(`tweak ${t} on ${b.id}`, { tweaks: [t], bg: b.id, key: longest[0], line: longest[1] });
  for (const c of CARD.steps) add(`crooked ${c}`, { crooked: [c], bg: 'paper', finish: 'ribbon' });
  add('everything crooked', { crooked: CARD.steps.slice(), bg: 'candy', pic: 'tree' });
  add('crooked line + pic + finish (line and sign-off straight)', { crooked: ['line', 'pic', 'finish'], bg: 'night', finish: 'lights', pic: 'team', key: 'funny/them', line: 1 });
  for (let n = 0; n <= 5; n++) add(`loot x${n}`, { loot: ['snowflake', 'invite', 'ribbon', 'star', 'cup'].slice(0, n), bg: 'night' });
  // Five loot: every chest and the derby's cup. With and without the dog, every bg, the worst cases.
  const FIVE = ['snowflake', 'invite', 'ribbon', 'star', 'cup'];
  for (const b of CARD.bg) for (const p of CARD.pic) add(`5 loot ${b.id} ${p.id}`, { loot: FIVE, bg: b.id, pic: p.id, key: longest[0], line: longest[1] });
  for (const b of CARD.bg) for (const p of CARD.pic) add(`5 loot + dog ${b.id} ${p.id}`, { loot: FIVE, tweaks: ['dog'], bg: b.id, pic: p.id, key: longest[0], line: longest[1] });
  add('5 loot + dog + legal, long name', { loot: FIVE, tweaks: ['dog', 'legal'], agency: 'The Very Long Name Agcy', key: longest[0], line: longest[1] });
  add('5 loot + crooked bg (tape)', { loot: FIVE, crooked: ['bg'], bg: 'night', finish: 'lights' });
  for (const p of CARD.pic) add(`WORST ${p.id}: all tweaks, all crooked, 5 loot, long name, longest line`, { tweaks: Object.keys(CARD.tweaks), crooked: CARD.steps.slice(), pic: p.id, bg: 'candy', agency: 'SUPERCALIFRAGILISTICEX', key: longest[0], line: longest[1], loot: FIVE });
  add('EXTREME 5 loot candy storm ribbon, all tweaks, all crooked, long name (dog climbs)', { tweaks: Object.keys(CARD.tweaks), crooked: CARD.steps.slice(), pic: 'storm', bg: 'candy', finish: 'ribbon', agency: 'The Very Long Name Agcy', key: 'funny/us', line: 2, loot: FIVE });
  add('no agency', { agency: null });
  add('long agency, spaces', { agency: 'The Very Long Name Agcy' });
  add('long agency, one word', { agency: 'SUPERCALIFRAGILISTICEX' });
  add('agency O\'Brien & Sons', { agency: "O'Brien & Sons", bg: 'paper' });
  add('agency Café Müller', { agency: 'Café Müller', bg: 'candy' });
  add('agency 東京デザイン', { agency: '東京デザイン', bg: 'night' });
  add('taste modern loud', { era: 'modern', volume: 'loud', bg: 'night' });
  add('taste modern loud paper', { era: 'modern', volume: 'loud', bg: 'paper', pic: 'tree' });
  add('taste nostalgic loud candy', { era: 'nostalgic', volume: 'loud', bg: 'candy', pic: 'storm' });
  add('party of 1', { party: ['ceo'] });
  add('party of 2', { party: ['ceo', 'suit'] });
  const all = Object.keys(CARD.tweaks);
  for (const p of CARD.pic) for (const b of CARD.bg) add(`ALL tweaks ${p.id} ${b.id}`, { tweaks: all, pic: p.id, bg: b.id, key: longest[0], line: longest[1], loot: ['snowflake', 'invite', 'ribbon', 'star'] });
  for (const p of CARD.pic) add(`WORST ${p.id}: all tweaks, all crooked, 4 loot, long name, longest line`, { tweaks: all, crooked: CARD.steps.slice(), pic: p.id, bg: 'candy', agency: 'SUPERCALIFRAGILISTICEX', key: longest[0], line: longest[1], loot: ['snowflake', 'invite', 'ribbon', 'star'] });
  add('WORST logo + long spaced name + longest line', { tweaks: ['logo'], agency: 'The Very Long Name Agcy', key: longest[0], line: longest[1], pic: 'storm' });
  add('EXTREME candy storm ribbon, all tweaks, all crooked, long name (dog climbs)', { tweaks: all, crooked: CARD.steps.slice(), pic: 'storm', bg: 'candy', finish: 'ribbon', agency: 'The Very Long Name Agcy', key: 'funny/us', line: 2, loot: ['snowflake', 'invite', 'ribbon', 'star'] });
  add('ribbon + legal + long name, storm (tucks under ribbon)', { tweaks: ['legal'], pic: 'storm', bg: 'night', finish: 'ribbon', agency: 'SUPERCALIFRAGILISTICEX', key: 'funny/us', line: 0 });
  add('ribbon + legal + long name, team', { tweaks: ['legal'], pic: 'team', bg: 'night', finish: 'ribbon', agency: 'The Very Long Name Agcy', key: 'funny/us', line: 2 });
  add('unsigned (Construction, boardroom)', { agency: null, bg: 'candy' });
  add('skipped signature (signs as the default)', { agency: COPY.card.fromDefault, bg: 'candy' });
  add('skipped signature + logo', { agency: COPY.card.fromDefault, tweaks: ['logo'], bg: 'night' });
  add('longest line on candy storm ribbon + legal (last-resort layout)', { tweaks: ['legal'], pic: 'storm', bg: 'candy', finish: 'ribbon', key: longest[0], line: longest[1], agency: COPY.card.fromDefault, loot: ['snowflake', 'invite', 'ribbon', 'star'] });
  add('WORST logo + dog + legal + spaced name', { tweaks: ['logo', 'dog', 'legal'], agency: 'The Very Long Name Agcy', key: longest[0], line: longest[1], pic: 'team', loot: ['snowflake', 'invite', 'ribbon', 'star'] });

  // problems found by the layout itself (overlaps, off the card, picture didn't fit)
  const problems = [];
  for (const s of S) {
    const { lay } = V.cardLayout(s.state);
    const p = LC.layoutProblems(lay);
    if (!lay.ok) p.push('did not fit at the preferred size (cfg ' + JSON.stringify(lay.cfg) + ')');
    s.cfg = lay.cfg; s.picScale = lay.pic ? lay.pic.scale : 0;
    if (p.length) problems.push(s.label + ': ' + p.join('; '));
  }

  // render them at 3x into a scrolling page
  document.body.innerHTML = '';
  document.documentElement.style.overflow = 'auto'; document.body.style.overflow = 'auto';
  document.body.style.cssText += ';height:auto;touch-action:auto;background:#3a3a46;';
  const wrap = document.createElement('div');
  wrap.id = 'gallery';
  wrap.style.cssText = 'display:grid;grid-template-columns:repeat(2, 492px);gap:18px 18px;padding:16px;font:12px monospace;color:#ddd;width:1040px';
  document.body.appendChild(wrap);
  S.forEach((s, i) => {
    const cell = document.createElement('div');
    const cv = document.createElement('canvas');
    cv.width = 480; cv.height = 336;
    cv.style.cssText = 'display:block;width:480px;height:336px;image-rendering:pixelated;border:6px solid #222';
    V.drawCardArt(cv.getContext('2d'), s.state, 0, 0, 3, 0);
    const cap = document.createElement('div');
    cap.textContent = `${i + 1}. ${s.label}  [pic x${s.picScale}, line ${s.cfg.line}, sign x${s.cfg.sign}]`;
    cell.appendChild(cv); cell.appendChild(cap); wrap.appendChild(cell);
  });
  // The sign-off must show: for every bg x finish x taste (and an unknown bg id), compare the card
  // with and without the sign-off at the letters' pixels.
  const contrast = [];
  let checked = 0;
  const sides = (a, b, w) => ({ [a]: w === a ? 1 : 0, [b]: w === b ? 1 : 0 });
  for (const bg of [...CARD.bg.map((b) => b.id), 'plain']) for (const fin of [...CARD.finish.map((f) => f.id), null])
  for (const tone of ['funny', 'sincere']) for (const about of ['us', 'them']) for (const era of ['nostalgic', 'modern']) for (const volume of ['loud', 'quiet'])
  for (const agency of [null, 'Acme West']) {
    const st = mk({ bg, finish: fin, agency, loot: ['snowflake', 'invite'] });
    st.taste = { tone: sides('funny', 'sincere', tone), about: sides('us', 'them', about), era: sides('nostalgic', 'modern', era), volume: sides('loud', 'quiet', volume) };
    const chk = V.signoffCheck(st);
    const label = `${bg}/${fin}/${tone}/${about}/${era}/${volume}/${agency}`;
    checked++;
    if (!chk.pixels.length) { contrast.push(label + ': no sign-off drawn'); continue; }
    const a = chk.full.getContext('2d').getImageData(0, 0, 160, 112).data, b = chk.bare.getContext('2d').getImageData(0, 0, 160, 112).data;
    let sum = 0, weak = 0;
    for (const [x, y] of chk.pixels) {
      const i = (y * 160 + x) * 4;
      const d = Math.hypot(a[i] - b[i], a[i + 1] - b[i + 1], a[i + 2] - b[i + 2]);
      sum += d; if (d < 60) weak++;
    }
    const mean = sum / chk.pixels.length;
    if (mean < 120 || weak / chk.pixels.length > 0.1) contrast.push(`${label}: letters too close to what's behind them (mean ${mean.toFixed(0)}, ${weak} weak pixels)`);
  }

  // The line and sign-off are always drawn straight: a card whose crooked list has 'line' is the
  // same picture, pixel for pixel, as the one without it (old links included).
  const straight = [];
  const px = (st) => { const cv = V.cardCanvas(st); return cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data; };
  for (const s of S) {
    const ck = s.state.card.crooked;
    if (!ck.includes('line') || s.state.card.line == null) continue;
    const bare = JSON.parse(JSON.stringify(s.state)); bare.card.crooked = ck.filter((c) => c !== 'line');
    const a = px(s.state), b = px(bare);
    let diff = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) diff++;
    straight.push([s.label, diff]);
  }

  // a 1x thumbnail from the helper, to prove it returns the canvas
  const thumb = V.cardCanvas(S[S.length - 1].state);
  return { count: S.length, problems, thumb: [thumb.width, thumb.height], contrast, checked, straight };
}
"""

with sync_playwright() as p:
    b = p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'])

    # ------------------------------------------------------------------ gallery
    gctx = b.new_context(viewport={'width': 1080, 'height': 900}, device_scale_factor=1)
    g = gctx.new_page()
    g.on('console', lambda m: errors.append('gallery console: ' + m.text) if m.type == 'error' else None)
    g.on('pageerror', lambda e: errors.append('gallery pageerror: ' + str(e)))
    g.goto(URL)
    g.wait_for_timeout(400)
    res = g.evaluate(GALLERY_JS)
    check(res['thumb'] == [160, 112], 'cardCanvas() gives the 160x112 canvas')
    st = res['straight']
    check(len(st) >= 3 and all(d == 0 for _, d in st), f"crooked 'line' draws the line and sign-off straight: {len(st)} cards identical to their straight twin {[x for x in st if x[1]]}")
    for c in res['contrast'][:10]:
        print('     contrast: ' + c)
    check(not res['contrast'], f"sign-off drawn and clearly visible on {res['checked']} bg x finish x taste x name cards")
    for pr in res['problems']:
        print('     layout: ' + pr)
    check(not res['problems'], f"{res['count']} gallery cards lay out with nothing overlapping or off the card")
    g.wait_for_timeout(200)
    # screenshot in chunks of 6 rows
    cells = g.evaluate("[...document.querySelectorAll('#gallery > div')].map(d => { const r = d.getBoundingClientRect(); return [r.top + scrollY, r.bottom + scrollY]; })")
    for f in os.listdir(SHOTS):
        if f.startswith('c-gallery-'): os.remove(os.path.join(SHOTS, f))
    per = 12
    for k in range(0, len(cells), per):
        top, bottom = cells[k][0] - 8, max(c[1] for c in cells[k:k + per]) + 8
        g.screenshot(path=os.path.join(SHOTS, f'c-gallery-{k // per + 1:02d}.png'), full_page=True,
                     clip={'x': 0, 'y': top, 'width': 1060, 'height': bottom - top})
    gctx.close()
    if ONLY == 'gallery':
        b.close()
        if server: server.shutdown()
        bad = [m for ok, m in checks if not ok]
        print('\nerrors:', errors or 'none')
        sys.exit(1 if bad or errors else 0)

    # ------------------------------------------------------------------ phones
    STATE = {
        'party': ['copywriter', 'artdirector', 'suit', 'ceo'], 'bench': ['strategist', 'technologist'],
        'taste': {'tone': {'funny': 0, 'sincere': 2}, 'era': {'nostalgic': 2, 'modern': 0}, 'volume': {'loud': 1, 'quiet': 0}, 'about': {'us': 0, 'them': 1}},
        'loot': ['snowflake', 'invite', 'star'],
        'cons': {'concept': True, 'construction': True, 'consensus': True},
        'card': {'bg': 'night', 'pic': 'team', 'line': 1, 'finish': 'lights', 'crooked': ['line'], 'tweaks': ['dog']},
    }
    RUN = {'perfects': 4, 'kept': 5, 'killed': 3, 'blocked': ['dog', 'logo']}
    START = """async ([st, received, run]) => {
      const game = __game.sceneObj.game;
      Object.assign(game.state, JSON.parse(JSON.stringify(st)));
      if (run !== undefined) game.run = run;
      const { CardScene } = await import('/js/cardscene.js');
      game.setScene(new CardScene(game, { received }));
      return true;
    }"""
    COPYJS = "(async () => (await import('/data/copy.js')).COPY.card)()"
    LC = "(async (args) => { const m = await import('/js/logic-card.js'); return m[args[0]](...args.slice(1)); })"
    # Every box on the shown screen (CSS px), from the scene's own layout and the DOM it put up.
    BOXES = """() => {
      const s = __game.sceneObj, L = __game.layout(), lay = s.shownLayout();
      const out = [{ what: 'card', x: L.viewX + 16 * L.S, y: L.viewY + 20 * L.S, w: 163 * L.S, h: 115 * L.S }];
      if (lay.run) out.push({ what: 'run', x: lay.run.x, y: lay.run.y, w: lay.run.w, h: lay.run.h });
      for (const k of ['share', 'save', 'again', 'make']) if (lay[k]) out.push({ what: k, ...lay[k] });
      if (lay.msg) out.push({ what: 'msg', x: lay.share.x, y: lay.msg.y, w: lay.share.w, h: 18 });
      const dom = (sel, what) => { for (const e of document.querySelectorAll(sel)) { const r = e.getBoundingClientRect(); out.push({ what, x: r.x, y: r.y, w: r.width, h: r.height, vis: getComputedStyle(e).visibility }); } };
      dom('.ahc-card-link', 'link'); dom('.ahc-foot', 'foot');
      return { boxes: out, H: innerHeight, W: innerWidth };
    }"""

    def no_overlaps(tag, res):
        bx, bad = res['boxes'], []
        for i in range(len(bx)):
            a = bx[i]
            if a['y'] < 0 or a['y'] + a['h'] > res['H'] + 0.5 or a['x'] < 0 or a['x'] + a['w'] > res['W'] + 0.5:
                bad.append(a['what'] + ' off screen')
            for j in range(i + 1, len(bx)):
                b2 = bx[j]
                if a['x'] < b2['x'] + b2['w'] and a['x'] + a['w'] > b2['x'] and a['y'] < b2['y'] + b2['h'] and a['y'] + a['h'] > b2['y']:
                    bad.append(f"{a['what']} overlaps {b2['what']}")
        check(not bad, f"{tag}: card, run strip, buttons, message, link and footer all on screen, nothing overlapping {bad or ''}")

    def phone(W, H, full):
        tag = f'{W}x{H}'
        pre = 'c-' if (W, H) == (390, 740) else f'c-{W}x{H}-'
        ctx = b.new_context(viewport={'width': W, 'height': H}, has_touch=True, is_mobile=True, device_scale_factor=2)
        ctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=URL.rstrip('/'))
        page = ctx.new_page()
        page.on('console', lambda m: errors.append(f'{tag} console: ' + m.text) if m.type == 'error' else None)
        page.on('pageerror', lambda e: errors.append(f'{tag} pageerror: ' + str(e)))
        cdp = ctx.new_cdp_session(page)
        ev = page.evaluate
        def touch(kind, x, y):
            pts = [] if kind == 'touchEnd' else [{'x': x, 'y': y, 'id': 1}]
            cdp.send('Input.dispatchTouchEvent', {'type': kind, 'touchPoints': pts})
        def tap(x, y):
            touch('touchStart', x, y); time.sleep(0.05); touch('touchEnd', x, y)
        def tap_rect(r):
            tap(r['x'] + r['w'] / 2, r['y'] + r['h'] / 2)
        def wait(cond_js, timeout=8):
            t0 = time.time()
            while time.time() - t0 < timeout:
                if ev(cond_js): return True
                time.sleep(0.05)
            return False
        def shot(name, named=None):
            page.screenshot(path=os.path.join(SHOTS, pre + name))
            if named and W == 390 and H == 740: page.screenshot(path=os.path.join(NAMED, named))
        def field_info():
            return ev("""(() => { const f = document.querySelector('.ahc-card-field'); if (!f) return null; const r = f.getBoundingClientRect();
              const cs = getComputedStyle(f), ph = getComputedStyle(f, '::placeholder'); const g = document.createElement('canvas').getContext('2d');
              g.font = `${ph.fontWeight} ${cs.fontSize} ${ph.fontFamily}`;
              return { x: r.x, y: r.y, w: r.width, h: r.height, ph: f.placeholder, max: f.maxLength, label: f.getAttribute('aria-label'),
                bg: cs.backgroundColor, bt: cs.borderTopWidth, bl: cs.borderLeftWidth, bb: cs.borderBottomWidth, color: cs.color, tt: cs.textTransform,
                inner: r.width - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight), phW: g.measureText(f.placeholder).width, fs: parseFloat(cs.fontSize), op: cs.opacity }; })()""")

        page.goto(URL)
        page.wait_for_timeout(500)
        ev('__game.debug.unlockAudio()')  # a player woke audio long before the card
        copy = ev(COPYJS)
        home = URL.rstrip('/') + '/'

        # ---- A. signing, then the maker's card with a run strip ----
        ev(START, [STATE, False, RUN])
        page.wait_for_timeout(80)
        if full:
            r0 = ev('__game.sceneObj.titleIn()')
            check(r0 < 1, f'the title comes back with a moment (titleIn {r0:.2f} just after the screen opens)')
        page.wait_for_timeout(700)
        check(ev('__game.scene') == 'card' and ev('__game.sceneObj.phase') == 'name', f'{tag}: card scene is up, signing')
        r = ev('__game.sceneObj.nameRects()')
        L = ev('__game.layout()')
        f = field_info()
        check(f is not None and f['ph'] == copy['fromHint'] and f['max'] == 28 and f['label'] == copy['fromLabel'], f'{tag}: the blank is a real <input>: ghost text, 28 characters, aria-label from COPY')
        check(f and f['bg'] in ('rgba(0, 0, 0, 0)', 'transparent') and f['bt'] == '0px' and f['bl'] == '0px' and f['bb'] == '0px' and f['tt'] == 'uppercase', f'{tag}: the input itself is see-through (its box is drawn under it), capitals ({f and [f["bg"], f["bt"], f["bb"]]})')
        tb = ev("(async () => { const M = await import('/js/menus.js'); const R = await import('/js/render.js'); const L = R.screen.L; return M.titleBlankLayout(R.screen.ctx, L.viewW - 32); })()")
        check(r['title']['px'] == tb['px'] and r['bar']['w'] == tb['barW'] and r['bar']['h'] == tb['barH'], f"{tag}: title and blank sized as the title screen's ({tb['px']}px, bar {tb['barW']}x{tb['barH']})")
        check(f['y'] >= r['title']['y'] + r['title']['h'] + 6, f"{tag}: the blank sits under the title, clear of it ({f['y']} vs {r['title']['y'] + r['title']['h']})")
        box = ev('__game.sceneObj.boxAt'); cur = ev('__game.sceneObj.cursorAt')
        check(box and abs(box['x'] - f['x']) <= 1 and abs(box['y'] - f['y']) <= 1 and abs(box['w'] - f['w']) <= 1 and abs(box['h'] - f['h']) <= 1 and not box['lit'], f'{tag}: the blank is drawn as a box, exactly where the input is ({box})')
        check(cur and box['x'] + 4 <= cur['x'] < f['x'] + f['w'] / 2 - f['phW'] / 2 and cur['y'] >= box['y'] + 2 and cur['y'] + cur['h'] <= box['y'] + box['h'] - 2 and cur['h'] >= 16, f'{tag}: a cursor stands at the start of the ghost text, inside the box ({cur})')
        check(f and f['phW'] <= f['inner'], f"{tag}: ghost text fits in the blank ({f and round(f['phW'])} <= {f and round(f['inner'])})")
        copy_title = ev("(async () => (await import('/data/copy.js')).COPY.title)()")
        check(' '.join(r['title']['lines']) == copy_title, f'{tag}: the title on the signing screen is COPY.title ({r["title"]["lines"]})')
        check(r['title']['y'] >= 44, f'{tag}: title clear of the speaker button')
        check(r['done']['y'] >= f['y'] + f['h'] and r['done']['y'] >= r['bar']['y'] + r['bar']['h'], f'{tag}: title, then the blank, then the button')
        check(r['done']['y'] + r['done']['h'] < H * 0.45, f'{tag}: blank and button in the top part (keyboard-safe)')
        check(r['done']['h'] >= 56 and f['h'] >= 44, f'{tag}: signing targets big enough')
        check(f['op'] == '1', f'{tag}: the blank has faded in')
        blinks = set()
        for _ in range(16):
            blinks.add(ev("__game.sceneObj.blankOn()")); time.sleep(0.09)
        check(blinks == {True, False}, f"{tag}: the empty blank's cursor blinks")
        shot('1-sign-empty.png', 'sign-empty.png')
        tap(f['x'] + f['w'] / 2, f['y'] + f['h'] / 2)
        page.wait_for_timeout(100)
        check(ev("document.activeElement && document.activeElement.className.includes('ahc-card-field')"), f'{tag}: tapping the blank focuses it (phone keyboard)')
        page.wait_for_timeout(80)
        check(ev('__game.sceneObj.boxAt.lit') and ev('__game.sceneObj.cursorAt') is None, f'{tag}: with the keyboard up the box lights and the real cursor takes over')
        check(ev("getComputedStyle(document.querySelector('.ahc-card-field'), '::placeholder').color") not in ('rgba(0, 0, 0, 0)', 'transparent'), f'{tag}: the ghost text stays up with the keyboard, until the first letter (Jason, 1 Dec)')
        shot('1a-sign-focused.png', 'sign-focused.png')
        # Android shrinks the page when the keyboard opens: the blank and the button stay visible.
        page.set_viewport_size({'width': W, 'height': int(H * 0.55)})
        page.wait_for_timeout(250)
        rk, fk = ev('__game.sceneObj.nameRects()'), field_info()
        check(fk['y'] + fk['h'] <= H * 0.55 and rk['done']['y'] + rk['done']['h'] <= H * 0.55, f'{tag}: with the keyboard open (page {int(H * 0.55)} tall) the blank and SEAL IT are still on screen')
        page.set_viewport_size({'width': W, 'height': H})
        page.wait_for_timeout(250)
        page.keyboard.type('Acme & Sons')
        page.wait_for_timeout(200)
        f2 = field_info()
        check(f2['fs'] >= 18, f'{tag}: a short name is typed big ({f2["fs"]}px)')
        check(ev("(() => { const f = document.querySelector('.ahc-card-field'); return f.scrollWidth <= f.clientWidth + 1; })()"), f'{tag}: the name shows whole in the blank')
        check(ev("__game.sceneObj.blankOn()"), f'{tag}: the bar stays lit once there is a name')
        rt2 = ev('__game.sceneObj.nameRects()')
        check(rt2['bar']['w'] > r['bar']['w'], f"{tag}: the bar stretches under the name ({r['bar']['w']} -> {rt2['bar']['w']})")
        ev("document.querySelector('.ahc-card-field').blur()")
        page.wait_for_timeout(150)
        shot('1b-sign-typed.png', 'sign-typed.png')
        # 28 characters fit too
        ev("(() => { const f = document.querySelector('.ahc-card-field'); f.value = ''; f.dispatchEvent(new Event('input')); })()")
        tap(f['x'] + f['w'] / 2, f['y'] + f['h'] / 2)
        page.keyboard.type('A Rather Long Agency Name Co and more')
        page.wait_for_timeout(150)
        check(ev("document.querySelector('.ahc-card-field').value") == 'A Rather Long Agency Name Co', f'{tag}: typing stops at 28')
        check(ev("(() => { const f = document.querySelector('.ahc-card-field'); return f.scrollWidth <= f.clientWidth + 1; })()"), f'{tag}: the whole 28-character name shows in the blank')
        ev("(() => { const f = document.querySelector('.ahc-card-field'); f.value = 'Acme & Sons'; f.dispatchEvent(new Event('input')); })()")
        page.keyboard.press('Enter')
        page.wait_for_timeout(50)
        check(ev("!document.querySelector('.ahc-card-field')"), f'{tag}: Enter seals it; the blank is gone')
        check(ev('__game.state.agency') == 'Acme & Sons', f'{tag}: the signature is in game.state')
        check(wait("__game.sceneObj.phase === 'shown'", 4), f'{tag}: card lands')
        check('card' in ev('[...__game.audio.layers]'), f'{tag}: bells unlocked when the card lands')
        page.wait_for_timeout(1000)
        lay = ev('__game.sceneObj.shownLayout()')
        want_run = ev(LC, ['runText', RUN])
        check(want_run == '4 perfects. 5 ideas kept, 3 killed. Blocked: the dog, the bigger holidays.', f'{tag}: run text from COPY.card.run')
        ns = (lay['run'] or {}).get('score', 0)
        strip, score = (lay['run']['lines'][:-ns], lay['run']['lines'][-ns:]) if lay['run'] and ns else ((lay['run'] or {}).get('lines', []), [])
        check(lay['run'] and ' '.join(strip) == want_run and 1 <= len(strip) <= 2, f"{tag}: run strip under the card, one or two lines ({lay['run'] and lay['run']['lines']})")
        want_score = ev("Promise.all([import('/js/logic-card.js')]).then(([m]) => m.scoreText(m.committeeScore(__game.state)))")
        check(want_score.startswith('Survived the Committee: ') and ' '.join(score) == want_score and len(score) == 1, f"{tag}: the score on its own line under the strip ({score})")
        check(lay['run'] and lay['run']['y'] < lay['share']['y'], f'{tag}: run strip above the buttons')
        has_save = True   # a floppy disk, no words
        btns = {k: lay[k] for k in (('share', 'save', 'again') if has_save else ('share', 'again'))}
        if has_save: check(lay['save']['y'] == lay['again']['y'] and lay['save']['x'] + lay['save']['w'] < lay['again']['x'] and lay['save']['w'] >= 56 and lay['again']['w'] > lay['save']['w'] * 2, f'{tag}: the disk and PLAY AGAIN share a row')
        else: check(lay.get('save') is None, f'{tag}: no save button until it has words')
        check(all(v['h'] >= 48 for v in btns.values()) and btns['share']['h'] >= 56, f'{tag}: buttons big enough ({[v["h"] for v in btns.values()]})')
        link_el = ev("(() => { const e = document.querySelector('.ahc-card-link'); if (!e) return null; const r = e.getBoundingClientRect(); return { v: e.value, vis: getComputedStyle(e).visibility, h: r.height, ro: e.readOnly }; })()")
        check(link_el and link_el['vis'] == 'visible' and link_el['ro'] and link_el['h'] >= 40, f'{tag}: link shown in a read-only field')
        check(link_el['v'].startswith(home + 'acme-sons?c=') and '#' not in link_el['v'], f"{tag}: the link says who it's from: {link_el['v'][:60]}...")
        rt = ev("(l) => import('/js/logic-card.js').then((m) => { const a = __game.fromLink(l), b = __game.state; return !!a && JSON.stringify(m.readCard(a)) === JSON.stringify(m.readCard(b)) && a.agency === b.agency && JSON.stringify(a.cons) === JSON.stringify(b.cons); })", link_el['v'])
        check(rt, f'{tag}: link decodes to the same card')
        check(len(link_el['v']) < len(home) + 90, f"{tag}: the link is short ({len(link_el['v'])} characters)")
        foot = ev("""() => [...document.querySelectorAll('.ahc-foot')].map((d) => ({ text: d.textContent, vis: getComputedStyle(d).visibility, fs: parseFloat(getComputedStyle(d).fontSize),
            links: [...d.querySelectorAll('a')].map((a) => { const r = a.getBoundingClientRect(); return { text: a.textContent, href: a.href, target: a.target, rel: a.rel, h: r.height, w: r.width, deco: getComputedStyle(a).textDecorationLine }; }) }))""")
        credit_text = ' '.join(p['text'] for p in copy['credit'])
        check(len(foot) == 2 and foot[0]['text'] == copy['madeBy'] and foot[1]['text'] == credit_text, f'{tag}: under the card: "{copy["madeBy"]}" then "{credit_text}"')
        check(all(x['vis'] == 'visible' for x in foot) and foot[1]['fs'] <= foot[0]['fs'], f'{tag}: footer visible, credit no bigger than the made-by line')
        made = foot[0]['links']
        check(len(made) == 1 and made[0]['href'] == home and made[0]['target'] in ('', '_self'), f"{tag}: made-by line links to the front, same tab ({made and made[0]['href']})")
        cl = foot[1]['links']
        want = [p for p in copy['credit'] if p.get('url')]
        check(len(cl) == len(want) and all(a['text'] == p['text'] and a['href'].rstrip('/') == p['url'].rstrip('/') and a['target'] == '_blank' and 'noopener' in a['rel'] for a, p in zip(cl, want)),
              f'{tag}: each credit word with a url is its own link, new tab, noopener')
        check(all(a['h'] >= 32 and a['deco'] == 'underline' for a in made + cl), f'{tag}: footer links 32px+ tall and underlined')
        check(not ev("!!document.querySelector('.ahc-sig')"), f'{tag}: a signed card has no link over its sign-off')
        no_overlaps(tag + ' maker', ev(BOXES))
        shot('4-reveal.png', 'card-maker.png')
        if not ev('!!navigator.share'):
            tap_rect(btns['share'])
            page.wait_for_timeout(400)
            check(ev('navigator.clipboard.readText().catch(e => "ERR " + e)') == link_el['v'], f'{tag}: SEND YOUR CARD copied the link')
            check(ev('__game.sceneObj.now - __game.sceneObj.copiedAt < 2.2') and ev('__game.sceneObj.shared') == 'clipboard', f'{tag}: "{copy["copied"]}" shown')
            no_overlaps(tag + ' link copied', ev(BOXES))
            shot('5-shared.png')
        # clipboard refused: the link gets selected, and the hint says what to do
        ev("() => { navigator.clipboard.writeText = () => Promise.reject(new Error('denied')); }")
        page.wait_for_timeout(2300)
        tap_rect(btns['share'])
        page.wait_for_timeout(300)
        sel = ev("(() => { const e = document.activeElement; return e && e.className === 'ahc-card-link' ? e.selectionEnd - e.selectionStart : -1; })()")
        check(sel == len(link_el['v']), f'{tag}: clipboard refused: link is selected')
        check(ev('__game.sceneObj.shared') == 'manual', f'{tag}: clipboard refused: "{copy["copyHint"]}" shown')
        shot('5b-share-refused.png')
        # Web Share: the sheet's title is the envelope sentence
        ev("() => { window.__sharedWith = null; navigator.share = (d) => { window.__sharedWith = d; return Promise.resolve(); }; }")
        tap_rect(btns['share'])
        page.wait_for_timeout(200)
        sw = ev('window.__sharedWith')
        check(sw and sw['title'] == 'Happy holidays from ACME & SONS' and sw['url'] == link_el['v'], f"{tag}: Web Share title is the envelope sentence ({sw and sw['title']})")
        if has_save:
            # save the card as a picture: the share sheet with a PNG in it on a phone, a plain download otherwise
            check(wait('!!__game.sceneObj.imageBlob', 3), f'{tag}: the picture is ready before anyone taps')
            ev("""() => { window.__savedWith = null; navigator.canShare = (d) => !!(d && d.files && d.files.length);
              navigator.share = async (d) => { const f = d.files[0]; const bm = await createImageBitmap(f); window.__savedWith = { name: f.name, type: f.type, w: bm.width, h: bm.height, url: d.url || null }; }; }""")
            coarse = ev("matchMedia('(pointer: coarse)').matches")
            if coarse:
                tap_rect(btns['save'])
                check(wait('!!window.__savedWith', 3), f'{tag}: SAVE opens the share sheet')
                sv = ev('window.__savedWith')
                check(sv and sv['name'] == 'happy-holidays-from-acme-sons.png' and sv['type'] == 'image/png' and (sv['w'], sv['h']) == (1280, 896) and sv['url'] is None, f'{tag}: the picture is the card alone, 1280x896 PNG, named for the sender ({sv})')
            ev("() => { navigator.canShare = () => false; }")
            with page.expect_download(timeout=5000) as dl:
                tap_rect(btns['save'])
            check(dl.value.suggested_filename == 'happy-holidays-from-acme-sons.png', f'{tag}: where the phone will not share a file, SAVE downloads it ({dl.value.suggested_filename})')
            check(ev("__game.scene") == 'card' and ev("__game.sceneObj.phase") == 'shown', f'{tag}: still on the card after saving')
        if full:
            tap_rect(btns['again'])
            page.wait_for_url(lambda u: u == home, timeout=5000)
            check(page.url == home, f'PLAY AGAIN goes to the front ({page.url})')

        # ---- B. skipped signature ----
        page.goto(URL); page.wait_for_timeout(400)
        st0 = json.loads(json.dumps(STATE)); st0['agency'] = None
        ev(START, [st0, False, {'perfects': 0, 'kept': 0, 'killed': 0, 'blocked': []}])
        page.wait_for_timeout(700)
        r = ev('__game.sceneObj.nameRects()')
        tap_rect(r['done'])
        check(wait("__game.sceneObj.phase === 'shown' && __game.sceneObj.buttonsUp()", 5), f'{tag}: skipped: card lands')
        check(ev('__game.state.agency') == copy['fromDefault'], f'{tag}: skipped: signed with the default name ({ev("__game.state.agency")})')
        check(ev(LC, ['signoffText', ev('__game.state.agency')]) == 'Happy holidays from ' + copy['fromDefault'].upper(), f'{tag}: skipped: the card reads Happy holidays from {copy["fromDefault"].upper()}')
        page.wait_for_timeout(500)
        lay = ev('__game.sceneObj.shownLayout()')
        check(lay['run'] and lay['run'].get('score') == len(lay['run']['lines']) == 1 and lay['run']['lines'][0].startswith('Survived the Committee: '), f"{tag}: nothing recorded: only the score ({lay['run'] and lay['run']['lines']})")
        k = ev("__game.sceneObj.link")
        check(k.startswith(home + 'jasondotcom?c='), f'{tag}: skipped: link goes to /jasondotcom')
        sig = ev("""(() => { const a = document.querySelector('.ahc-sig'); if (!a) return null; const r = a.getBoundingClientRect();
            return { href: a.href, target: a.target, rel: a.rel, label: a.getAttribute('aria-label'), x: r.x, y: r.y, w: r.width, h: r.height }; })()""")
        box = ev("(async () => { const V = await import('/js/cardview.js'); return V.signoffBox(__game.state); })()")
        Lc = ev('__game.layout()')
        if sig and box:
            sx, sy = Lc['viewX'] + (16 + box['x']) * Lc['S'], Lc['viewY'] + (20 + box['y']) * Lc['S']
            covers_it = sig['x'] <= sx and sig['y'] <= sy and sig['x'] + sig['w'] >= sx + box['w'] * Lc['S'] and sig['y'] + sig['h'] >= sy + box['h'] * Lc['S']
        else: covers_it = False
        check(sig and sig['href'].rstrip('/') == copy['fromDefaultUrl'].rstrip('/') and sig['target'] == '_blank' and 'noopener' in sig['rel'] and sig['h'] >= 32,
              f'{tag}: skipped: the sign-off is a link to {copy["fromDefaultUrl"]} (new tab, 32px+)')
        check(covers_it, f'{tag}: skipped: the link sits over the sign-off on the card')
        check(sig and sig['y'] + sig['h'] <= Lc['viewY'] + (20 + 112) * Lc['S'] + 8, f'{tag}: skipped: the link stays on the card')
        no_overlaps(tag + ' skipped', ev(BOXES))
        shot('4s-skipped.png', 'card-skipped.png')

        # signing again with the default already set: the blank is not prefilled with it
        ev(START, [dict(st0, agency=copy['fromDefault']), False])
        page.wait_for_timeout(300)
        check(ev("document.querySelector('.ahc-card-field').value") == '', f'{tag}: the default name is never prefilled in the blank')

        # ---- B2. an old link with no name: unsigned card, envelope falls back to the default ----
        st_old = json.loads(json.dumps(STATE)); st_old['agency'] = None
        old_link = ev(LC, ['shareUrl', URL.rstrip('/'), '/', st_old])
        check(old_link.startswith(home + 'jasondotcom?c='), f'{tag}: no name: link goes to /jasondotcom')
        page.goto('about:blank'); page.goto(old_link); page.wait_for_timeout(600)
        check(ev('__game.state.agency') is None and ev("__game.sceneObj.phase") == 'envelope', f'{tag}: old link opens on the envelope, unsigned')
        check(ev(LC, ['envelopeText', None]) == 'Happy holidays from ' + copy['fromDefault'].upper(), f'{tag}: old link: the envelope names the default, never ends on "from"')
        tap(W / 2, 200)
        check(wait("__game.sceneObj.phase === 'shown' && __game.sceneObj.buttonsUp()", 5), f'{tag}: old link: card comes out')
        page.wait_for_timeout(600)
        check(ev(LC, ['signoffText', None]) == 'Happy holidays' and not ev("!!document.querySelector('.ahc-sig')"), f'{tag}: unsigned card reads "Happy holidays", no link over it')
        shot('8u-unsigned.png', 'card-unsigned.png')

        # ---- C. received, on the test address, with a 28-character name ----
        st = json.loads(json.dumps(STATE)); st['agency'] = 'A Rather Long Agency Name Co'
        link = ev(LC, ['shareUrl', URL.rstrip('/'), '/test', st])
        check(link.startswith(URL.rstrip('/') + '/test/a-rather-long-agency-name-co?c='), f'{tag}: test-address link: {link[:70]}...')
        page.goto('about:blank')
        page.goto(link)
        page.wait_for_timeout(700)
        check(ev('__game.scene') == 'card' and ev('__game.sceneObj.received') and ev("__game.sceneObj.phase") == 'envelope', f'{tag}: /test/<slug> link opens on the envelope')
        check(ev('__game.state.agency') == 'A Rather Long Agency Name Co', f'{tag}: with the sender state')
        check(ev('__game.sceneObj.basePath()') == '/test', f'{tag}: the scene knows it is on /test')
        env = ev("""(async () => { const R = await import('/js/render.js'); const LC = await import('/js/logic-card.js'); const L = R.screen.L, ctx = R.screen.ctx;
            const p = LC.envelopeParts(__game.state.agency); const f = R.fitText(ctx, p.name, L.panelW - 40, 64, 26, 16, 1.2, 2);
            ctx.font = R.font(f.px); return { lead: p.lead, lines: f.lines, px: f.px, widest: Math.max(...f.lines.map((l) => ctx.measureText(l).width)), room: L.panelW - 40, text: LC.envelopeText(__game.state.agency) }; })()""")
        check(env['text'] == 'Happy holidays from A RATHER LONG AGENCY NAME CO', f"{tag}: envelope reads \"{env['text']}\"")
        check(env['widest'] <= env['room'] and len(env['lines']) <= 2 and ' '.join(env['lines']) == 'A RATHER LONG AGENCY NAME CO', f"{tag}: the 28-character name fits on the envelope ({env['lines']} at {env['px']}px)")
        wait("Math.floor(__game.sceneObj.now * 1.6) % 2 === 0", 2)   # "tap to open" blinks: catch it on
        shot('6-received-envelope.png', 'envelope.png')
        ev("__game.audio.layers.clear()")
        tap(W / 2, 200)
        check(wait("__game.sceneObj.phase === 'shown'", 4), f'{tag}: received: card comes out')
        layers = ev('[...__game.audio.layers]')
        order = ev("(async () => (await import('/data/song.js')).SONG.layerOrder)()")
        check(all(l in layers for l in order), f'{tag}: received: all earned layers play ({layers})')
        check(ev("!document.querySelector('.ahc-card-link')"), f'{tag}: received: no link field, just the one button')
        page.wait_for_timeout(900)
        lay = ev('__game.sceneObj.shownLayout()')
        check(lay['run'] and lay['run'].get('score') == len(lay['run']['lines']) and lay['run']['lines'][0].startswith('Survived the Committee: ') and lay['run']['y'] < lay['make']['y'], f"{tag}: received: no run strip, but the score is there above the button ({lay['run'] and lay['run']['lines']})")
        foot = ev("[...document.querySelectorAll('.ahc-foot')].map((d) => ({ text: d.textContent, vis: getComputedStyle(d).visibility, href: (d.querySelector('a') || {}).href }))")
        check(len(foot) == 2 and foot[0]['vis'] == 'visible' and foot[0]['href'] == URL.rstrip('/') + '/test', f'{tag}: received: footer under the card, made-by goes to /test')
        no_overlaps(tag + ' received', ev(BOXES))
        shot('8-received-shown.png', 'card-received.png')
        check(lay['make']['h'] >= 56, f'{tag}: MAKE YOUR OWN big enough')
        if full:
            tap_rect(lay['make'])
            page.wait_for_url(lambda u: '#' not in u, timeout=5000)
            check(page.url == URL.rstrip('/') + '/test', f'MAKE YOUR OWN goes to the front of the test address ({page.url})')
            # a sender who lost Consensus: that layer stays out
            page.goto(URL); page.wait_for_timeout(400)
            st2 = json.loads(json.dumps(STATE)); st2['cons']['consensus'] = False
            ev("__game.audio.layers.clear()")
            ev(START, [st2, True]); page.wait_for_timeout(300)
            tap(W / 2, 200)
            wait("__game.sceneObj.phase === 'shown'", 4)
            layers = ev('[...__game.audio.layers]')
            check('consensus' not in layers and 'card' in layers and 'concept' in layers, f'received, Consensus lost: layer left out ({layers})')
            # the test-only ?run= seed, with nothing recorded
            page.goto(URL + '?run=2,0,1,pop'); page.wait_for_timeout(400)
            ev(START, [STATE, False])
            page.wait_for_timeout(100)
            check(ev('__game.run') == {'perfects': 2, 'kept': 0, 'killed': 1, 'blocked': ['pop']}, '?run= seeds game.run when nothing was recorded')
        ctx.close()

    for f in os.listdir(SHOTS):
        if f.startswith('c-') and not f.startswith('c-gallery-'): os.remove(os.path.join(SHOTS, f))
    phone(390, 740, True)
    phone(390, 664, False)
    phone(375, 667, False)
    phone(360, 640, False)

    # ------------------------------------------------------------------ desktop keyboard
    dctx = b.new_context(viewport={'width': 1280, 'height': 800}, device_scale_factor=1)
    dctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=URL.rstrip('/'))
    d = dctx.new_page()
    d.on('pageerror', lambda e: errors.append('desktop pageerror: ' + str(e)))
    d.on('console', lambda m: errors.append('desktop console: ' + m.text) if m.type == 'error' else None)
    d.goto(URL); d.wait_for_timeout(400)
    d.evaluate(START, [STATE, False, RUN]); d.wait_for_timeout(700)
    check(d.evaluate("document.activeElement && document.activeElement.className.includes('ahc-card-field')"), 'desktop: the blank is focused, ready to type')
    d.keyboard.type('Acme')
    d.keyboard.press('Tab')
    check(d.evaluate('__game.sceneObj.focus') == 1 and d.evaluate("!document.activeElement.className.includes('ahc-card-field')"), 'tab moves focus to the button')
    d.keyboard.press('Tab')
    check(d.evaluate("document.activeElement.className.includes('ahc-card-field')"), 'tab comes back to the blank')
    d.screenshot(path=os.path.join(SHOTS, 'c-9-desktop-name.png'))
    d.keyboard.press('Enter')
    check(d.evaluate('__game.state.agency') == 'Acme', 'enter signs the card')
    d.wait_for_function("__game.sceneObj.phase === 'shown' && __game.sceneObj.buttonsUp()", timeout=15000)
    d.keyboard.press('ArrowRight')
    d_save = d.evaluate('__game.sceneObj.focusables()[1]') == 'save'
    if d_save:
        check(d.evaluate('__game.sceneObj.focus') == 1, 'right moves focus to the save button')
        with d.expect_download(timeout=5000) as ddl:
            d.keyboard.press('Enter')
        check(ddl.value.suggested_filename == 'happy-holidays-from-acme.png', f'desktop: enter on it downloads the picture ({ddl.value.suggested_filename})')
        d.keyboard.press('ArrowRight')
    check(d.evaluate("__game.sceneObj.focusables()[__game.sceneObj.focus]") == 'again', 'right moves focus to PLAY AGAIN')
    d.keyboard.press('ArrowRight')
    check(d.evaluate("document.activeElement && document.activeElement.textContent") == d.evaluate(COPYJS)['madeBy'], 'right again reaches the made-by link')
    for _ in range(3 if d_save else 2): d.keyboard.press('ArrowLeft')
    d.keyboard.press('Enter')
    d.wait_for_timeout(300)
    check(d.evaluate('navigator.clipboard.readText()') == d.evaluate('__game.sceneObj.link'), 'enter on SEND YOUR CARD copies the link')
    d.screenshot(path=os.path.join(SHOTS, 'c-9b-desktop-reveal.png'))
    dctx.close()

    # ------------------------------------------------------------------ reduced motion
    rctx = b.new_context(viewport={'width': 390, 'height': 740}, has_touch=True, is_mobile=True, device_scale_factor=2, reduced_motion='reduce')
    rp = rctx.new_page()
    rp.on('pageerror', lambda e: errors.append('rm pageerror: ' + str(e)))
    rp.goto(URL); rp.wait_for_timeout(400)
    rp.evaluate(START, [STATE, False]); rp.wait_for_timeout(60)
    check(rp.evaluate('__game.sceneObj.titleIn()') == 1, 'reduced motion: the title is simply there')
    rp.evaluate(START, [STATE, True]); rp.wait_for_timeout(300)
    rp.evaluate('__game.sceneObj.open()'); rp.wait_for_timeout(100)
    check(rp.evaluate("__game.sceneObj.phase") == 'shown', 'reduced motion: the card is simply there')
    rctx.close()

    # ------------------------------------------------------------------ link previews
    # What Slack, iMessage and email are given. A preview bot fetches the link (never the part
    # after a #), reads the tags, then fetches the picture. So: fetch as a bot, and compare the
    # picture with the card the same link draws in the browser.
    BOT = 'facebookexternalhit/1.1 (+http://www.facebook.com/externalhit_uatext.php)'
    DESC = 'The holiday card RPG nobody asked for. Pick your team, survive the Committee, and send the card you played.'
    def fetch(url):
        req = urllib.request.Request(url.split('#', 1)[0], headers={'User-Agent': BOT})
        with urllib.request.urlopen(req, timeout=30) as r:
            return r.status, r.headers.get('Content-Type', ''), r.read()
    def tag_of(html, attr, name):
        m = re.search(r'<meta\s+%s="%s"\s+content="([^"]*)"' % (attr, re.escape(name)), html)
        return m.group(1).replace('&quot;', '"').replace('&lt;', '<').replace('&gt;', '>').replace('&amp;', '&') if m else None
    def read_png(buf):
        assert buf[:8] == b'\x89PNG\r\n\x1a\n'
        at, w, h, ch, idat = 8, 0, 0, 3, b''
        while at < len(buf):
            n, kind = struct.unpack('>I4s', buf[at:at + 8]); body = buf[at + 8:at + 8 + n]
            if kind == b'IHDR': w, h = struct.unpack('>II', body[:8]); ch = 4 if body[9] == 6 else 3
            if kind == b'IDAT': idat += body
            at += 12 + n
        raw, row = zlib.decompress(idat), w * ch
        return w, h, ch, [raw[y * (row + 1) + 1:(y + 1) * (row + 1)] for y in range(h)]
    CARD_PX = """async () => {
      const V = await import('/js/cardview.js');
      const cv = V.cardCanvas(__game.state);
      return { w: cv.width, h: cv.height, d: Array.from(cv.getContext('2d').getImageData(0, 0, cv.width, cv.height).data) };
    }"""
    pctx = b.new_context(viewport={'width': 390, 'height': 740}, has_touch=True, is_mobile=True, device_scale_factor=2)
    pp = pctx.new_page()
    pp.on('pageerror', lambda e: errors.append('preview pageerror: ' + str(e)))
    pp.on('console', lambda m: errors.append('preview console: ' + m.text) if m.type == 'error' else None)
    pp.goto(URL); pp.wait_for_timeout(400)
    base = URL.rstrip('/')
    general_title = tag_of(fetch(base + '/test')[2].decode(), 'property', 'og:title')

    def preview(tag, st, want_title, slug):
        link = pp.evaluate(LC, ['shareUrl', base, '/test', st])
        check(link.startswith(f'{base}/test/{slug}?c=') and '#' not in link, f'preview {tag}: the link is /test/{slug}?c=CODE')
        status, ctype, body = fetch(link)
        html = body.decode()
        check(status == 200 and 'text/html' in ctype, f'preview {tag}: the link answers a bot with the page ({status})')
        check(tag_of(html, 'property', 'og:title') == want_title and tag_of(html, 'name', 'twitter:title') == want_title, f"preview {tag}: title is \"{want_title}\" ({tag_of(html, 'property', 'og:title')})")
        check(tag_of(html, 'property', 'og:description') == DESC and tag_of(html, 'name', 'twitter:card') == 'summary_large_image', f'preview {tag}: description and large-image card as approved')
        img = tag_of(html, 'property', 'og:image')
        check(img and img.startswith(base + '/api/card-image?c=') and img == tag_of(html, 'name', 'twitter:image'), f'preview {tag}: the picture address is absolute and is this card')
        istatus, itype, ibody = fetch(img)
        w, h, ch, rows = read_png(ibody)
        check(istatus == 200 and itype == 'image/png' and (w, h) == (1200, 630), f'preview {tag}: the picture is a 1200x630 PNG ({istatus} {itype} {w}x{h})')
        # the same link in a browser: the card it shows is the card in the picture, pixel for pixel
        pp.goto('about:blank'); pp.goto(link); pp.wait_for_timeout(700)
        check(pp.evaluate('__game.scene') == 'card' and pp.evaluate('__game.sceneObj.received') and pp.evaluate('__game.sceneObj.phase') == 'envelope', f'preview {tag}: the link opens on the envelope')
        check(pp.evaluate('__game.state.agency') == st.get('agency') and pp.evaluate('JSON.stringify(__game.state.card)') == json.dumps(st['card'], separators=(',', ':')), f'preview {tag}: the link opens this card')
        check(pp.evaluate(LC, ['envelopeText', st.get('agency')]) == want_title, f'preview {tag}: the title is the line on the envelope')
        cpx = pp.evaluate(CARD_PX)
        ox, oy, off, worst = (1200 - cpx['w'] * 5) // 2, (630 - cpx['h'] * 5) // 2, 0, 0
        for y in range(cpx['h']):
            for x in range(cpx['w']):
                i = (y * cpx['w'] + x) * 4
                for (dx, dy) in ((0, 0), (4, 4)):
                    o = (ox + x * 5 + dx) * ch
                    d = max(abs(rows[oy + y * 5 + dy][o + k] - cpx['d'][i + k]) for k in range(3))
                    worst = max(worst, d)
                    if d > 2: off += 1
        check(cpx['w'] == 160 and cpx['h'] == 112 and off == 0, f'preview {tag}: the picture is the card the link shows, at 5x ({off} pixels off, worst difference {worst}/255)')
        with open(os.path.join(SHOTS, f'c-preview-{tag}.png'), 'wb') as f: f.write(ibody)
        return link

    st_signed = dict(json.loads(json.dumps(STATE)), agency='Acme & Sons')
    signed_link = preview('signed', st_signed, 'Happy holidays from ACME & SONS', 'acme-sons')
    copy_card = pp.evaluate(COPYJS)
    st_skip = dict(json.loads(json.dumps(STATE)), agency=copy_card['fromDefault'])
    st_skip['card'] = dict(st_skip['card'], bg='city', pic='ginger', finish='gold')
    preview('skipped', st_skip, 'Happy holidays from JASONDOTCOM.COM', 'jasondotcom')

    # an old link: the code after a #. It still opens the card; a bot never sees the code, so it gets the general preview.
    old = signed_link.replace('?c=', '#c=')
    check(old != signed_link and '#c=' in old and '?' not in old, f'preview old: an old link looks like {old[:48]}...')
    status, ctype, body = fetch(old)
    html = body.decode()
    check(status == 200 and tag_of(html, 'property', 'og:title') == general_title == 'Happy Holidays From', f"preview old: a bot is given the general title ({tag_of(html, 'property', 'og:title')})")
    gimg = tag_of(html, 'property', 'og:image')
    check(gimg and gimg.endswith('/preview.png?v=3') and tag_of(html, 'property', 'og:description') == DESC, f'preview old: the general picture and description ({gimg})')
    gs, gt, gb = fetch(base + '/preview.png')
    check(gs == 200 and gt == 'image/png' and read_png(gb)[:2] == (1200, 630), f'preview old: the general picture is there, 1200x630 ({gs} {gt})')
    pp.goto('about:blank'); pp.goto(old); pp.wait_for_timeout(700)
    check(pp.evaluate('__game.scene') == 'card' and pp.evaluate('__game.sceneObj.received') and pp.evaluate('__game.sceneObj.phase') == 'envelope', 'preview old: the old link still opens on the envelope')
    check(pp.evaluate('__game.state.agency') == 'Acme & Sons' and pp.evaluate('JSON.stringify(__game.state.card)') == json.dumps(st_signed['card'], separators=(',', ':')), 'preview old: the old link still opens the same card')
    # anything that isn't a card never breaks the page or the picture
    status, ctype, body = fetch(base + '/test/acme?c=not-a-card')
    check(status == 200 and tag_of(body.decode(), 'property', 'og:title') == 'Happy Holidays From', 'preview: a link with a bad code is still the game page, general preview')
    bs, bt, bb = fetch(base + '/api/card-image?c=not-a-card')
    check(bs == 200 and bt == 'image/png' and bb == gb, 'preview: a bad code gets the general picture')
    pctx.close()
    b.close()

if server: server.shutdown()
bad = [m for ok, m in checks if not ok]
print(f'\n{len(checks) - len(bad)}/{len(checks)} checks passed')
print('errors:', errors or 'none')
sys.exit(1 if bad or errors else 0)
