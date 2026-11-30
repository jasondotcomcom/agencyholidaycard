# The card: a gallery of cards for many states, then the card scene at phone size
# (name -> reveal -> share -> play again) and the received flow (envelope -> open -> make your own).
# Run from the repo root:   python3 tools/e2e-card.py           (serves public/ on :8767 if nothing is there)
#                           python3 tools/e2e-card.py gallery   (gallery only)
import json, os, socket, subprocess, sys, time
from playwright.sync_api import sync_playwright

PORT = 8767
URL = os.environ.get('AHC_URL', f'http://localhost:{PORT}/')
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
SHOTS = os.path.join(ROOT, 'shots')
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

server = None
if not serving():
    server = subprocess.Popen([sys.executable, '-m', 'http.server', str(PORT)], cwd=os.path.join(ROOT, 'public'),
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    for _ in range(50):
        if serving(): break
        time.sleep(0.1)

# ---- the states for the gallery (built in the page, from the data) ----------------------
GALLERY_JS = r"""
async () => {
  const { CARD } = await import('/data/card.js');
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
  for (let n = 0; n <= 4; n++) add(`loot x${n}`, { loot: ['snowflake', 'invite', 'ribbon', 'star'].slice(0, n), bg: 'night' });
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

  // a 1x thumbnail from the helper, to prove it returns the canvas
  const thumb = V.cardCanvas(S[S.length - 1].state);
  return { count: S.length, problems, thumb: [thumb.width, thumb.height], contrast, checked };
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
        if server: server.terminate()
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
    START = """async ([st, received]) => {
      const game = __game.sceneObj.game;
      Object.assign(game.state, JSON.parse(JSON.stringify(st)));
      const { CardScene } = await import('/js/cardscene.js');
      game.setScene(new CardScene(game, { received }));
      return true;
    }"""
    COPYJS = "(async () => (await import('/data/copy.js')).COPY.card)()"

    def phone(W, H, full):
        tag = f'{W}x{H}'
        pre = 'c-' if W == 390 else f'c-{W}-'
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
        def shot(name):
            page.screenshot(path=os.path.join(SHOTS, pre + name))
        copy = ev(COPYJS) if False else None

        # ---- A. in-game finale ----
        page.goto(URL)
        page.wait_for_timeout(500)
        ev('__game.debug.unlockAudio()')  # a player woke audio long before the card
        copy = ev(COPYJS)
        ev(START, [STATE, False])
        page.wait_for_timeout(500)
        check(ev('__game.scene') == 'card', f'{tag}: card scene is up')
        r = ev('__game.sceneObj.nameRects()')
        L = ev('__game.layout()')
        field = ev("""(() => { const f = document.querySelector('.ahc-card-field'); if (!f) return null; const r = f.getBoundingClientRect();
            const cs = getComputedStyle(f, '::placeholder'); const g = document.createElement('canvas').getContext('2d');
            g.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
            return { x: r.x, y: r.y, w: r.width, h: r.height, ph: f.placeholder, max: f.maxLength, inner: f.clientWidth - parseFloat(getComputedStyle(f).paddingLeft) - parseFloat(getComputedStyle(f).paddingRight), phW: g.measureText(f.placeholder).width }; })()""")
        check(field is not None and field['ph'] == copy['agencyHint'] and field['max'] == 28, f'{tag}: real <input>, hint from COPY, 28 characters')
        check(field and field['phW'] <= field['inner'], f"{tag}: hint fits in the field ({field and round(field['phW'])} <= {field and round(field['inner'])})")
        check(field and field['y'] + field['h'] < H / 2 and r['done']['y'] + r['done']['h'] < H / 2, f'{tag}: field and button in the top half (keyboard-safe)')
        spk = {'x': L['viewX'] + L['viewW'] - 32, 'y': L['viewY'], 'w': 32, 'h': 34}
        pr = r['prompt']
        check(pr['y'] >= spk['y'] + spk['h'] or pr['x'] + pr['w'] <= spk['x'], f'{tag}: prompt clear of the speaker button')
        check(r['done']['h'] >= 56 and field['h'] >= 44, f'{tag}: name screen targets big enough')
        shot('1-name.png')
        tap(field['x'] + field['w'] / 2, field['y'] + field['h'] / 2)
        page.keyboard.type("A Rather Long Agency Name Co and more")
        page.wait_for_timeout(200)
        check(ev("document.querySelector('.ahc-card-field').value") == 'A Rather Long Agency Name Co', f'{tag}: typing stops at 28')
        check(ev("(() => { const f = document.querySelector('.ahc-card-field'); return f.scrollWidth <= f.clientWidth + 1; })()"), f'{tag}: the whole 28-character name shows in the field')
        shot('1b-name-typed.png')
        tap_rect(r['done'])
        page.wait_for_timeout(50)
        check(ev("!document.querySelector('.ahc-card-field')"), f'{tag}: field is gone after SEAL IT')
        check(ev('__game.state.agency') == 'A Rather Long Agency Name Co', f'{tag}: agency is in game.state, uncut')
        page.wait_for_timeout(600)
        if full: shot('2-rising.png')
        check(wait("__game.sceneObj.phase === 'shown'", 4), f'{tag}: card lands')
        check('card' in ev('[...__game.audio.layers]'), f'{tag}: bells unlocked when the card lands')
        if full:
            check(any(s['id'] == 'unlock' for s in ev('__game.audio.stats.stingers')), 'unlock stinger played')
            check(ev('__game.audio.mode') == 'walk', 'song in walk mode')
            page.wait_for_timeout(150); shot('3-landed.png')
        page.wait_for_timeout(900)
        shot('4-reveal.png')
        btns = ev('__game.sceneObj.panelButtons()')
        check(all(v['h'] >= 56 for v in btns.values()), f'{tag}: every button at least 56 tall')
        check(all(v['y'] + v['h'] <= H for v in btns.values()), f'{tag}: buttons on screen')
        link_el = ev("(() => { const e = document.querySelector('.ahc-card-link'); if (!e) return null; const r = e.getBoundingClientRect(); return { v: e.value, vis: getComputedStyle(e).visibility, bottom: r.bottom, top: r.top, h: r.height, ro: e.readOnly }; })()")
        check(link_el and link_el['vis'] == 'visible' and link_el['ro'], f'{tag}: link shown in a read-only field')
        check(link_el and link_el['bottom'] <= H and link_el['h'] >= 44, f'{tag}: link field on screen, no scroll, 44+ tall to tap and long-press')
        check(link_el and link_el['top'] >= btns['again']['y'] + btns['again']['h'], f'{tag}: link field below the buttons')
        rt = ev("(l) => { const s = __game.fromLink(l); return JSON.stringify(s) === JSON.stringify(__game.state); }", link_el['v'])
        check(rt and link_el['v'].startswith(URL) and '#c=' in link_el['v'], f'{tag}: shared link = page + #c=, decodes to the same state')
        if not ev('!!navigator.share'):
            tap_rect(btns['share'])
            page.wait_for_timeout(400)
            check(ev('navigator.clipboard.readText().catch(e => "ERR " + e)') == link_el['v'], f'{tag}: SEND YOUR CARD copied the link')
            check(ev('__game.sceneObj.now - __game.sceneObj.copiedAt < 2.2') and ev('__game.sceneObj.shared') == 'clipboard', f'{tag}: "{copy["copied"]}" shown')
            shot('5-shared.png')
        if full:
            page.wait_for_timeout(2600)
            check(ev('__game.sceneObj.now - __game.sceneObj.copiedAt > 2.2'), '"Link copied" goes away')
        # clipboard refused: the link gets selected, and the hint says what to do
        ev("() => { navigator.clipboard.writeText = () => Promise.reject(new Error('denied')); }")
        tap_rect(btns['share'])
        page.wait_for_timeout(300)
        sel = ev("(() => { const e = document.activeElement; return e && e.className === 'ahc-card-link' ? e.selectionEnd - e.selectionStart : -1; })()")
        check(sel == len(link_el['v']), f'{tag}: clipboard refused: link is selected')
        check(ev('__game.sceneObj.shared') == 'manual', f'{tag}: clipboard refused: "{copy["copyHint"]}" shown')
        shot('5b-share-refused.png')
        if full:
            tap_rect(btns['again'])
            page.wait_for_url(lambda u: u.rstrip('/') == URL.rstrip('/'), timeout=5000)
            check('#' not in page.url, 'PLAY AGAIN reloads without the hash')

        # ---- B. received ----
        link = link_el['v']
        page.goto('about:blank')
        page.goto(link)
        page.wait_for_timeout(600)
        check(ev('__game.scene') == 'card' and ev('__game.sceneObj.received') and ev("__game.sceneObj.phase") == 'envelope', f'{tag}: link opens on the envelope')
        check(ev('__game.state.agency') == 'A Rather Long Agency Name Co', f'{tag}: with the sender state')
        shot('6-received-envelope.png')
        ev("__game.audio.layers.clear()")
        tap(W / 2, 200)
        page.wait_for_timeout(700)
        if full: shot('7-received-opening.png')
        check(wait("__game.sceneObj.phase === 'shown'", 4), f'{tag}: received: card comes out')
        layers = ev('[...__game.audio.layers]')
        order = ev("(async () => (await import('/data/song.js')).SONG.layerOrder)()")
        check(all(l in layers for l in order), f'{tag}: received: all earned layers play ({layers})')
        check(ev("!document.querySelector('.ahc-card-link')"), f'{tag}: received: no link field, just the one button')
        page.wait_for_timeout(900)
        shot('8-received-shown.png')
        b2 = ev('__game.sceneObj.panelButtons()')
        check(b2['make']['h'] >= 56, f'{tag}: MAKE YOUR OWN big enough')
        if full:
            tap_rect(b2['make'])
            page.wait_for_url(lambda u: '#' not in u, timeout=5000)
            check('#' not in page.url, 'MAKE YOUR OWN loads without the hash')
            # a sender who lost Consensus: that layer stays out
            page.goto(URL); page.wait_for_timeout(400)
            st2 = json.loads(json.dumps(STATE)); st2['cons']['consensus'] = False
            ev("__game.audio.layers.clear()")
            ev(START, [st2, True]); page.wait_for_timeout(300)
            tap(W / 2, 200)
            wait("__game.sceneObj.phase === 'shown'", 4)
            layers = ev('[...__game.audio.layers]')
            check('consensus' not in layers and 'card' in layers and 'concept' in layers, f'received, Consensus lost: layer left out ({layers})')
        ctx.close()

    for f in os.listdir(SHOTS):
        if f.startswith('c-') and not f.startswith('c-gallery-'): os.remove(os.path.join(SHOTS, f))
    phone(390, 740, True)
    phone(375, 667, False)
    phone(360, 640, False)

    # ------------------------------------------------------------------ desktop keyboard
    dctx = b.new_context(viewport={'width': 1280, 'height': 800}, device_scale_factor=1)
    dctx.grant_permissions(['clipboard-read', 'clipboard-write'], origin=URL.rstrip('/'))
    d = dctx.new_page()
    d.on('pageerror', lambda e: errors.append('desktop pageerror: ' + str(e)))
    d.on('console', lambda m: errors.append('desktop console: ' + m.text) if m.type == 'error' else None)
    d.goto(URL); d.wait_for_timeout(400)
    d.evaluate(START, [STATE, False]); d.wait_for_timeout(700)
    check(d.evaluate("document.activeElement && document.activeElement.className === 'ahc-card-field'"), 'desktop: field focused, ready to type')
    d.keyboard.type('Acme')
    d.keyboard.press('Tab')
    check(d.evaluate('__game.sceneObj.focus') == 1 and d.evaluate("document.activeElement.className !== 'ahc-card-field'"), 'tab moves focus to the button')
    d.keyboard.press('Tab')
    check(d.evaluate("document.activeElement.className === 'ahc-card-field'"), 'tab comes back to the field')
    d.screenshot(path=os.path.join(SHOTS, 'c-9-desktop-name.png'))
    d.keyboard.press('Enter')
    check(d.evaluate('__game.state.agency') == 'Acme', 'enter confirms the name')
    d.wait_for_function("__game.sceneObj.phase === 'shown' && __game.sceneObj.buttonsUp()", timeout=15000)
    d.keyboard.press('ArrowRight')
    check(d.evaluate('__game.sceneObj.focus') == 1, 'right moves focus to PLAY AGAIN')
    d.keyboard.press('ArrowLeft')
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
    rp.evaluate(START, [STATE, True]); rp.wait_for_timeout(300)
    rp.evaluate('__game.sceneObj.open()'); rp.wait_for_timeout(100)
    check(rp.evaluate("__game.sceneObj.phase") == 'shown', 'reduced motion: the card is simply there')
    rctx.close()
    b.close()

if server: server.terminate()
bad = [m for ok, m in checks if not ok]
print(f'\n{len(checks) - len(bad)}/{len(checks)} checks passed')
print('errors:', errors or 'none')
sys.exit(1 if bad or errors else 0)
