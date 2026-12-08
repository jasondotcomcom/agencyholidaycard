// The art. Owned by the designer. The engine reads, never edits.
// 16-bit set: everything is rows of palette characters. Tiles and icons are 16x16; people are
// SPRITE_W x SPRITE_H. '.' is transparent. A palette value may be any CSS colour.
// The engine must only use these exports: TILE, SPRITE_W, SPRITE_H, PORTRAIT, PALETTE, TILES, JOBS, PEOPLE, sprite(), portrait(), BIG, ICONS, rider(), emptyChair(), RIDER_W, RIDER_H, PROPS, PICS, cardBg(), cardFinish(), GBC.

export const TILE = 16;

export const PALETTE = {
  '.': null,
  k: '#14121f', // ink
  w: '#f4efe6', // paper
  l: '#c9cbd6', // light grey
  m: '#8a8fa3', // mid grey
  f: '#6f7691', // carpet
  h: '#3d4466', // slate
  H: '#2b3050', // dark slate
  s: '#f0c4a0', t: '#c08a62', u: '#7a4f35', // skin
  d: '#6b4630', D: '#a9744a', // wood
  r: '#d8383a', R: '#8f2130', // holiday red
  g: '#2f9e5b', G: '#1c5c3c', // pine
  b: '#3b6fd6', n: '#1f2a56', // blue, navy
  y: '#f2c14e', o: '#e07b39', // gold, orange
  p: '#8d5bd1', c: '#7fd0e0', // purple, ice
};

const mirror = (rows) => rows.map((r) => [...r].reverse().join(''));
const blank = (n) => Array.from({ length: n }, () => '.'.repeat(16));

// ---------------------------------------------------------------- tiles ----
const WALL_FOOT = ['llllllllllllllll', 'DDDDDDDDDDDDDDDD', 'DDDDDDDDDDDDDDDD'];
const DESK_BASE = [
  'kkkkkkkkkkkkkkkk',
  'kddddddddddddddk',
  'kddddddddddddddk',
  'kdkkkkkkkkkkkkdk',
  'kk............kk',
];

const tableL = [
  '................',
  '................',
  '................',
  '..kkkkkkkkkkkkkk',
  '.kDDDDDDDDDDDDDD',
  'kDDyyDDDDDrrDDDD',
  'kDDyyDDDDDrrDDDD',
  'kDDDDDDccDDDDDDD',
  'kDDDDDDccDDDDyyD',
  'kDDDDDDDDDDDDyyD',
  '.kDDDDDDDDDDDDDD',
  '..kkkkkkkkkkkkkk',
  '..kddddddddddddd',
  '..kkkkkkkkkkkkkk',
  '...kdk..........',
  '...kkk..........',
];

export const TILES = {
  floor: [
    'ffffffffffffffff', 'ffffffffffffffff', 'fffmffffffffffff', 'ffffffffffffffff',
    'ffffffffffffffff', 'ffffffffffhfffff', 'ffffffffffffffff', 'ffffffffffffffff',
    'ffffffffffffffff', 'fffffmffffffffff', 'ffffffffffffffff', 'ffffffffffffmfff',
    'ffffffffffffffff', 'ffhfffffffffffff', 'ffffffffffffffff', 'ffffffffffffffff',
  ],
  floor2: [
    'ffffffffffffffff', 'fffffffffffmffff', 'ffffffffffffffff', 'ffffffffffffffff',
    'ffhfffffffffffff', 'ffffffffffffffff', 'fffffffmffffffff', 'ffffffffffffffff',
    'ffffffffffffffhf', 'ffffffffffffffff', 'fffmffffffffffff', 'ffffffffffffffff',
    'ffffffffffffffff', 'fffffffffhffffff', 'ffffffffffffffff', 'fmffffffffffffff',
  ],
  rug: [
    'RRRRRRRRRRRRRRRR', 'RrrrrrrrrrrrrrrR', 'RryrrrrrrrrrryrR', 'RrrrrrrrrrrrrrrR',
    'RrrrrrrrrrrrrrrR', 'RrrrrrryyrrrrrrR', 'RrrrrryrryrrrrrR', 'RrrrryrrrryrrrrR',
    'RrrrryrrrryrrrrR', 'RrrrrryrryrrrrrR', 'RrrrrrryyrrrrrrR', 'RrrrrrrrrrrrrrrR',
    'RrrrrrrrrrrrrrrR', 'RryrrrrrrrrrryrR', 'RrrrrrrrrrrrrrrR', 'RRRRRRRRRRRRRRRR',
  ],
  wallTop: [
    ...Array.from({ length: 14 }, () => 'nnnnnnnnnnnnnnnn'),
    'HHHHHHHHHHHHHHHH', 'kkkkkkkkkkkkkkkk',
  ],
  wall: [
    'llllllllllllllll',
    ...Array.from({ length: 12 }, () => 'wwwwwwwwwwwwwwww'),
    ...WALL_FOOT,
  ],
  window: [
    'llllllllllllllll',
    'wwwwwwwwwwwwwwww',
    'wkkkkkkkkkkkkkkw',
    'wknnnnnnknnwnnkw',
    'wknwnnnnknnnnnkw',
    'wknnnnwnknnnnwkw',
    'wknnnnnnknwnnnkw',
    'wkkkkkkkkkkkkkkw',
    'wknnwnnnknnnnnkw',
    'wknnnnnnknnnwnkw',
    'wknnnnnwknwnnnkw',
    'wkkkkkkkkkkkkkkw',
    'wwwwwwwwwwwwwwww',
    ...WALL_FOOT,
  ],
  boardL: [
    'llllllllllllllll',
    'wwwwwwwwwwwwwwww',
    'wwkkkkkkkkkkkkkk',
    'wwkwwwwwwwwwwwww',
    'wwkwrrrwwwwgggww',
    'wwkwrwwwwwwgwwww',
    'wwkwrrrwwwwgggww',
    'wwkwwwwwwwwwwwww',
    'wwkwbbbbwbbbwbbw',
    'wwkwwwwwwwwwwwww',
    'wwkkkkkkkkkkkkkk',
    'wwwwmmmmmmmmmmmm',
    'wwwwwwwwwwwwwwww',
    ...WALL_FOOT,
  ],
  boardR: [
    'llllllllllllllll',
    'wwwwwwwwwwwwwwww',
    'kkkkkkkkkkkkkkww',
    'wwwwwwwwwwwwwkww',
    'wyyywwwwpppwwkww',
    'wywwwwwwpwwwwkww',
    'wyyywwwwpppwwkww',
    'wwwwwwwwwwwwwkww',
    'bwbbbbwbbwwwwkww',
    'wwwwwwwwwwwwwkww',
    'kkkkkkkkkkkkkkww',
    'mmmmmmmmmmmmwwww',
    'wwwwwwwwwwwwwwww',
    ...WALL_FOOT,
  ],
  elevator: [
    'llllllllllllllll',
    'wwwwwwwyywwwwwww',
    'wkkkkkkkkkkkkkkw',
    ...Array.from({ length: 13 }, () => 'wklmmmmkkmmmmlkw'),
  ],
  plant: [
    '................',
    '......gg..g.....',
    '....gGgg.gg.....',
    '...gggGgggGg....',
    '...gGggggGgg....',
    '....ggGgggg.g...',
    '...gggggGggGg...',
    '....gGgggGgg....',
    '.....ggGggg.....',
    '......kddk......',
    '....kkkkkkkk....',
    '....kooooook....',
    '....kooooook....',
    '.....kooook.....',
    '.....kooook.....',
    '......kkkk......',
  ],
  coffee: [
    '................',
    '...kkkkkkkkkk...',
    '...kmmmmmmmmk...',
    '...kmkkkkkkmk...',
    '...kmkcccckmk...',
    '...kmkkkkkkmk...',
    '...kmmmrmmymk...',
    '...kmmmmmmmmk...',
    '...kkkkkkkkkk...',
    '...kHHkwwkHHk...',
    '...kHHkwwkHHk...',
    '...kkkkkkkkkk...',
    '..kDDDDDDDDDDk..',
    '..kDDDDDDDDDDk..',
    '..kddddddddddk..',
    '..kkkkkkkkkkkk..',
  ],
  tree: [
    '.......yy.......',
    '.......yy.......',
    '......kggk......',
    '.....kgggGk.....',
    '.....kgrggk.....',
    '....kggggGgk....',
    '....kgGggyGk....',
    '...kggggggGgk...',
    '...kgyggGgrGk...',
    '..kggGggggggGk..',
    '..kgrgggyggGgk..',
    '..kkkkkkkkkkkk..',
    '......kddk......',
    '......kddk......',
    '.....krrrrk.....',
    '.....kkkkkk.....',
  ],
  deskPC: [
    '................',
    '...kkkkkkkkkk...',
    '...kcccccccck...',
    '...kcwwccccck...',
    '...kcccccccck...',
    '...kkkkkkkkkk...',
    '......kmmk......',
    'kkkkkkkkkkkkkkkk',
    'kDDDDDDDDDDDDDDk',
    'kDDDDDDwwwDDDDDk',
    'kDDDDDDDDDDDDDDk',
    ...DESK_BASE,
  ],
  desk: [
    '................',
    '................',
    '................',
    '................',
    '..........kkk...',
    '..........krkk..',
    '..........krk...',
    'kkkkkkkkkkkkkkkk',
    'kDwwwwDDDDDDDDDk',
    'kDwwwwDDDDDDyyDk',
    'kDDDDDDDDDDDDDDk',
    ...DESK_BASE,
  ],
  chair: [
    '................',
    '................',
    '....kkkkkkkk....',
    '....kbbbbbbk....',
    '....kbbbbbbk....',
    '....kbbbbbbk....',
    '....kbbbbbbk....',
    '....kkkkkkkk....',
    '...kbbbbbbbbk...',
    '...kkkkkkkkkk...',
    '.......kk.......',
    '.......kk.......',
    '....kkkkkkkk....',
    '...kk..kk..kk...',
    '...k...kk...k...',
    '................',
  ],
  tableL,
  tableR: mirror(tableL),
  chest: [
    '................',
    '................',
    '................',
    '......yy.yy.....',
    '.....y.yyy.y....',
    '..kkkkkyykkkkk..',
    '..krrrryyrrrrk..',
    '..kkkkkyykkkkk..',
    '..kRRRRyyRRRRk..',
    '..krrrryyrrrrk..',
    '..krrrryyrrrrk..',
    '..krrrryyrrrrk..',
    '..krrrryyrrrrk..',
    '..kkkkkkkkkkkk..',
    '................',
    '................',
  ],
  chestOpen: [
    '................',
    '......y..y......',
    '....y..yy..y....',
    '.......yy.......',
    '..kkkkkkkkkkkk..',
    '..kwwwwwwwwwwk..',
    '..kkkkkkkkkkkk..',
    '..kRRRRyyRRRRk..',
    '..krrrryyrrrrk..',
    '..krrrryyrrrrk..',
    '..krrrryyrrrrk..',
    '..krrrryyrrrrk..',
    '..kkkkkkkkkkkk..',
    '................',
    '................',
    '................',
  ],
};

// ----------------------------------------------------------- characters ----
// 16-bit cast, drawn by hand. A walking sprite is 16 wide by 24 tall: a head (15 rows, three views)
// on a shared body (9 rows), plus a few overlay rows where something hangs over the body (a beard,
// a tie). Each character has their own small palette. Every character also has a 32x32 portrait
// for dialogue, painted at double the detail.
export const SPRITE_W = 16;
export const SPRITE_H = 24;
export const PORTRAIT = 32;

const hx = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const toHex = (...v) => '#' + v.map((n) => Math.max(0, Math.min(255, Math.round(n))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const A = hx(a), B = hx(b); return toHex(...A.map((n, i) => n + (B[i] - n) * t)); };

// Extra colours get their own palette characters as they are needed.
let nextKey = 0xc0;
const keyOf = new Map();
function key(color) {
  if (!keyOf.has(color)) { const ch = String.fromCharCode(nextKey++); keyOf.set(color, ch); PALETTE[ch] = color; }
  return keyOf.get(color);
}
const SHADOW = { m: key('rgba(20,18,31,0.28)') };
const INK = '#15121c';

const SKINS = {
  light: { a: '#ffd9b5', b: '#f0b78c', c: '#c98562', p: '#f08f86' },
  tan: { a: '#e8b088', b: '#cf8f63', c: '#a36a45', p: '#e07a6a' },
  deep: { a: '#b07a52', b: '#8d5a3a', c: '#6b4029', p: '#b0564a' },
};
const BASE = { k: INK, w: '#ffffff', e: '#1b1830', R: '#7a2f2a' };
const NAVY = { J: '#4a5fb0', j: '#27356b', q: '#17204a' };

const LEGS = ['..kJjjjkkjjjqk..', '..kJjjqk.kjjqk..', '..kWWsk..kWssk..', '..kkkkk..kkkkk..'];
const LEGS_STEP = ['..kJjjjkkjjjqk..', '..kWWsk.kjjjqk..', '..kkkkk..kWssk..', '.........kkkkk..'];
const SIDE = ['.....kJjjjqk....', '.....kJjjjqk....', '....kWWWsssk....', '....kkkkkkkk....'];
const SIDE_STEP = ['....kJjjkjjqk...', '...kJjjk.kjjqk..', '..kWWsk...kWssk.', '..kkkkk...kkkkk.'];
const FRONT = (sleeve) => ['.kTTtttttttttuk.', 'kTTtttttttttttuk', sleeve, 'kabkttttttttkbck', '.kktttttttttukk.'];
const PROFILE = (arm) => ['....kTtttttuk...', '....kTtuuttuk...', arm, '....kTtbcttuk...', '....kkttttukk...'];
const BODY = {
  tee: { front: FRONT('kabTttttttttubck'), side: PROFILE('....kTtbcttuk...') },
  long: { front: FRONT('kTttttttttttttuk'), side: PROFILE('....kTtuuttuk...') },
};
const UP_SHORT = ['kIHHHHHHHHHHHHhk', 'kIHHHHHHHHHHHHhk', 'kaHHHHHHHHHHHhak', 'kaHHHHHHHHHHHhak', '.khHHHHHHHHHHhk.', '.kchhhhhhhhhhck.', '..kcbbbbbbbbck..', '...kkcbbbbckk...', '....kkbbbbkk....'];
const FACE = ['kabbwebbbbewbbak', 'kabbwebabbewbbak', '.kbpbbbbcbbbpbk.'];

const CAST = {
  // Jason: green ball cap, grey at the sides, tortoise glasses, big red beard, dark tee, white sneakers.
  copywriter: {
    skin: 'light', body: 'tee',
    pal: { G: '#7fd69a', g: '#3fa66a', h: '#23704a', H: '#154a33', m: '#b9bccb', n: '#7d8196', d: '#4a3426', O: '#f7a45a', o: '#dd6f2c', r: '#a8461a', R: '#6e2a10', f: '#8a5630', F: '#3d2412', y: '#ffd24d', T: '#6b7088', t: '#474b61', u: '#2c2f42', J: '#5a6fb0', j: '#36457c', q: '#222c55', W: '#ffffff', s: '#cfd3de' },
    down: ['................', '.....kkkkkk.....', '...kkGGGgggkk...', '..kGGGggggghhk..', '..kGgggyygghhk..', '.kkggggggggghkk.', '.kHhhhhhhhhhhHk.', '..kHHHHHHHHHHk..', '.kmFfffFFfffFmk.', 'kanFwebFFbewFnak', 'kaoFwebabbewFoak', '.kooFfFacFfFook.', '.koOOorrrroOork.', '.koOOooRRooOork.', '..koOooooooork..'],
    left: ['................', '.....kkkkkk.....', '...kkGGgggggkk..', '..kGGggggggghhk.', '..kGggggggggghk.', '.kkggggggggghhk.', 'kHHhhhhhhhhhhhk.', '.kkkHHHHHHmmnk..', '..kFFFFabbmmnk..', '.kaFweFfffamnk..', 'kaaFweFbbbacnk..', '.kooFFFoobbbnk..', '.kOOooorooobk...', '.kOOoooroooork..', '..kOooooooork...'],
    up: ['................', '.....kkkkkk.....', '...kkggggggkk...', '..kGggggggghhk..', '..kGgggggggghk..', '.kkggggggggghkk.', '.kghhhhhhhhhhgk.', '.kmmnddddddnmmk.', 'kamnddddddddnmak', 'kamnnddddddnnmak', '.kbnnnddddnnnbk.', '.kcbbbbbbbbbbck.', '..kcbbbbbbbbck..', '...kkcbbbbckk...', '....kkbbbbkk....'],
    over: { down: { 15: '....koOoooork...', 16: '.....koOooork...', 17: '......koorrk....', 18: '.......kkkk.....' }, left: { 15: '...kOooork......', 16: '....koork.......', 17: '.....kkk........' } },
    face: { hair: 'cap', cap: ['#7fd69a', '#3fa66a', '#23704a', '#154a33'], sides: ['#b9bccb', '#7d8196'], glasses: ['#8a5630', '#3d2412'], beard: ['#f7a45a', '#dd6f2c', '#a8461a', '#6e2a10'], top: 'tee' },
  },
  // Ice-blonde bob, round black glasses, black turtleneck, red shoes.
  artdirector: {
    skin: 'tan', body: 'long',
    pal: { I: '#d6f4fa', H: '#8fd6e6', h: '#56a5c0', F: '#1f1c2b', T: '#4a4e66', t: '#2e3146', u: '#1c1e2e', J: '#3a3d52', j: '#23253a', q: '#15161f', W: '#ff6b6b', s: '#d8383a' },
    down: ['................', '.....kkkkkk.....', '...kkIIIHHHkk...', '..kIIIHHHHHHhk..', '.kIIHHHHHHHHHhk.', '.kIHHHHHHHHHHhk.', 'kIHHHhHHHHhHHHhk', 'kIHHhbbhhbbhHHhk', 'kIHFFFFFFFFFFHhk', 'kIHFwebFFbewFHhk', 'kIHFwebabbewFHhk', 'kIHbFFFbcFFFbHhk', 'kIHbbbbRRbbbbHhk', 'kIHhbbbbbbbbhHhk', '.kkkkcbbbbckkkk.'],
    left: ['................', '.....kkkkkk.....', '...kkIIHHHHkk...', '..kIIHHHHHHHhk..', '.kIIHHHHHHHHHhk.', '.kIHHHHHHHHHHhk.', '.kIHhHHHHHHHHhk.', '.khbbhHHHHHHHhk.', '.kFFFFHHHHHHHhk.', 'kaFweFFFHHHHHhk.', 'kaFweFbHHHHHHhk.', '.kbFFFbHHHHHHhk.', '.kbRbbbHHHHHHhk.', '.kbbbbbhHHHHhhk.', '..kkcbbkkkkkkk..'],
    up: ['................', '.....kkkkkk.....', '...kkIIHHHHkk...', '..kIIHHHHHHHhk..', '.kIIHHHHHHHHHhk.', '.kIHHHHHHHHHHhk.', 'kIHHHHHHHHHHHHhk', 'kIHHHHHHHHHHHHhk', 'kIHHHhHHHHhHHHhk', 'kIHHHhHHHHhHHHhk', 'kIHHHHHHHHHHHHhk', 'kIHHHHHHHHHHHHhk', 'kIHHHHHHHHHHHhhk', 'khHHHHHHHHHHHhhk', '.kkkkkkkkkkkkkk.'],
    face: { hair: 'bob', glasses: ['#2a2638', '#15121c'], mouth: 'smile', top: 'turtleneck' },
  },
  // Side part, big grin, navy suit, red tie.
  suit: {
    skin: 'light', body: 'long',
    pal: { I: '#b9814f', H: '#7a4e2d', h: '#4f3019', r: '#e04848', x: '#a32a2a', T: '#4a5fb0', t: '#27356b', u: '#17204a', ...NAVY, W: '#7a4e2d', s: '#4f3019' },
    down: ['................', '.....kkkkkk.....', '...kkIIHHHHkk...', '..kIIIHHHHHHhk..', '.kIIHHHHHHHHHhk.', '.kIHHHHHHHHHHhk.', 'kIHHHHHhhbbbHHhk', 'kHHhhhbbbbbbbHhk', 'kHbhhbbbbbhhbbhk', ...FACE, '.kbbbwwwwwwbbck.', '..kbbbRRRRbbck..', '...kkcbbbbckk...'],
    left: ['................', '.....kkkkkk.....', '...kkIIHHHHkk...', '..kIIHHHHHHHhk..', '.kIIHHHHHHHHHhk.', '.kIHHHHHHHHHHhk.', '.kHhbbbhHHHHHhk.', '.kbbbbbbhHHHHhk.', '.kbhhbbbbhHHHhk.', 'kabwebbbbahHHhk.', 'kaawebbbbachHhk.', '.kbbpbbbbbbchhk.', '.kwwwbbbbbbck...', '..kRRbbbbbck....', '...kkcbbbkk.....'],
    up: ['................', '.....kkkkkk.....', '...kkIIHHHHkk...', '..kIIHHHHHHHhk..', '.kIIHHHHHHHHHhk.', '.kIHHHHHHHHHHhk.', ...UP_SHORT],
    over: { down: { 15: '......wrrw......', 16: '.......rr.......', 17: '.......rx.......' } },
    face: { hair: 'sidepart', mouth: 'grin', top: 'suit' },
  },
  // Flat top, gold glasses, green sweater vest over a white shirt, khakis.
  strategist: {
    skin: 'deep', body: 'long',
    pal: { I: '#55506a', H: '#2d2a3c', h: '#1a1826', F: '#f2c14e', l: '#cfd3de', T: '#6fd08d', t: '#2f9e5b', u: '#1f6e3f', J: '#d9b888', j: '#b08a5a', q: '#7d5f3a', W: '#8a5a3a', s: '#5a3a22' },
    down: ['................', '................', '...kkkkkkkkkk...', '..kIIHHHHHHHhk..', '.kIIHHHHHHHHHhk.', '.kIHHHHHHHHHHhk.', 'kHHhhhhhhhhhhHhk', 'kHbbbbbbbbbbbbhk', 'kabFFFFbbFFFFbak', 'kabFweFFFFewFbak', 'kabFweFabFewFbak', '.kbpFFFbcFFFpbk.', '.kbbbbbRRbbbbck.', '..kbbbbbbbbbck..', '...kkcbbbbckk...'],
    left: ['................', '................', '...kkkkkkkkkk...', '..kIIHHHHHHHhk..', '.kIIHHHHHHHHHhk.', '.kIHHHHHHHHHHhk.', '.kHhhhhhHHHHHhk.', '.kbbbbbbhHHHHhk.', '.kFFFFbbbhHHHhk.', 'kaFweFFFFahHHhk.', 'kaFweFbbbachHhk.', '.kbFFFpbbbbchhk.', '.kbRbbbbbbbck...', '..kbbbbbbbck....', '...kkcbbbkk.....'],
    up: ['................', '................', '...kkkkkkkkkk...', '..kIIHHHHHHHhk..', '.kIIHHHHHHHHHhk.', '.kIHHHHHHHHHHhk.', ...UP_SHORT],
    over: { down: { 15: '......wwww......', 16: 'kwww........wwlk', 17: 'kwww........wwlk' }, up: { 16: 'kwww........wwlk', 17: 'kwww........wwlk' }, left: { 16: '.......wl.......', 17: '.......wl.......' } },
    face: { hair: 'flat', glasses: ['#f2c14e', '#b8862b'], mouth: 'smile', top: 'vest' },
  },
  // Purple hood, up.
  technologist: {
    skin: 'tan', body: 'long',
    pal: { I: '#c4a5f0', H: '#8d5bd1', h: '#5e3a99', d: '#3a2a22', T: '#b18cf0', t: '#8d5bd1', u: '#5e3a99', J: '#4a5078', j: '#2b3050', q: '#1a1d33', W: '#ffffff', s: '#cfd3de' },
    down: ['.....kkkkkk.....', '...kkIIHHHHkk...', '..kIIIHHHHHHhk..', '.kIIHHHHHHHHHhk.', '.kIHHHHHHHHHHhk.', 'kIHHHhhhhhhHHHhk', 'kIHHhddddddhHHhk', 'kIHhdbbbbbbdhHhk', 'kIHhbbbbbbbbhHhk', 'kIHhwebbbbewhHhk', 'kIHhwebabbewhHhk', 'kIHhpbbbcbbphHhk', 'kIHHhbbRRbbhHHhk', '.kHHHhhhhhhHHhk.', '..kkHHHHHHHHkk..'],
    left: ['.....kkkkkk.....', '...kkIIHHHHkk...', '..kIIHHHHHHHhk..', '.kIIHHHHHHHHHhk.', '.kIHHHHHHHHHHHhk', '.kHhhhHHHHHHHHhk', '.khddhHHHHHHHHhk', '.kbbbbhHHHHHHHhk', '.kbbbbhHHHHHHHhk', 'kawebbhHHHHHHHhk', 'kawebbhHHHHHHHhk', 'kaapbbhHHHHHHhk.', '.kbRbbhHHHHHHhk.', '.kHhhhHHHHHHhk..', '..kkHHHHHHHkk...'],
    up: ['.....kkkkkk.....', '...kkIIHHHHkk...', '..kIIHHHHHHHhk..', '.kIIHHHHHHHHHhk.', '.kIHHHHHHHHHHhk.', 'kIHHHHHHHHHHHHhk', 'kIHHHHHHHHHHHHhk', 'kIHHHHHHHHHHHHhk', 'kIHHHHHHHHHHHHhk', 'kIHHHHHHHHHHHHhk', 'kIHHHHHHHHHHHHhk', 'kIHHHHHHHHHHHHhk', 'kIHHHHHHhHHHHHhk', '.kHHHHHHhHHHHhk.', '..kkHHHHHHHHkk..'],
    over: { down: { 15: '......w..w......', 16: '......w..w......', 18: '....kuuuuuuk....' } },
    face: { hair: 'hood', tuft: '#3a2a22', mouth: 'smile', top: 'hoodie' },
  },
  // Top bun, red blazer, gold earrings.
  ceo: {
    skin: 'tan', body: 'long',
    pal: { I: '#5a4f80', H: '#2b2440', h: '#171228', y: '#f2c14e', r: '#d8383a', T: '#ff7a7a', t: '#d8383a', u: '#9c1f2b', J: '#5a4f80', j: '#2b2440', q: '#171228', W: '#3a3355', s: '#171228' },
    down: ['......kkkk......', '.....kIHHhk.....', '...kkkHHHhkkk...', '..kIIHHHHHHHhk..', '.kIIHHHHHHHHHhk.', '.kIHHHHHHHHHHhk.', 'kIHHHhhbbhhHHHhk', 'kHHhbbbbbbbbhHhk', 'kHbhhbbbbbhhbbhk', 'kabbwebbbbewbbak', 'kabbwebabbewbbak', 'ykbpbbbbcbbbpbky', '.kbbbbbrrbbbbck.', '..kbbbbbbbbbck..', '...kkcbbbbckk...'],
    left: ['........kkkk....', '.......kIHHhk...', '...kkkkkHHhkk...', '..kIIHHHHHHHhk..', '.kIIHHHHHHHHHhk.', '.kIHHHHHHHHHHhk.', '.kHhbbbhHHHHHhk.', '.kbbbbbbhHHHHhk.', '.kbhhbbbbhHHHhk.', 'kabwebbbbahHHhk.', 'kaawebbbbachHhk.', '.kbbpbbbbybchhk.', '.krbbbbbbbbck...', '..kbbbbbbbck....', '...kkcbbbkk.....'],
    up: ['......kkkk......', '.....kIHHhk.....', '...kkkHHHhkkk...', '..kIIHHHHHHHhk..', '.kIIHHHHHHHHHhk.', '.kIHHHHHHHHHHhk.', ...UP_SHORT],
    over: { down: { 15: '......wwww......', 16: '.......ww.......', 17: '.......y........' } },
    face: { hair: 'bun', mouth: 'lipstick', earrings: true, top: 'blazer' },
  },
  // Balding, orange polo, lanyard, mouth already open.
  gotasec: {
    skin: 'light', body: 'tee',
    pal: { I: '#b9814f', H: '#7a4e2d', h: '#4f3019', T: '#ffa35c', t: '#e07b39', u: '#a8521f', ...NAVY, W: '#7a4e2d', s: '#4f3019' },
    down: ['................', '.....kkkkkk.....', '...kkaaabbbkk...', '..kaaabbbbbbck..', '.kaabbbbbbbbbck.', '.kabbbbbbbbbbck.', 'kHhbbbbbbbbbbhHk', 'kHhbbbbbbbbbbhHk', 'kHbhhbbbbbhhbbHk', ...FACE, '.kbbbRRRRRRbbck.', '..kbbbRwwRbbck..', '...kkcbbbbckk...'],
    left: ['................', '.....kkkkkk.....', '...kkaabbbbkk...', '..kaabbbbbbbck..', '.kaabbbbbbbbbck.', '.kabbbbbbbbbbck.', '.kbbbbbbbhHHHhk.', '.kbbbbbbbhHHHhk.', '.kbhhbbbbbhHHhk.', 'kabwebbbbahHHhk.', 'kaawebbbbachHhk.', '.kbbpbbbbbbchhk.', '.kRRRbbbbbbck...', '..kRwbbbbbck....', '...kkcbbbkk.....'],
    up: ['................', '.....kkkkkk.....', '...kkaaabbbkk...', '..kaaabbbbbbck..', '.kaabbbbbbbbbck.', '.kabbbbbbbbbbck.', 'kHhbbbbbbbbbbhHk', 'kHHhhbbbbbbhhHHk', 'kaHHHhhhhhhHHHak', 'kaHHHHHHHHHHHhak', '.khHHHHHHHHHHhk.', '.kchhhhhhhhhhck.', '..kcbbbbbbbbck..', '...kkcbbbbckk...', '....kkbbbbkk....'],
    over: { down: { 15: '.....w....w.....', 16: '.......w........', 17: '.......w........', 18: '......ww........' } },
    face: { hair: 'balding', mouth: 'open', top: 'polo' },
  },
};

// ---- the people who fill the studio and the boardroom (30 Nov) ----
// They stand in one place and talk. Each borrows a head shape from above, redrawn where noted, in their own colours.
const swap = (rows, changes) => rows.map((r, i) => (i in changes ? changes[i] : r));
Object.assign(CAST, {
  // Producer: the Suit's side part without the grin. Auburn hair, mustard cardigan, a gold watch she keeps not looking at.
  producer: {
    skin: 'tan', body: 'long',
    pal: { I: '#e58a5a', H: '#b3502e', h: '#742c18', y: '#ffe58a', T: '#ffd76a', t: '#e0a82e', u: '#a87718', J: '#6b7088', j: '#474b61', q: '#2c2f42', W: '#ffffff', s: '#cfd3de' },
    down: swap(CAST.suit.down, { 12: '.kbbbbbRRbbbbck.', 13: '..kbbbbbbbbbck..' }),
    left: swap(CAST.suit.left, { 12: '.kbRbbbbbbbck...', 13: '..kbbbbbbbck....' }),
    up: CAST.suit.up,
    over: { down: { 17: '.............yy.' } },
    face: { hair: 'sidepart', mouth: 'flat', top: 'cardigan' },
  },
  // Intern: the Strategist's flat top, no glasses. Sandy hair, a blue shirt a size too big, a red lanyard.
  intern: {
    skin: 'light', body: 'long',
    pal: { I: '#f6dc8a', H: '#d9ac4a', h: '#a37a2a', r: '#e04848', T: '#cfe0ff', t: '#8fb2ee', u: '#5f84c9', J: '#d9b888', j: '#b08a5a', q: '#7d5f3a', W: '#ffffff', s: '#cfd3de' },
    down: swap(CAST.strategist.down, { 8: 'kabbbbbbbbbbbbak', 9: FACE[0], 10: FACE[1], 11: FACE[2] }),
    left: swap(CAST.strategist.left, { 8: '.kbhhbbbbhHHHhk.', 9: 'kabwebbbbahHHhk.', 10: 'kaawebbbbachHhk.', 11: '.kbbpbbbbbbchhk.' }),
    up: CAST.strategist.up,
    over: { down: { 15: '.....r....r.....', 16: '......r..r......', 17: '.......ww.......', 18: '.......ww.......' } },
    face: { hair: 'flat', mouth: 'smile', top: 'lanyard' },
  },
  // IT: the Art Director's bob worn long and dark, white glasses (they read in a dark room), green polo, black jeans.
  it: {
    skin: 'deep', body: 'tee',
    pal: { I: '#5a5470', H: '#322e44', h: '#1c1a2a', F: '#f2f4fa', T: '#7fd69a', t: '#3fa66a', u: '#23704a', J: '#3a3d52', j: '#23253a', q: '#15161f', W: '#cfd3de', s: '#7d8196' },
    down: CAST.artdirector.down, left: CAST.artdirector.left, up: CAST.artdirector.up,
    face: { hair: 'bob', glasses: ['#f2f4fa', '#b9bccb'], mouth: 'flat', top: 'polo' },
  },
  // Catering: the CEO's bun, no earrings. Plum hair, white jacket, black bow tie, not smiling.
  catering: {
    skin: 'light', body: 'long',
    pal: { I: '#c46a8a', H: '#8f3558', h: '#5a1c36', r: '#7a2f2a', T: '#ffffff', t: '#e6e8f0', u: '#aab0c4', J: '#3a3d52', j: '#23253a', q: '#15161f', W: '#3a3355', s: '#171228' },
    down: swap(CAST.ceo.down, { 11: '.kbpbbbbcbbbpbk.' }),
    left: swap(CAST.ceo.left, { 11: '.kbbpbbbbbbchhk.' }),
    up: CAST.ceo.up,
    over: { down: { 15: '.....kk..kk.....', 16: '......kkkk......', 17: '.......u........', 18: '.......u........' } },
    face: { hair: 'bun', mouth: 'flat', top: 'bowtie' },
  },
});
export const PEOPLE = ['producer', 'intern', 'it', 'catering'];

// The Calendar Hold: not a person. A calendar page that hovers, with one blocked-out square that is angry about it.
// Drawn by hand at both sizes. `s` is 1 for the walking sprite (16x24) and 2 for the portrait (32x32).
const HOLD_PURPLE = ['#c4a5f0', '#8d5bd1', '#5e3a99'];
function holdPage(t, ox, oy, s) {
  const R = (x0, y0, x1, y1, c) => t.r(ox + x0 * s, oy + y0 * s, ox + (x1 + 1) * s - 1, oy + (y1 + 1) * s - 1, c);
  R(0, 2, 11, 15, '#ffffff'); R(11, 2, 11, 15, '#dfe3ee'); R(0, 15, 11, 15, '#cfd3de');
  R(0, 2, 11, 5, '#d8383a'); R(0, 2, 11, 2, '#ff7a7a'); R(11, 3, 11, 5, '#9c1f2b');
  for (const x of [2, 8]) { R(x, 0, x + 1, 3, '#e6e8f0'); R(x + 1, 0, x + 1, 3, '#7d8196'); }
  for (let y = 7; y <= 13; y += 2) for (let x = 1; x <= 10; x += 2) R(x, y, x, y, '#b9bccb');
  // the hold itself
  R(3, 7, 9, 13, HOLD_PURPLE[1]); R(3, 7, 9, 7, HOLD_PURPLE[0]); R(3, 7, 3, 13, HOLD_PURPLE[0]); R(9, 8, 9, 13, HOLD_PURPLE[2]); R(3, 13, 9, 13, HOLD_PURPLE[2]);
  // angry eyes: brows slope in toward the middle
  R(4, 8, 4, 8, INK); R(5, 9, 5, 9, INK); R(8, 8, 8, 8, INK); R(7, 9, 7, 9, INK);
  R(4, 10, 5, 10, '#ffffff'); R(7, 10, 8, 10, '#ffffff'); R(5, 10, 5, 10, INK); R(7, 10, 7, 10, INK);
  R(5, 12, 7, 12, INK);
}
function holdSprite(frame) {
  const t = paint(16, 24);
  holdPage(t, 2, frame ? 4 : 3, 1);
  t.ink();
  t.r(4, 22, 11, 22, SHADOW.hex); t.r(5, 23, 10, 23, SHADOW.hex);
  return t.rows();
}
function holdPortrait() {
  const t = paint(32, 32);
  holdPage(t, 4, 0, 2);
  return t.ink().rows();
}
CAST.hold = { custom: holdSprite, portrait: holdPortrait };

export const JOBS = ['copywriter', 'artdirector', 'suit', 'strategist', 'technologist', 'ceo'];

const palOf = (C) => ({ ...BASE, ...SKINS[C.skin], ...C.pal });
const cache = new Map();
// id: one of JOBS, or 'gotasec'. dir: 'down' | 'up' | 'left' | 'right'. frame: 0 | 1 (0 is standing).
// Returns SPRITE_H rows of SPRITE_W characters.
export function sprite(id, dir = 'down', frame = 0) {
  const k = `${id}/${dir}/${frame ? 1 : 0}`;
  if (cache.has(k)) return cache.get(k);
  const C = CAST[id] || CAST.gotasec;
  if (C.custom) { const drawn = C.custom(frame ? 1 : 0); cache.set(k, drawn); return drawn; }   // hand-drawn, the same from every side
  const view = dir === 'right' ? 'left' : dir;
  const body = BODY[C.body];
  let legs = view === 'left' ? (frame ? SIDE_STEP : SIDE) : (frame ? LEGS_STEP : LEGS);
  if (view === 'up' && frame) legs = mirror(legs);
  let rows = [...C[view], ...(view === 'left' ? body.side : body.front), ...legs];
  const over = C.over && C.over[view];
  if (over) for (const [r, s] of Object.entries(over)) rows[r] = [...rows[r]].map((ch, i) => (s[i] === '.' ? ch : s[i])).join('');
  const pal = palOf(C);
  rows = rows.map((r) => [...r].map((ch) => (ch === '.' ? '.' : key(pal[ch] || '#ff00ff'))).join(''));
  if (dir === 'right') rows = mirror(rows);
  cache.set(k, rows);
  return rows;
}

// ---- the Office Chair Derby (1 Dec) ----
// A rider on a rolling office chair, seen side-on, facing right. 24 wide by 29 tall, wheels on the bottom row.
// id: any of JOBS, or 'intern'. frame 0: coasting, legs out in front. frame 1: the kick, one foot down on the floor behind.
export const RIDER_W = 24, RIDER_H = 29;
const rcache = new Map();
export function rider(id, frame = 0) {
  const k = `${id}/${frame ? 1 : 0}`;
  if (rcache.has(k)) return rcache.get(k);
  const C = CAST[id] || CAST.intern, pal = palOf(C);
  const t = paint(RIDER_W, RIDER_H);
  const CH = ['#7fa2ff', '#3b6fd6', '#27478f'], MT = ['#b9bccb', '#7d8196', '#4c5068'];
  const lean = frame ? 1 : 0;   // the kick leans the rider forward a pixel
  // chair back, behind the rider
  t.r(3, 11, 5, 20, CH[1]); t.r(3, 11, 3, 20, CH[0]); t.r(5, 12, 5, 20, CH[2]); t.r(3, 11, 5, 11, CH[0]);
  // the rider's head and body, straight from the walking sprite
  const up = sprite(id, 'right', 0);
  for (let y = 0; y < 20; y++) for (let x = 0; x < 16; x++) { const ch = up[y][x]; if (ch !== '.') t.p(x + 4 + lean, y, PALETTE[ch]); }
  // seat
  t.r(4, 21, 16, 22, CH[1]); t.r(4, 21, 16, 21, CH[0]); t.r(16, 21, 16, 22, CH[2]); t.r(4, 23, 16, 23, CH[2]);
  // legs
  if (!frame) {
    t.r(10, 18, 20, 20, pal.j); t.r(10, 18, 20, 18, pal.J); t.r(10, 20, 20, 20, pal.q);
    t.r(20, 16, 22, 20, pal.W); t.r(22, 17, 22, 20, pal.s); t.r(20, 20, 22, 20, pal.s);
  } else {
    t.r(10, 18, 19, 20, pal.j); t.r(10, 18, 19, 18, pal.J);
  }
  // post, base, wheels
  t.r(10, 24, 11, 25, MT[1]); t.r(5, 26, 17, 26, MT[2]);
  for (const x of [5, 10, 16]) { t.r(x, 27, x + 1, 28, INK); t.p(x, 27, MT[1]); }
  // the kicking leg comes down in front of the chair, foot flat on the floor
  if (frame) { t.r(17, 19, 19, 26, pal.j); t.r(17, 19, 17, 26, pal.J); t.r(19, 20, 19, 26, pal.q); t.r(17, 27, 22, 28, pal.W); t.r(17, 28, 22, 28, pal.s); }
  const rows = t.ink().rows();
  rcache.set(k, rows);
  return rows;
}
// An empty chair, the same size, for the one waiting for you.
export function emptyChair() {
  const t = paint(RIDER_W, RIDER_H);
  const CH = ['#7fa2ff', '#3b6fd6', '#27478f'], MT = ['#b9bccb', '#7d8196', '#4c5068'];
  t.r(3, 11, 5, 20, CH[1]); t.r(3, 11, 3, 20, CH[0]); t.r(5, 12, 5, 20, CH[2]); t.r(3, 11, 5, 11, CH[0]);
  t.r(4, 21, 16, 22, CH[1]); t.r(4, 21, 16, 21, CH[0]); t.r(16, 21, 16, 22, CH[2]); t.r(4, 23, 16, 23, CH[2]);
  t.r(10, 24, 11, 25, MT[1]); t.r(5, 26, 17, 26, MT[2]);
  for (const x of [5, 10, 16]) { t.r(x, 27, x + 1, 28, INK); t.p(x, 27, MT[1]); }
  return t.ink().rows();
}
// Things in the way. Each is { w, h, rows }, standing on its bottom row.
function mailCart() {
  const t = paint(24, 22);
  const M = ['#e6e8f0', '#b9bccb', '#7d8196', '#4c5068'], P = ['#fbf6ea', '#efe6d2', '#d9ccb2'];
  t.r(2, 8, 21, 16, M[1]); t.r(2, 8, 21, 8, M[0]); t.r(2, 16, 21, 16, M[3]); t.r(21, 9, 21, 16, M[2]);
  for (let x = 5; x <= 18; x += 4) t.r(x, 10, x, 15, M[2]);
  t.r(1, 5, 2, 9, M[2]); t.r(0, 5, 2, 5, M[3]);   // the push handle
  // the mail, sticking out of the top
  t.r(4, 4, 9, 8, P[0]); t.r(4, 4, 9, 4, '#ffffff'); t.p(8, 5, '#d8383a').p(8, 6, '#d8383a'); t.r(5, 6, 7, 6, P[2]);
  t.r(10, 2, 15, 8, '#f2c14e'); t.r(10, 2, 15, 2, '#ffe58a'); t.r(15, 3, 15, 8, '#b8862b'); t.r(11, 4, 13, 4, '#b8862b');
  t.r(16, 5, 20, 8, P[1]); t.r(16, 5, 20, 5, P[0]); t.r(17, 7, 19, 7, '#3b6fd6');
  t.r(3, 17, 3, 18, M[2]); t.r(20, 17, 20, 18, M[2]); t.r(3, 18, 20, 18, M[3]);
  for (const x of [4, 18]) { t.r(x, 19, x + 1, 20, INK); t.p(x, 19, M[1]); }
  return { w: 24, h: 22, rows: t.ink().rows() };
}
function wetFloor() {
  const t = paint(16, 20);
  const Y = ['#ffe58a', '#f2c14e', '#b8862b'];
  for (let y = 2; y <= 17; y++) { const half = 1 + Math.floor((y - 2) * 5 / 15); t.r(8 - half, y, 7 + half, y, Y[1]); t.p(8 - half, y, Y[0]); t.p(7 + half, y, Y[2]); }
  t.r(6, 1, 9, 2, Y[2]); t.r(7, 0, 8, 0, Y[2]);
  t.r(7, 6, 8, 12, INK); t.r(7, 14, 8, 15, INK);   // a plain warning mark, no words
  t.r(2, 18, 3, 18, Y[2]); t.r(12, 18, 13, 18, Y[2]);
  return { w: 16, h: 20, rows: t.ink().rows() };
}
export const PROPS = { mailcart: mailCart(), wetfloor: wetFloor() };

// Portraits: 32x32, shown when someone speaks. Returns PORTRAIT rows of PORTRAIT characters.
const HAIRS = { artdirector: ['#d6f4fa', '#8fd6e6', '#56a5c0'], suit: ['#b9814f', '#7a4e2d', '#4f3019'], strategist: ['#55506a', '#2d2a3c', '#1a1826'], technologist: ['#c4a5f0', '#8d5bd1', '#5e3a99'], ceo: ['#5a4f80', '#2b2440', '#171228'], gotasec: ['#b9814f', '#7a4e2d', '#4f3019'], copywriter: ['#6b4a36', '#4a3426', '#2e1f16'],
  producer: ['#e58a5a', '#b3502e', '#742c18'], intern: ['#f6dc8a', '#d9ac4a', '#a37a2a'], it: ['#5a5470', '#322e44', '#1c1a2a'], catering: ['#c46a8a', '#8f3558', '#5a1c36'] };
const pcache = new Map();
export function portrait(id) {
  if (pcache.has(id)) return pcache.get(id);
  if (CAST[id] && CAST[id].portrait) { const drawn = CAST[id].portrait(); pcache.set(id, drawn); return drawn; }
  const C = CAST[id] || CAST.gotasec, F = C.face, S = SKINS[C.skin];
  const [HI, HM, HD] = HAIRS[id] || HAIRS.gotasec;
  const top = { T: C.pal.T, t: C.pal.t, u: C.pal.u };
  const N = PORTRAIT, g = Array.from({ length: N }, () => Array(N).fill(null));
  const set = (x, y, c) => { if (x >= 0 && y >= 0 && x < N && y < N) g[y][x] = c; };
  const ell = (cx, cy, rx, ry, c, cond) => { for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 && (!cond || cond(x, y))) g[y][x] = c; };
  const rect = (x0, y0, x1, y1, c) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, c); };
  const px = (pts, c) => { for (const [x, y] of pts) set(x, y, c); };
  const WHITE = '#ffffff', EYE = '#1b1830', GOLD = '#f2c14e';

  // shoulders and neck
  ell(16, 34, 15, 8, top.t); ell(11, 33, 8, 6, top.T, (x, y) => y <= 28 && x <= 14); ell(24, 35, 8, 7, top.u, (x) => x >= 22);
  rect(13, 24, 19, 27, S.c);
  if (F.top === 'tee') ell(16, 27, 4, 2, S.c);
  if (F.top === 'suit') { for (let y = 26; y < N; y++) rect(16 - (y - 25), y, 16 + (y - 25), y, WHITE); rect(15, 27, 17, 31, '#e04848'); px([[17, 29], [17, 30], [17, 31]], '#a32a2a'); }
  if (F.top === 'blazer') { for (let y = 26; y < N; y++) rect(16 - (y - 25), y, 16 + (y - 25), y, WHITE); px([[15, 29], [16, 30], [17, 29]], GOLD); }
  if (F.top === 'vest') { rect(11, 26, 21, 27, WHITE); for (let y = 28; y < N; y++) rect(16 - Math.max(0, 31 - y), y, 16 + Math.max(0, 31 - y), y, WHITE); }
  if (F.top === 'turtleneck') { rect(12, 24, 20, 27, top.t); rect(12, 24, 20, 24, top.T); px([[20, 25], [20, 26], [20, 27]], top.u); }
  if (F.top === 'hoodie') { px([[13, 28], [13, 29], [13, 30], [13, 31], [19, 28], [19, 29], [19, 30], [19, 31]], WHITE); }
  if (F.top === 'cardigan') { for (let y = 26; y < N; y++) rect(16 - (y - 25), y, 16 + (y - 25), y, '#fbf6ea'); px([[16, 29], [16, 31]], '#d9ccb2'); }
  if (F.top === 'lanyard') { rect(11, 26, 14, 27, WHITE); rect(18, 26, 21, 27, '#cfd3de'); for (let i = 0; i < 4; i++) px([[12 + i, 28 + i], [20 - i, 28 + i]], '#e04848'); }
  if (F.top === 'bowtie') { rect(13, 27, 19, 27, top.u); px([[13, 28], [14, 28], [13, 29], [14, 29], [18, 28], [19, 28], [18, 29], [19, 29], [14, 30], [18, 30]], INK); px([[15, 29], [16, 29], [17, 29]], INK); px([[16, 31]], top.u); }
  if (F.top === 'polo') { rect(11, 26, 14, 27, WHITE); rect(18, 26, 21, 27, '#cfd3de'); px([[16, 28], [16, 29], [16, 30], [16, 31]], WHITE); }

  // hair that sits behind the head
  if (F.hair === 'bob') { ell(16, 15, 12.6, 12.6, HM, (x, y) => y <= 25); ell(16, 15, 12.6, 12.6, HD, (x, y) => y <= 25 && x >= 25); }
  if (F.hair === 'hood') { ell(16, 14.5, 13.6, 14.2, HM); ell(10, 7, 7, 5, HI); ell(16, 14.5, 13.6, 14.2, HD, (x) => x >= 26); }

  // head
  ell(16, 15, 10, 10.5, S.b); ell(13, 13, 6, 6, S.a, (x, y) => y <= 18); ell(16, 15, 10, 10.5, S.c, (x) => x >= 24);
  if (F.hair !== 'bob' && F.hair !== 'hood') { rect(5, 15, 6, 18, S.b); px([[5, 16], [5, 17]], S.c); rect(25, 15, 26, 18, S.c); }
  if (F.hair === 'hood') { for (let y = 5; y <= 25; y++) for (let x = 5; x <= 26; x++) { const d = ((x - 16) / 10) ** 2 + ((y - 15) / 10.5) ** 2; if (d > 0.82 && d <= 1) set(x, y, HD); } }

  // hair on top
  if (F.hair === 'cap') {
    const [c1, c2, c3, c4] = F.cap;
    rect(6, 11, 7, 15, F.sides[0]); px([[7, 12], [7, 13], [7, 14], [7, 15]], F.sides[1]); rect(24, 11, 25, 15, F.sides[1]);
    ell(16, 10, 10.3, 9, c2, (x, y) => y <= 10); ell(12, 6, 5.5, 4, c1, (x, y) => y <= 9); ell(16, 10, 10.3, 9, c3, (x, y) => y <= 10 && x >= 22);
    px([[15, 0], [16, 0]], c3); for (let y = 2; y <= 10; y++) set(16, y, c3);
    rect(14, 5, 17, 7, '#ffd24d'); px([[14, 5], [17, 7]], c2);
    ell(16, 11.6, 11.6, 2.2, c3); ell(16, 12.4, 11, 1.3, c4);
  }
  if (F.hair === 'sidepart' || F.hair === 'bun') {
    ell(16, 9, 10.6, 7.2, HM, (x, y) => y <= 9); ell(11, 6, 5.5, 2.6, HI); ell(16, 9, 10.6, 7.2, HD, (x, y) => y <= 9 && x >= 23);
    rect(6, 9, 7, 14, HM); rect(24, 9, 25, 14, HD);
    if (F.hair === 'sidepart') { for (let y = 3; y <= 8; y++) set(20, y, HD); ell(12, 9.5, 8, 2.4, HM); ell(10, 9, 4, 1.2, HI); }
    else { for (let y = 3; y <= 9; y++) set(16, y, HD); ell(11, 10, 5, 1.6, HM); ell(21, 10, 5, 1.6, HM); ell(16, 2.2, 4.2, 3, HM); ell(14.5, 1.4, 2, 1.2, HI); ell(18, 3, 2, 1.6, HD); }
  }
  if (F.hair === 'flat') {
    ell(16, 9.5, 10.6, 8.5, HM, (x, y) => y <= 9 && y >= 3); rect(10, 3, 19, 3, HI); ell(16, 9.5, 10.6, 8.5, HD, (x, y) => y <= 9 && y >= 3 && x >= 23);
    rect(6, 9, 7, 12, HM); rect(24, 9, 25, 12, HD); rect(8, 10, 23, 10, HD);
  }
  if (F.hair === 'bob') {
    ell(16, 8.5, 11.2, 7, HM, (x, y) => y <= 12); ell(11, 6, 6, 3, HI); ell(16, 8.5, 11.2, 7, HD, (x, y) => y <= 12 && x >= 24);
    rect(4, 11, 7, 23, HM); rect(24, 11, 27, 23, HD); px([[10, 12], [13, 12], [18, 12], [21, 12]], HD);
    for (let y = 12; y <= 22; y += 2) set(5, y, HI);
  }
  if (F.hair === 'hood') { ell(16, 7.4, 7.2, 2.8, F.tuft, (x, y) => y >= 5 && y <= 9); }
  if (F.hair === 'balding') { rect(5, 11, 7, 17, HM); px([[5, 11], [5, 12], [6, 11]], HI); rect(24, 11, 26, 17, HD); ell(12, 7, 3.5, 1.6, mix(S.a, '#ffffff', 0.5)); }

  // nose, blush
  rect(15, 16, 16, 19, S.a); px([[17, 17], [17, 18], [17, 19], [16, 19], [14, 19]], S.c);
  px([[8, 19], [9, 19], [22, 19], [23, 19]], S.p);

  // eyes
  if (F.glasses) {
    const [fr, frd] = F.glasses;
    for (const x0 of [8, 18]) {
      rect(x0, 13, x0 + 6, 18, fr); rect(x0 + 1, 14, x0 + 5, 17, '#cfeaf2');
      px([[x0, 13], [x0 + 6, 13], [x0, 18], [x0 + 6, 18]], S.b);
      px([[x0 + 1, 13], [x0 + 2, 13]], frd);
      rect(x0 + 2, 15, x0 + 4, 16, WHITE); px([[x0 + 3, 15], [x0 + 3, 16]], EYE); px([[x0 + 1, 14], [x0 + 2, 14]], WHITE);
    }
    px([[15, 14], [16, 14], [17, 14]], fr); px([[6, 14], [7, 14], [25, 14], [26, 14]], frd);
  } else {
    for (const x0 of [10, 20]) {
      rect(x0, 14, x0 + 2, 16, WHITE); px([[x0 + 1, 14], [x0 + 1, 15], [x0 + 1, 16]], EYE);
      rect(x0, 13, x0 + 2, 13, EYE); rect(x0 - 1, 11, x0 + 3, 11, HD);
    }
    if (F.mouth === 'lipstick') px([[9, 13], [23, 13]], EYE); // lashes
  }

  // mouth
  const M = '#7a2f2a';
  if (F.mouth === 'flat') { rect(13, 22, 19, 22, M); }
  if (F.mouth === 'smile') { rect(13, 22, 19, 22, M); px([[12, 21], [20, 21]], M); }
  if (F.mouth === 'lipstick') { rect(13, 22, 19, 22, '#d8383a'); px([[12, 21], [20, 21]], '#d8383a'); rect(14, 23, 18, 23, '#9c1f2b'); }
  if (F.mouth === 'grin') { rect(11, 21, 21, 23, WHITE); rect(11, 20, 21, 20, M); rect(12, 24, 20, 24, M); px([[10, 21], [22, 21], [11, 23], [21, 23]], M); px([[14, 22], [18, 22]], '#cfd3de'); }
  if (F.mouth === 'open') { ell(16, 22.2, 4, 2.4, M); rect(14, 21, 18, 21, WHITE); rect(15, 23, 17, 23, '#e07a6a'); }
  if (F.earrings) px([[5, 19], [5, 20], [26, 19], [26, 20]], GOLD);

  // beard
  if (F.beard) {
    const [b1, b2, b3, b4] = F.beard;
    ell(16, 24, 10, 8.5, b2, (x, y) => y >= 19); rect(6, 17, 8, 21, b2); rect(23, 17, 25, 21, b2);
    ell(11, 24, 5, 6, b1, (x, y) => y >= 20 && (x + y) % 3 !== 0); ell(21, 26, 5, 6, b3, (x, y) => x >= 20 && (x - y) % 3 !== 0);
    ell(16, 31, 7, 2.5, b3);
    ell(16, 20.6, 5.5, 1.9, b1); for (let x = 13; x <= 19; x++) set(x, 22, b3); for (let x = 14; x <= 18; x++) set(x, 23, b4); px([[15, 21], [16, 21], [17, 21]], b2);
    px([[8, 19], [9, 19], [22, 19], [23, 19]], S.p);
  }

  // black outline
  const rows = [];
  for (let y = 0; y < N; y++) {
    let row = '';
    for (let x = 0; x < N; x++) {
      if (g[y][x]) { row += key(g[y][x]); continue; }
      const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => g[y + b] && g[y + b][x + a]);
      row += near ? key(INK) : '.';
    }
    rows.push(row);
  }
  pcache.set(id, rows);
  return rows;
}

// ------------------------------------------------- 16-bit pass on tiles ----
// Black outlines become a dark shade of whatever they wrap, and things on the floor get a soft shadow.
function soften(rows, shadow = false) {
  const h = rows.length, w = rows[0].length;
  const g = rows.map((r) => [...r]);
  const out = g.map((r) => [...r]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (g[y][x] !== 'k') continue;
    const near = [[0, -1], [-1, 0], [1, 0], [0, 1]].map(([a, b]) => g[y + b] && g[y + b][x + a]).filter((c) => c && c !== 'k' && c !== '.');
    if (near.length) out[y][x] = key(mix(PALETTE[near[0]], '#14121f', 0.58));
    else out[y][x] = key('#242138');
  }
  if (shadow) for (let x = 0; x < w; x++) {
    let low = -1;
    for (let y = 0; y < h; y++) if (g[y][x] !== '.') low = y;
    if (low >= 0 && low < h - 1) out[low + 1][x] = SHADOW.m;
  }
  return out.map((r) => r.join(''));
}

// ------------------------------------------------------------ painters -----
// Bigger pieces are painted with shapes, then inked: any empty pixel touching colour becomes outline.
function canvas(w, h) {
  const px = Array.from({ length: h }, () => Array(w).fill('.'));
  const set = (x, y, c) => { x = Math.round(x); y = Math.round(y); if (x >= 0 && y >= 0 && x < w && y < h) px[y][x] = c; };
  return {
    px, set,
    disc(cx, cy, r, c) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if ((x - cx) ** 2 + (y - cy) ** 2 <= r * r) px[y][x] = c; },
    rect(x0, y0, x1, y1, c) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) set(x, y, c); },
    shade(test, from, to) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (px[y][x] === from && test(x, y)) px[y][x] = to; },
    ink() {
      const out = px.map((r) => [...r]);
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (px[y][x] !== '.') continue;
        const near = [[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => px[y + b] && px[y + b][x + a] && px[y + b][x + a] !== '.');
        if (near) out[y][x] = 'k';
      }
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px[y][x] = out[y][x];
    },
    rows() { return px.map((r) => r.join('')); },
  };
}

// The Brainstorm: a storm cloud that has been in the room six weeks. Ideas rain out of it as sticky notes.
function brainstorm(frame) {
  const c = canvas(32, 32);
  const bob = frame ? 1 : 0;
  // the idea bulb on top, lit on one frame
  c.disc(15.5, 3, 3, frame ? 'y' : 'o');
  c.rect(14, 6, 17, 7, 'm');
  // the cloud: round puffs, scalloped underneath
  c.disc(8.5, 15 + bob, 5.5, 'w');
  c.disc(15.5, 13 + bob, 7, 'w');
  c.disc(22.5, 15 + bob, 5.5, 'w');
  c.disc(11.5, 17 + bob, 5, 'w');
  c.disc(19.5, 17 + bob, 5, 'w');
  for (const [px, py] of [[7, 20], [12.5, 21.5], [18.5, 21.5], [24, 20]]) c.disc(px, py + bob, 2.6, 'w');
  c.shade((x, y) => y >= 17 + bob, 'w', 'l');
  c.shade((x, y) => y >= 21 + bob, 'l', 'm');
  c.ink();
  if (frame) for (const [x, y] of [[10, 1], [21, 1], [9, 4], [22, 4]]) c.set(x, y, 'y'); // rays
  // face
  const ey = 13 + bob;
  for (const ex of [10, 19]) { c.rect(ex, ey, ex + 2, ey + 2, 'k'); c.set(ex + (frame ? 2 : 0), ey, 'w'); }
  for (const [x, y] of [[8, -3], [9, -3], [10, -2], [11, -2], [12, -1]]) { c.set(x, ey + y, 'k'); c.set(31 - x, ey + y, 'k'); }
  c.rect(12, 18 + bob, 19, 20 + bob, 'k');
  c.rect(13, 19 + bob, 18, 19 + bob, frame ? 'r' : 'R');
  for (const tx of [13, 15, 17]) c.set(tx, 18 + bob, 'w');
  // lightning, one side then the other
  const bolt = [[5, 25], [4, 26], [3, 27], [4, 27], [5, 27], [4, 28], [3, 29], [2, 30]];
  for (const [x, y] of bolt) c.set(frame ? x : 31 - x, y, 'y');
  // sticky notes falling
  const notes = [[9, 27, 'y'], [14, 28, 'c'], [20, 27, 'o'], [25, 29, 'y']];
  for (const [x, y, col] of notes) {
    const yy = y + (frame ? 1 : -1);
    c.rect(x - 1, yy - 1, x + 2, yy + 2, 'k');
    c.rect(x, yy, x + 1, yy + 1, col);
  }
  return c.rows();
}

export const BIG = {
  brainstorm: { w: 32, h: 32, frames: [brainstorm(0), brainstorm(1)] },
};

// ---------------------------------------------------------------- icons ----
function slash() {
  const c = canvas(16, 16);
  for (let i = 0; i < 13; i++) { c.set(14 - i, 1 + i, 'w'); c.set(13 - i, 1 + i, 'w'); c.set(14 - i, 2 + i, 'c'); }
  return c.rows();
}
function flake() {
  const c = canvas(16, 16);
  for (let i = -6; i <= 6; i++) { c.set(8 + i, 8, 'c'); c.set(8, 8 + i, 'c'); }
  for (let i = -4; i <= 4; i++) { c.set(8 + i, 8 + i, 'c'); c.set(8 + i, 8 - i, 'c'); }
  for (const [x, y] of [[8, 3], [7, 2], [9, 2], [8, 13], [7, 14], [9, 14], [3, 8], [2, 7], [2, 9], [13, 8], [14, 7], [14, 9]]) c.set(x, y, 'w');
  c.set(8, 8, 'w');
  return c.rows();
}

export const ICONS = {
  storm: [
    '................',
    '.....kkkk.......',
    '....kwwwwkkk....',
    '..kkwwwwwwwwk...',
    '.kwwwwwwwwwwwk..',
    '.kwwlwwwwwlwwk..',
    '.kllllwwlllllk..',
    '..kkkkkkkkkkk...',
    '......kyyk......',
    '.....kyyk.......',
    '....kyyyyk......',
    '......kyyk......',
    '.....kyk........',
    '.....kk.........',
    '................',
    '................',
  ],
  crystal: [
    '................',
    '.......kk.......',
    '......kcck......',
    '.....kcwcck.....',
    '....kcwccbbk....',
    '....kcwccbbk....',
    '....kccccbbk....',
    '....kccccbbk....',
    '....kccccbbk....',
    '....kccccbbk....',
    '.....kccbbk.....',
    '......kcbk......',
    '.......kk.......',
    ...blank(3),
  ],
  heart: [
    ...blank(2),
    '...kkk...kkk....',
    '..krrrk.krrrk...',
    '.krwrrrkrrrrrk..',
    '.krwrrrrrrrrrk..',
    '.krrrrrrrrrrrk..',
    '..krrrrrrrrrk...',
    '...krrrrrrrk....',
    '....krrrrrk.....',
    '.....krrrk......',
    '......krk.......',
    '.......k........',
    ...blank(3),
  ],
  cut: slash(),
  note: [
    ...blank(2),
    '...kkkkkkkkkk...',
    '...kyyyyyyyyk...',
    '...kykkkkkkyk...',
    '...kyyyyyyyyk...',
    '...kykkkkyyyk...',
    '...kyyyyyyyyk...',
    '...kykkkkkyyk...',
    '...kyyyyyyyyk...',
    '...kyyyyyykk....',
    '...kyyyyykk.....',
    '...kkkkkkk......',
    ...blank(3),
  ],
  snowflake: flake(),
  invite: [
    ...blank(2),
    '..kkkkkkkkkkkk..',
    '..krrrrrrrrrrk..',
    '..krwrrrrrrwrk..',
    '..kkkkkkkkkkkk..',
    '..kwwwwwwwwwwk..',
    '..kwkwkwkwkwwk..',
    '..kwwwwwwwwwwk..',
    '..kwkwkwrwkwwk..',
    '..kwwwwwwwwwwk..',
    '..kwkwkwkwwwwk..',
    '..kkkkkkkkkkkk..',
    ...blank(3),
  ],
  // The save button under a finished card: a 3.5-inch disk (2 Dec; Jason's idea, no words on the button).
  floppy: [
    '................',
    '.kkkkkkkkkkkkk..',
    '.kbblllllllbbkk.',
    '.kbblllhhllbbbk.',
    '.kbblllhhllbbbk.',
    '.kbblllllllbbbk.',
    '.kbbbbbbbbbbbbk.',
    '.kbbbbbbbbbbbbk.',
    '.kbwwwwwwwwwwbk.',
    '.kbwmmmmmmmmwbk.',
    '.kbwwwwwwwwwwbk.',
    '.kbwmmmmmmwwwbk.',
    '.kbwwwwwwwwwwbk.',
    '.kbwwwwwwwwwwbk.',
    '.kkkkkkkkkkkkkk.',
    '................',
  ],
  // Headphones, for the Technologist's flourish on the team screen.
  phones: [
    ...blank(2),
    '....kkkkkkkk....',
    '...kyyyyyyyyk...',
    '..kyykkkkkkyyk..',
    '..kykk....kkyk..',
    '..kyk......kyk..',
    '.kkyk......kykk.',
    '.kooyk....kyook.',
    '.kooyk....kyook.',
    '.kooyk....kyook.',
    '.kkkk......kkkk.',
    ...blank(4),
  ],
};

// ===================================================================================
// The 16-bit world: rooms, bosses, icons and the card. Painted with a few simple tools
// (rectangles, ellipses, pixels), then given a black outline and a soft shadow, to match
// the hand-drawn cast. Names, sizes and shapes are a contract with the engine.
//   TILES (16x16), ICONS (16x16)
//   BIG: brainstorm, deadline (32x32), committee, aligned (48x32), tweak (16x16); each { w, h, frames: [rows, rows] }
//   cardBg(id)     -> CARD_H rows of CARD_W characters, opaque. ids: night | candy | paper | wrap | sweater | fire | frost | city | tinsel
//   PICS           -> card pictures drawn only for the card, { w, h, rows }: snowman | menorah (40 wide) | globe | ginger | gotasec (40 wide)
//   cardFinish(id) -> CARD_H rows of CARD_W characters, mostly transparent, drawn on top. ids: gold | lights | ribbon | cane | dreidels | stamp | neon | snow | confetti
// ===================================================================================
export const CARD_W = 160;
export const CARD_H = 112;

const WOOD = ['#e0a878', '#b9794a', '#8a5530', '#5e3a22'];
const METAL = ['#e6e8f0', '#b9bccb', '#7d8196', '#4c5068'];
const CARPET = ['#7c84a6', '#6a7194', '#5b6285'];
const CREAM = ['#fbf6ea', '#efe6d2', '#d9ccb2'];
const NAVYS = ['#2a3566', '#1f2a56', '#161d40'];
const GLASS = ['#3a4c96', '#2b3a78', '#1c2755'];
const SCREEN = ['#d6f4fa', '#8fd6e6', '#56a5c0'];
const LEAF = ['#7fd69a', '#3fa66a', '#23704a', '#154a33'];
const CLAY = ['#f7a45a', '#dd6f2c', '#a8461a'];
const RED = ['#ff7a7a', '#d8383a', '#9c1f2b'];
const GOLD = ['#ffe58a', '#f2c14e', '#b8862b'];
const BLUE = ['#7fa2ff', '#3b6fd6', '#27478f'];
const WHITE = '#ffffff';

// A small canvas of colours (hex strings, or null for empty).
function paint(w = 16, h = 16) {
  const g = Array.from({ length: h }, () => Array(w).fill(null));
  const ok = (x, y) => x >= 0 && y >= 0 && x < w && y < h;
  const T = {
    w, h, g,
    p(x, y, c) { x = Math.round(x); y = Math.round(y); if (ok(x, y)) g[y][x] = c; return T; },
    r(x0, y0, x1, y1, c) { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) T.p(x, y, c); return T; },
    e(cx, cy, rx, ry, c, cond) { for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2 <= 1 && (!cond || cond(x, y))) g[y][x] = c; return T; },
    pts(list, c) { for (const [x, y] of list) T.p(x, y, c); return T; },
    // 3-tone box: light top and left edge, dark bottom and right edge
    box(x0, y0, x1, y1, [hi, mid, lo]) { T.r(x0, y0, x1, y1, mid); T.r(x0, y0, x1, y0, hi); T.r(x0, y0, x0, y1, hi); T.r(x0, y1, x1, y1, lo); T.r(x1, y0, x1, y1, lo); return T; },
    // black outline around everything painted so far (only into empty pixels)
    ink(c = INK) {
      const add = [];
      for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
        if (g[y][x]) continue;
        if ([[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => ok(x + a, y + b) && g[y + b][x + a] && g[y + b][x + a] !== SHADOW.hex)) add.push([x, y]);
      }
      for (const [x, y] of add) g[y][x] = c;
      return T;
    },
    // soft shadow on the floor under the lowest painted pixel of each column
    shade() {
      for (let x = 0; x < w; x++) { let low = -1; for (let y = 0; y < h; y++) if (g[y][x]) low = y; if (low >= 0 && low < h - 1) g[low + 1][x] = SHADOW.hex; }
      return T;
    },
    rows() { return g.map((row) => row.map((c) => (c ? key(c) : '.')).join('')); },
  };
  return T;
}
SHADOW.hex = 'rgba(20,18,31,0.28)';
const rnd = (seed) => { let s = seed >>> 0; return () => { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; return s / 4294967296; }; };

// ---- floors and walls ----
function carpet(seed) {
  const t = paint().r(0, 0, 15, 15, CARPET[1]); const R = rnd(seed);
  for (let i = 0; i < 26; i++) t.p(Math.floor(R() * 16), Math.floor(R() * 16), R() < 0.5 ? CARPET[0] : CARPET[2]);
  t.r(15, 0, 15, 15, CARPET[2]); t.r(0, 15, 15, 15, CARPET[2]); // carpet-tile seams
  return t;
}
function rugTile() {
  const t = paint().r(0, 0, 15, 15, RED[1]);
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const d = (Math.abs((x % 8) - 3.5) + Math.abs((y % 8) - 3.5)); if (d === 3) t.p(x, y, RED[2]); if (d < 1.5) t.p(x, y, GOLD[1]); }
  for (let i = 0; i < 16; i += 8) { t.p(i + 7, 7, RED[0]); t.p(7, i + 7, RED[0]); }
  return t;
}
function matTile() {
  const t = paint().r(0, 0, 15, 15, LEAF[2]);
  for (let i = 0; i < 16; i += 4) { t.r(i, 0, i, 15, LEAF[1]); t.r(0, i, 15, i, LEAF[1]); }
  t.p(0, 0, LEAF[0]).p(8, 8, LEAF[0]).p(8, 0, LEAF[0]).p(0, 8, LEAF[0]);
  return t;
}
function wallBase() {
  const t = paint().r(0, 0, 15, 11, CREAM[0]);
  t.r(0, 0, 15, 0, CREAM[2]); t.r(0, 9, 15, 11, CREAM[1]); t.r(0, 12, 15, 12, CREAM[2]);
  t.r(0, 13, 15, 13, WOOD[0]); t.r(0, 14, 15, 14, WOOD[1]); t.r(0, 15, 15, 15, WOOD[2]);
  return t;
}
function wallTopTile() {
  return paint().r(0, 0, 15, 15, NAVYS[2]).r(0, 11, 15, 12, NAVYS[1]).r(0, 13, 15, 13, NAVYS[0]).r(0, 14, 15, 14, NAVYS[1]).r(0, 15, 15, 15, INK);
}
function windowTile() {
  const t = wallBase();
  t.r(1, 1, 14, 11, INK); t.box(2, 2, 13, 10, METAL); t.r(3, 3, 12, 9, GLASS[2]); t.r(3, 3, 12, 5, GLASS[1]);
  t.r(7, 3, 8, 9, METAL[1]); t.r(3, 6, 12, 6, METAL[1]);
  t.pts([[4, 4], [10, 3], [11, 5], [5, 8], [9, 8], [12, 7]], WHITE).pts([[6, 5], [3, 7], [11, 8]], '#9fd6ff');
  t.r(3, 9, 6, 9, WHITE).r(9, 9, 12, 9, WHITE); // snow on the sill
  return t;
}
function boardTile(left) {
  const t = wallBase();
  const x0 = left ? 2 : 0, x1 = left ? 15 : 13;
  t.r(x0, 1, x1, 11, INK); t.r(left ? x0 + 1 : x0, 2, left ? x1 : x1 - 1, 10, WHITE);
  t.r(left ? x0 + 1 : x0, 2, left ? x1 : x1 - 1, 2, METAL[1]); t.r(left ? x0 + 1 : x0, 10, left ? x1 : x1 - 1, 10, METAL[1]);
  const C = (x, y, c) => t.pts([[x + 1, y], [x + 2, y], [x, y + 1], [x, y + 2], [x + 1, y + 3], [x + 2, y + 3]], c);
  if (left) { C(5, 4, RED[1]); C(11, 4, LEAF[1]); t.r(5, 9, 8, 9, BLUE[1]); t.r(10, 9, 14, 9, BLUE[1]); }
  else { C(3, 4, GOLD[2]); t.r(8, 4, 11, 4, BLUE[1]); t.r(8, 6, 10, 6, BLUE[1]); t.r(1, 9, 5, 9, BLUE[1]); t.p(11, 9, RED[1]).p(12, 9, LEAF[1]); }
  return t;
}
function elevatorTile() {
  const t = wallBase();
  t.r(1, 2, 14, 15, INK); t.box(2, 3, 7, 15, METAL); t.box(8, 3, 13, 15, METAL); t.r(4, 5, 4, 13, METAL[0]); t.r(10, 5, 10, 13, METAL[0]);
  t.r(6, 0, 9, 1, INK); t.p(7, 1, GOLD[0]).p(8, 1, GOLD[1]);
  return t;
}
function elevatorOpenTile() {
  const t = wallBase();
  t.r(1, 2, 14, 15, INK); t.r(2, 3, 13, 15, GOLD[0]); t.r(2, 3, 13, 4, GOLD[1]); t.r(4, 5, 11, 15, '#fff6d8'); t.r(2, 14, 13, 15, GOLD[1]);
  t.box(2, 3, 3, 15, METAL); t.box(12, 3, 13, 15, METAL);
  t.r(6, 0, 9, 1, INK); t.p(7, 1, LEAF[0]).p(8, 1, LEAF[0]);
  return t;
}
function arrowIcon() {
  const t = paint();
  t.r(6, 2, 9, 8, GOLD[1]); t.r(6, 2, 6, 8, GOLD[0]); for (let i = 0; i < 5; i++) t.r(3 + i, 9 + i, 12 - i, 9 + i, i > 2 ? GOLD[2] : GOLD[1]); t.p(3, 9, GOLD[0]).p(4, 9, GOLD[0]);
  return t.ink();
}
function shelfTile(left) {
  const t = wallBase();
  for (const y of [5, 11]) { t.r(0, y, 15, y, WOOD[1]); t.r(0, y + 1, 15, y + 1, WOOD[3]); }
  const can = (x, y, c) => { t.r(x, y - 3, x + 2, y - 1, c[1]); t.r(x, y - 3, x, y - 1, c[0]); t.r(x, y - 4, x + 2, y - 4, METAL[1]); };
  const roll = (x, y, hgt) => { t.r(x, y - hgt, x + 1, y - 1, CREAM[0]); t.p(x + 1, y - hgt, CREAM[2]); t.r(x + 1, y - hgt + 1, x + 1, y - 1, CREAM[2]); };
  if (left) { can(1, 5, RED); can(5, 5, BLUE); can(9, 5, GOLD); roll(13, 5, 4); roll(2, 11, 4); roll(5, 11, 3); t.box(8, 8, 13, 10, WOOD); }
  else { roll(1, 5, 4); roll(4, 5, 3); can(7, 5, LEAF); can(11, 5, RED); t.box(1, 8, 6, 10, WOOD); can(8, 11, BLUE); can(12, 11, GOLD); }
  return t;
}
function clockTile() {
  const t = wallBase();
  t.e(7.5, 6, 5.6, 5.6, INK); t.e(7.5, 6, 4.6, 4.6, WHITE); t.e(7.5, 6, 4.6, 4.6, METAL[0], (x, y) => x + y > 17);
  t.pts([[7, 2], [8, 2], [3, 6], [12, 6], [7, 10], [8, 10]], METAL[2]);
  t.r(7, 3, 7, 6, INK); t.r(8, 6, 10, 6, INK); t.p(8, 7, RED[1]).p(9, 8, RED[1]);
  return t;
}
function backdropTile(left) {
  const t = wallBase();
  t.r(0, 1, 15, 1, METAL[2]); t.r(0, 2, 15, 2, METAL[3]);
  const x0 = left ? 2 : 0, x1 = left ? 15 : 13;
  t.r(x0, 3, x1, 15, '#bfe9d8'); t.r(x0, 3, x1, 4, '#9fd4c0'); t.r(x0, 14, x1, 15, '#d8f5ea');
  t.r(left ? 1 : 14, 1, left ? 1 : 14, 15, METAL[3]);
  if (!left) t.pts([[4, 7], [5, 6], [6, 7], [5, 8]], WHITE);
  return t;
}
function screenTile(part) {
  const t = wallBase();
  const x0 = part === 'L' ? 1 : 0, x1 = part === 'R' ? 14 : 15;
  t.r(x0, 1, x1, 12, INK); t.r(part === 'L' ? 2 : 0, 2, part === 'R' ? 13 : 15, 11, NAVYS[2]);
  t.r(part === 'L' ? 2 : 0, 2, part === 'R' ? 13 : 15, 2, NAVYS[0]);
  if (part === 'M') t.r(6, 13, 9, 13, METAL[3]);
  if (part === 'R') t.p(12, 11, LEAF[0]);
  return t;
}

// ---- things on the floor ----
function plantTile() {
  const t = paint();
  t.r(5, 10, 10, 10, CLAY[0]); t.r(5, 11, 10, 13, CLAY[1]); t.r(6, 14, 9, 14, CLAY[2]); t.r(10, 11, 10, 13, CLAY[2]); t.r(5, 10, 5, 12, CLAY[0]);
  t.e(7.5, 5.5, 4.6, 4.2, LEAF[1]); t.e(4.5, 5, 2, 2.6, LEAF[1]); t.e(11, 6, 2, 2.6, LEAF[2]); t.e(7.5, 2.5, 2.2, 2, LEAF[1]);
  t.pts([[5, 3], [6, 2], [7, 4], [4, 5], [8, 6], [6, 6]], LEAF[0]); t.pts([[10, 5], [11, 7], [9, 8], [8, 9], [12, 6], [7, 8]], LEAF[2]); t.pts([[9, 3], [10, 8]], LEAF[3]);
  return t.ink().shade();
}
function coffeeTile() {
  const t = paint();
  t.box(1, 10, 14, 14, WOOD); t.r(1, 10, 14, 10, WOOD[0]); t.r(1, 13, 14, 14, WOOD[2]);
  t.box(4, 1, 11, 9, METAL); t.r(5, 2, 10, 4, INK); t.r(6, 3, 9, 3, SCREEN[1]); t.p(6, 3, SCREEN[0]);
  t.p(5, 6, RED[1]).p(7, 6, GOLD[1]).p(9, 6, LEAF[1]);
  t.r(6, 7, 9, 9, METAL[3]); t.r(7, 8, 8, 9, WHITE); t.p(8, 9, METAL[1]);
  return t.ink().shade();
}
// The office menorah, on a sideboard under the bullpen's windows (2 Dec). Two tiles wide (32x16). It keeps
// the card's menorah (PICS.menorah) in mind: gold, blue and cream candles turn about, the shamash a head
// taller in the middle. At this size the card's ringed arms run together, so the candles stand on one gold
// bar that curves in to the stem. n = how many of the eight candles are in it tonight (1..8), set in from
// the right as you face it; the shamash is always there. MENORAH.flames(n) says where the flames are, so
// the room can make them flicker and glow.
const MEN = { xs: [1, 4, 7, 10, 20, 23, 26, 29], w: 32 };   // the left pixel of each two-pixel candle
function menorahTable(n) {
  const t = paint(MEN.w, 16);
  // the sideboard: a wooden top with a blue runner under the menorah
  t.r(0, 12, 31, 12, WOOD[0]); t.r(0, 13, 31, 14, WOOD[1]); t.r(0, 14, 31, 14, WOOD[2]); t.r(1, 15, 2, 15, WOOD[3]); t.r(29, 15, 30, 15, WOOD[3]);
  t.r(7, 12, 24, 12, BLUE[1]); t.p(7, 12, BLUE[0]); t.p(24, 12, BLUE[2]);
  // the bar the candles stand on, curving in to the stem, and the foot
  t.r(1, 6, 30, 6, GOLD[1]); t.r(1, 6, 15, 6, GOLD[0]);
  t.r(5, 7, 26, 7, GOLD[1]); t.r(26, 7, 26, 7, GOLD[2]); t.r(10, 8, 21, 8, GOLD[1]); t.r(20, 8, 21, 8, GOLD[2]);
  t.r(15, 9, 16, 10, GOLD[1]); t.r(15, 9, 15, 10, GOLD[0]);
  t.r(11, 11, 20, 11, GOLD[1]); t.r(11, 11, 15, 11, GOLD[0]); t.r(19, 11, 20, 11, GOLD[2]);
  MEN.xs.forEach((x, i) => {
    if (i < 8 - n) { t.r(x, 5, x + 1, 5, GOLD[1]); t.p(x, 5, GOLD[0]); return; }   // an empty cup: tonight's candles go in from the right
    const C = i % 2 ? CREAM : BLUE;
    t.r(x, 3, x + 1, 5, C[0]); t.r(x + 1, 3, x + 1, 5, C === CREAM ? CREAM[2] : BLUE[1]);
    t.r(x, 2, x + 1, 2, CLAY[0]); t.p(x, 1, GOLD[0]);
  });
  t.r(15, 1, 16, 5, CREAM[0]); t.r(16, 1, 16, 5, CREAM[2]);              // the shamash, a head taller
  t.r(15, 0, 16, 0, CLAY[0]);
  return t.ink().shade().rows();
}
export const MENORAH = {
  // The flames in the two-tile picture, [x, y] of the top-left of each (two pixels wide): the shamash first,
  // then tonight's candles.
  flames: (n) => [[15, 0], ...MEN.xs.filter((_, i) => i >= 8 - n).map((x) => [x, 1])],
  nights: [1, 2, 3, 4, 5, 6, 7, 8],
};

function treeTile() {
  const t = paint();
  t.r(7, 12, 8, 13, WOOD[2]); t.r(5, 14, 10, 14, RED[1]); t.r(5, 14, 6, 14, RED[0]); t.r(10, 14, 10, 14, RED[2]);
  for (const [y0, y1, half] of [[2, 4, 2], [4, 7, 3.5], [7, 11, 5.5]]) for (let y = y0; y <= y1; y++) { const w = Math.round(1 + ((y - y0) / (y1 - y0)) * half); t.r(8 - w, y, 7 + w, y, LEAF[1]); t.p(7 + w, y, LEAF[2]); t.p(8 - w, y, LEAF[0]); }
  t.r(3, 11, 12, 11, LEAF[2]); t.r(5, 7, 10, 7, LEAF[2]); t.r(6, 4, 9, 4, LEAF[2]);
  t.pts([[6, 5], [10, 9], [4, 10]], RED[1]).pts([[9, 6], [6, 9], [11, 10]], GOLD[1]).pts([[8, 8], [5, 6]], SCREEN[1]).pts([[7, 3], [8, 10]], WHITE);
  t.r(7, 0, 8, 1, GOLD[1]); t.p(7, 0, GOLD[0]).p(6, 1, GOLD[1]).p(9, 1, GOLD[1]);
  return t.ink().shade();
}
// The bullpen's tree, two tiles tall (Jason, 1 Dec: beside the two-tile menorah the one-tile tree looked slight).
// Its top half is drawn over the wall, its bottom half stands on the floor. The card's Festive tree is still `tree`.
function tallTree() {
  const t = paint(16, 32);
  t.r(7, 26, 8, 28, WOOD[2]); t.p(8, 27, WOOD[3]);                                            // trunk
  t.r(4, 29, 11, 30, RED[1]); t.r(4, 29, 11, 29, RED[0]); t.r(10, 30, 11, 30, RED[2]);       // skirt
  const tiers = [[4, 8, 1, 3], [9, 13, 2, 4.5], [14, 19, 3, 6], [20, 25, 4, 7]];   // each tier: rows, then half-width top to bottom
  for (const [y0, y1, a, half] of tiers) for (let y = y0; y <= y1; y++) {
    const w = Math.round(a + ((y - y0) / (y1 - y0)) * (half - a));
    t.r(8 - w, y, 7 + w, y, LEAF[1]); t.p(7 + w, y, LEAF[2]); t.p(8 - w, y, LEAF[0]);
    if (y === y1) t.r(8 - w + 1, y, 7 + w, y, LEAF[2]);                                       // the shadow under each tier
  }
  t.pts([[6, 7], [10, 11], [4, 17], [9, 16], [12, 23], [6, 22]], RED[1]);
  t.pts([[9, 6], [6, 11], [11, 17], [3, 23], [8, 21]], GOLD[1]);
  t.pts([[8, 10], [5, 15], [10, 22], [7, 17]], SCREEN[1]);
  t.pts([[7, 5], [9, 14], [5, 20], [11, 20]], WHITE);
  t.r(7, 1, 8, 3, GOLD[1]); t.p(7, 1, GOLD[0]); t.r(6, 2, 9, 2, GOLD[1]); t.p(6, 2, GOLD[0]); t.p(9, 2, GOLD[2]);   // the star
  return t.ink().shade().rows();
}
const TALL_TREE = tallTree();

function deskTile(kind) {
  const t = paint();
  t.r(0, 8, 15, 8, WOOD[0]); t.r(0, 9, 15, 10, WOOD[1]); t.r(0, 11, 15, 11, WOOD[2]); t.r(0, 12, 15, 14, WOOD[2]); t.r(0, 14, 15, 14, WOOD[3]);
  t.r(2, 12, 13, 12, WOOD[3]); t.r(3, 13, 12, 14, null); t.r(1, 13, 2, 15, WOOD[3]); t.r(13, 13, 14, 15, WOOD[3]);
  if (kind === 'pc') {
    t.r(3, 1, 12, 6, METAL[3]); t.r(4, 2, 11, 5, SCREEN[1]); t.r(4, 2, 11, 2, SCREEN[0]); t.pts([[5, 3], [6, 3], [5, 4]], WHITE); t.r(9, 4, 10, 4, SCREEN[2]);
    t.r(7, 7, 8, 7, METAL[2]); t.r(4, 9, 11, 9, METAL[0]); t.r(4, 10, 11, 10, METAL[1]); t.p(13, 9, METAL[1]);
  } else {
    t.r(2, 9, 6, 10, WHITE); t.r(3, 9, 5, 9, METAL[1]); t.r(8, 9, 9, 10, GOLD[1]); t.p(8, 9, GOLD[0]);
    t.r(11, 5, 13, 8, RED[1]); t.r(11, 5, 11, 8, RED[0]); t.p(14, 6, RED[2]).p(14, 7, RED[2]); t.r(11, 5, 13, 5, WHITE);
  }
  return t.ink();
}
function chairTile() {
  const t = paint();
  t.box(4, 2, 11, 7, BLUE); t.r(5, 3, 10, 3, BLUE[0]); t.r(3, 8, 12, 9, BLUE[1]); t.r(3, 8, 12, 8, BLUE[0]); t.r(12, 8, 12, 9, BLUE[2]);
  t.r(7, 10, 8, 12, METAL[2]); t.r(4, 13, 11, 13, METAL[3]); t.pts([[3, 14], [7, 14], [8, 14], [12, 14]], INK);
  return t.ink().shade();
}
function stoolTile() {
  const t = paint();
  t.e(7.5, 7, 4.5, 2.4, WOOD[1]); t.e(7.5, 6.4, 4, 1.6, WOOD[0]); t.r(4, 9, 4, 13, METAL[2]); t.r(11, 9, 11, 13, METAL[3]); t.r(7, 9, 8, 12, METAL[3]); t.r(4, 11, 11, 11, METAL[2]);
  return t.ink().shade();
}
function tableTile(part) {
  const t = paint();
  const x0 = part === 'L' ? 1 : 0, x1 = part === 'R' ? 14 : 15;
  t.r(x0, 4, x1, 4, WOOD[0]); t.r(x0, 5, x1, 9, WOOD[1]); t.r(x0, 10, x1, 10, WOOD[2]); t.r(x0, 11, x1, 12, WOOD[2]); t.r(x0, 12, x1, 12, WOOD[3]);
  for (let x = x0 + 2; x < x1; x += 5) t.p(x, 7, WOOD[0]);
  if (part === 'L') { t.r(2, 13, 3, 15, WOOD[3]); t.r(4, 6, 6, 8, GOLD[1]); t.p(4, 6, GOLD[0]); t.r(10, 5, 12, 7, RED[0]); }
  if (part === 'R') { t.r(12, 13, 13, 15, WOOD[3]); t.r(3, 6, 5, 8, SCREEN[1]); t.r(9, 5, 11, 7, GOLD[1]); t.p(9, 5, GOLD[0]); }
  if (part === 'M') { t.r(4, 5, 10, 8, WHITE); t.r(5, 6, 9, 6, METAL[1]); t.r(5, 7, 8, 7, METAL[1]); t.r(12, 6, 13, 8, RED[1]); t.p(12, 6, RED[0]); }
  return t.ink().shade();
}
function giftTile(open) {
  const t = paint();
  if (!open) {
    t.box(2, 6, 13, 13, RED); t.r(2, 6, 13, 7, RED[0]); t.r(2, 8, 13, 8, RED[2]); t.r(7, 6, 8, 13, GOLD[1]); t.r(7, 6, 7, 13, GOLD[0]);
    t.e(5.5, 4, 1.8, 1.5, GOLD[1]); t.e(9.5, 4, 1.8, 1.5, GOLD[1]); t.p(5, 3, GOLD[0]).p(9, 3, GOLD[0]); t.r(7, 4, 8, 5, GOLD[2]);
  } else {
    // Open and empty (Jason, 2 Dec: the old open look was too close to the closed one). The box sits lower with
    // its dark inside showing; the lid lies tipped against its left side; the bow is gone with the sticker.
    t.box(4, 8, 14, 14, RED); t.r(4, 8, 14, 9, '#3a1016'); t.r(5, 9, 13, 9, '#5a1820');                // box, dark inside
    t.r(4, 10, 14, 10, RED[0]); t.r(8, 10, 9, 14, GOLD[1]); t.r(8, 10, 8, 14, GOLD[0]);                // rim, ribbon down the front
    t.r(1, 5, 3, 14, RED[1]); t.r(1, 5, 1, 14, RED[0]); t.r(3, 5, 3, 14, RED[2]); t.r(1, 9, 3, 10, GOLD[1]);   // the lid, on its edge
  }
  return t.ink().shade();
}
function lightTile(left) {
  const t = paint();
  const x0 = left ? 1 : 0, x1 = left ? 15 : 14;
  t.r(x0, 5, x1, 5, WHITE); t.r(x0, 6, x1, 8, '#eafcff'); t.r(x0, 9, x1, 9, SCREEN[1]); t.r(x0, 10, x1, 11, METAL[2]); t.r(x0, 11, x1, 11, METAL[3]);
  t.r(left ? 2 : 12, 12, left ? 3 : 13, 15, METAL[3]);
  if (left) { t.box(3, 6, 5, 8, RED); t.box(8, 6, 10, 8, GOLD); t.box(12, 6, 14, 8, BLUE); } else { t.box(2, 6, 4, 8, LEAF); t.r(7, 6, 11, 7, METAL[1]); t.r(7, 6, 11, 6, WHITE); }
  return t.ink().shade();
}
function paperTile() {
  const t = paint();
  const roll = (x, y0, c, top) => { t.r(x, y0, x + 2, 13, c[0]); t.r(x + 2, y0, x + 2, 13, c[2]); t.r(x, y0, x + 2, y0, top); t.p(x + 1, y0, INK); };
  roll(3, 4, CREAM, CREAM[1]); roll(7, 2, [RED[0], RED[1], RED[2]], RED[0]); roll(10, 6, [WOOD[0], WOOD[1], WOOD[2]], WOOD[0]);
  t.r(2, 14, 13, 14, METAL[3]);
  return t.ink().shade();
}
function printerTile(left) {
  const t = paint();
  const x0 = left ? 1 : 0, x1 = left ? 15 : 14;
  t.r(x0, 3, x1, 3, METAL[0]); t.r(x0, 4, x1, 9, METAL[1]); t.r(x0, 10, x1, 13, METAL[2]); t.r(x0, 13, x1, 13, METAL[3]);
  if (left) { t.r(4, 5, 15, 6, INK); t.r(5, 1, 13, 4, WHITE); t.r(6, 2, 12, 2, METAL[1]); t.r(3, 11, 6, 11, METAL[3]); }
  else { t.r(0, 5, 9, 6, INK); t.r(11, 5, 13, 7, INK); t.p(12, 6, LEAF[0]); t.p(11, 9, RED[1]).p(13, 9, GOLD[1]); t.r(2, 10, 9, 12, WHITE); t.r(2, 12, 9, 12, CREAM[2]); }
  return t.ink().shade();
}

// Hallway wall pieces and the finish line.
function posterTile() {
  const t = wallBase();
  t.box(3, 2, 12, 10, WOOD); t.r(4, 3, 11, 9, NAVYS[0]); t.e(7.5, 5.5, 2, 2, GOLD[1]); t.r(4, 8, 11, 9, LEAF[2]); t.pts([[5, 7], [6, 6], [9, 7], [10, 6]], LEAF[1]);
  return t;
}
function doorTile(part) {
  const t = wallBase();
  const x0 = part === 'R' ? 0 : 2, x1 = part === 'L' ? 15 : 13;
  t.r(x0, 1, x1, 15, WOOD[1]); t.r(x0, 1, x1, 1, WOOD[0]); if (part !== 'R') t.r(x0, 1, x0, 15, WOOD[0]); if (part !== 'L') t.r(x1, 1, x1, 15, WOOD[3]);
  t.r(x0 + 2, 3, x1 - 2, 8, WOOD[2]); t.r(x0 + 2, 10, x1 - 2, 14, WOOD[2]);
  if (part === 'L') { t.r(15, 1, 15, 15, WOOD[3]); t.r(12, 8, 13, 9, GOLD[1]); t.p(12, 8, GOLD[0]); }
  else if (part === 'R') { t.r(2, 8, 3, 9, GOLD[1]); t.p(2, 8, GOLD[0]); }
  else { t.r(10, 8, 11, 9, GOLD[1]); t.p(10, 8, GOLD[0]); }
  return t;
}
function finishTile() {
  const t = carpet(7);
  for (let y = 0; y < 16; y += 4) for (let x = 4; x < 12; x += 4) { const on = ((x + y) / 4) % 2 === 0; t.r(x, y, x + 3, y + 3, on ? WHITE : INK); }
  return t;
}
// The arrows above and below each slot on the team screen: flip to the previous or the next job.
function flipIcon(up) {
  const t = paint();
  for (let i = 0; i < 6; i++) { const y = up ? 4 + i : 11 - i; t.r(7 - i, y, 8 + i, y, i < 2 ? GOLD[0] : i > 4 ? GOLD[2] : GOLD[1]); }
  return t.ink();
}
function cupIcon() {
  const t = paint();
  t.r(4, 2, 11, 3, GOLD[0]); t.r(4, 4, 11, 7, GOLD[1]); t.r(5, 8, 10, 8, GOLD[1]); t.r(6, 9, 9, 9, GOLD[2]); t.r(10, 3, 11, 7, GOLD[2]); t.r(5, 3, 5, 6, GOLD[0]);
  t.pts([[2, 3], [3, 3], [2, 4], [2, 5], [3, 6]], GOLD[1]); t.pts([[12, 3], [13, 3], [13, 4], [13, 5], [12, 6]], GOLD[2]);
  t.r(7, 10, 8, 11, GOLD[2]); t.r(5, 12, 10, 13, WOOD[2]); t.r(5, 12, 10, 12, WOOD[1]); t.r(4, 14, 11, 14, WOOD[3]);
  t.p(7, 5, WHITE).p(8, 4, WHITE);
  return t.ink();
}

// The catering cart: white cloth, a tray with one sandwich left on it, a coffee urn, two wheels.
function cartTile() {
  const t = paint();
  t.r(1, 5, 14, 6, WHITE); t.r(1, 6, 14, 6, CREAM[1]); t.r(1, 7, 14, 8, CREAM[1]); t.r(1, 8, 14, 8, CREAM[2]); t.pts([[3, 9], [7, 9], [11, 9]], CREAM[1]);
  t.r(2, 9, 2, 12, METAL[2]); t.r(13, 9, 13, 12, METAL[3]); t.r(2, 11, 13, 11, METAL[1]); t.r(2, 12, 13, 12, METAL[3]);
  t.r(2, 3, 9, 4, METAL[0]); t.r(2, 4, 9, 4, METAL[2]);                                   // tray
  t.pts([[4, 2], [5, 2], [6, 2], [5, 1]], CREAM[0]); t.pts([[4, 3], [5, 3], [6, 3]], GOLD[1]); t.p(6, 2, CREAM[2]);   // the egg salad
  t.r(11, 1, 13, 4, METAL[1]); t.r(11, 1, 11, 4, METAL[0]); t.r(13, 1, 13, 4, METAL[3]); t.r(11, 0, 13, 0, INK); t.p(12, 3, RED[1]);   // urn
  t.e(3.5, 13.5, 1.2, 1.2, INK); t.e(12.5, 13.5, 1.2, 1.2, INK); t.p(3, 13, METAL[1]).p(12, 13, METAL[1]);
  return t.ink().shade();
}
// The clock that bobs over the work table: a red alarm clock with two bells, a few minutes to five.
function clockIcon() {
  const t = paint();
  t.e(4, 3.2, 1.8, 1.6, GOLD[1]); t.e(11, 3.2, 1.8, 1.6, GOLD[1]); t.p(3, 2, GOLD[0]).p(10, 2, GOLD[0]);
  t.e(7.5, 8, 5.4, 5.4, RED[1]); t.e(7.5, 8, 5.4, 5.4, RED[2], (x, y) => x + y > 19); t.e(6.5, 7, 5, 5, RED[0], (x, y) => x + y < 9);
  t.e(7.5, 8, 3.9, 3.9, WHITE); t.e(7.5, 8, 3.9, 3.9, METAL[0], (x, y) => x + y > 18);
  t.r(7, 5, 7, 8, INK); t.pts([[6, 7], [5, 6]], INK); t.p(8, 8, RED[1]);
  t.pts([[3, 13], [4, 12], [11, 12], [12, 13]], METAL[2]);
  return t.ink();
}

Object.assign(TILES, {
  floor: carpet(7).rows(), floor2: carpet(91).rows(), rug: rugTile().rows(), mat: matTile().rows(),
  wallTop: wallTopTile().rows(), wall: wallBase().rows(), window: windowTile().rows(),
  boardL: boardTile(true).rows(), boardR: boardTile(false).rows(), elevator: elevatorTile().rows(), elevatorOpen: elevatorOpenTile().rows(),
  shelfL: shelfTile(true).rows(), shelfR: shelfTile(false).rows(), clock: clockTile().rows(),
  backdropL: backdropTile(true).rows(), backdropR: backdropTile(false).rows(),
  scrL: screenTile('L').rows(), scrM: screenTile('M').rows(), scrR: screenTile('R').rows(),
  plant: plantTile().rows(), coffee: coffeeTile().rows(), tree: treeTile().rows(),
  // treeTop sits on a wall tile (the wall shows round it); treeTall is the half on the floor.
  treeTop: wallBase().rows().map((row, y) => [...row].map((ch, x) => (TALL_TREE[y][x] !== '.' ? TALL_TREE[y][x] : ch)).join('')), treeTall: TALL_TREE.slice(16),
  // menorahL / menorahR are all eight candles; menorahL3 / menorahR3 are the third night's, and so on.
  ...Object.fromEntries(MENORAH.nights.flatMap((n) => { const rows = menorahTable(n); const L = rows.map((r) => r.slice(0, 16)), R = rows.map((r) => r.slice(16)); return [[`menorahL${n}`, L], [`menorahR${n}`, R], ...(n === 8 ? [['menorahL', L], ['menorahR', R]] : [])]; })),
  deskPC: deskTile('pc').rows(), desk: deskTile('papers').rows(), chair: chairTile().rows(), stool: stoolTile().rows(),
  tableL: tableTile('L').rows(), tableM: tableTile('M').rows(), tableR: tableTile('R').rows(),
  chest: giftTile(false).rows(), chestOpen: giftTile(true).rows(),
  lightL: lightTile(true).rows(), lightR: lightTile(false).rows(), paperroll: paperTile().rows(),
  printerL: printerTile(true).rows(), printerR: printerTile(false).rows(),
  cart: cartTile().rows(),
  poster: posterTile().rows(), door: doorTile('one').rows(), doorL: doorTile('L').rows(), doorR: doorTile('R').rows(), finish: finishTile().rows(),
});

// ---- icons ----
function starIcon() {
  const t = paint();
  const shape = ['.......##.......', '.......##.......', '......####......', '......####......', '.##############.', '..############..', '...##########...', '....########....', '....########....', '...##########...', '...####..####...', '..###......###..', '..##........##..'];
  shape.forEach((row, y) => [...row].forEach((ch, x) => { if (ch === '#') t.p(x, y + 1, x + y < 13 ? GOLD[0] : x + y > 19 ? GOLD[2] : GOLD[1]); }));
  return t.ink();
}
function ribbonIcon() {
  const t = paint();
  t.e(4.5, 5.5, 3, 2.6, RED[1]); t.e(10.5, 5.5, 3, 2.6, RED[1]); t.p(4, 4, RED[0]).p(3, 5, RED[0]).p(10, 4, RED[0]); t.p(5, 6, RED[2]).p(11, 7, RED[2]).p(12, 6, RED[2]);
  t.r(6, 5, 9, 7, RED[2]); t.r(7, 5, 8, 6, RED[1]);
  t.r(4, 8, 6, 12, RED[1]); t.r(9, 8, 11, 12, RED[1]); t.p(4, 13, RED[1]).p(6, 13, RED[1]).p(9, 13, RED[1]).p(11, 13, RED[1]); t.r(6, 8, 6, 12, RED[2]); t.r(11, 8, 11, 12, RED[2]); t.r(4, 8, 4, 11, RED[0]);
  return t.ink();
}
function dogIcon() {
  const t = paint(); const TAN = ['#f2c48a', '#d99a55', '#a86a30'];
  t.r(4, 9, 11, 13, WHITE); t.r(4, 9, 6, 11, TAN[1]); t.r(10, 12, 11, 13, CREAM[2]); t.r(4, 14, 5, 14, WHITE); t.r(9, 14, 10, 14, WHITE); t.p(12, 9, TAN[1]).p(13, 8, TAN[1]);
  t.e(7.5, 5.5, 4, 3.6, WHITE); t.r(3, 3, 4, 8, TAN[2]); t.r(11, 3, 12, 8, TAN[2]); t.r(4, 2, 6, 4, TAN[1]); t.r(9, 2, 11, 4, TAN[1]);
  t.p(6, 5, INK).p(9, 5, INK); t.r(7, 7, 8, 7, INK); t.p(7, 8, RED[0]).p(8, 8, RED[0]);
  t.r(5, 10, 10, 10, RED[1]); t.p(7, 11, GOLD[1]);
  return t.ink();
}
function popIcon() {
  const t = paint();
  for (let y = 0; y < 16; y++) for (let x = 0; x < 16; x++) { const dx = x - 7.5, dy = y - 7.5, a = Math.atan2(dy, dx), r = Math.hypot(dx, dy); if (r <= 4.2 + 2.6 * Math.abs(Math.cos(a * 4))) t.p(x, y, r < 3.4 ? GOLD[0] : GOLD[1]); }
  t.r(7, 4, 8, 8, RED[1]); t.r(7, 10, 8, 11, RED[1]);
  return t.ink();
}
function eyesIcon() {
  const t = paint();
  t.e(7.5, 8, 6.5, 4.5, '#2b2440'); t.e(4.5, 7.5, 2, 2, WHITE); t.e(10.5, 7.5, 2, 2, WHITE); t.p(5, 8, RED[1]).p(11, 8, RED[1]); t.r(3, 5, 5, 5, INK); t.r(10, 5, 12, 5, INK); t.p(6, 6, INK).p(9, 6, INK);
  return t.ink();
}
function crystalIcon() {
  const t = paint();
  for (let y = 1; y <= 13; y++) { const w = y < 5 ? y - 1 : y > 9 ? 13 - y : 4; t.r(8 - w, y, 7 + w, y, SCREEN[1]); t.r(8 - w, y, Math.max(8 - w, 6), y, SCREEN[0]); t.r(8, y, 7 + w, y, y > 6 ? BLUE[1] : SCREEN[2]); }
  t.p(6, 4, WHITE).p(6, 5, WHITE);
  return t.ink();
}
function heartIcon() {
  const t = paint();
  t.e(5, 6, 3, 3, RED[1]); t.e(10, 6, 3, 3, RED[1]); for (let y = 7; y <= 13; y++) { const w = 13 - y; t.r(8 - w, y, 7 + w, y, y > 10 ? RED[2] : RED[1]); }
  t.p(4, 5, WHITE).p(4, 6, RED[0]).p(5, 4, RED[0]);
  return t.ink();
}
function noteIcon() {
  const t = paint();
  t.r(3, 3, 12, 12, GOLD[1]); t.r(3, 3, 12, 3, GOLD[0]); t.r(10, 10, 12, 12, null); t.pts([[10, 10], [11, 10], [10, 11]], GOLD[2]);
  t.r(5, 5, 10, 5, GOLD[2]); t.r(5, 7, 9, 7, GOLD[2]); t.r(5, 9, 8, 9, GOLD[2]);
  return t.ink();
}
function flakeIcon() {
  const t = paint();
  for (let i = -6; i <= 6; i++) { t.p(8 + i, 8, SCREEN[1]); t.p(8, 8 + i, SCREEN[1]); }
  for (let i = -4; i <= 4; i++) { t.p(8 + i, 8 + i, SCREEN[1]); t.p(8 + i, 8 - i, SCREEN[1]); }
  t.pts([[8, 3], [7, 2], [9, 2], [8, 13], [7, 14], [9, 14], [3, 8], [2, 7], [2, 9], [13, 8], [14, 7], [14, 9], [8, 8]], WHITE);
  return t.ink('#27478f');
}
function inviteIcon() {
  const t = paint();
  t.r(2, 3, 13, 12, WHITE); t.r(2, 3, 13, 5, RED[1]); t.r(2, 3, 13, 3, RED[0]); t.p(4, 2, METAL[2]).p(11, 2, METAL[2]);
  for (let y = 7; y <= 11; y += 2) for (let x = 4; x <= 12; x += 2) t.p(x, y, METAL[2]); t.r(8, 9, 9, 10, RED[1]);
  return t.ink();
}
function stormIcon() {
  const t = paint();
  t.e(5, 6, 3, 2.6, WHITE); t.e(9.5, 5, 3.6, 3.2, WHITE); t.e(12, 7, 2.4, 2, METAL[0]); t.r(3, 7, 13, 8, METAL[0]); t.r(4, 8, 12, 8, METAL[1]);
  t.pts([[8, 10], [7, 11], [8, 11], [9, 11], [8, 12], [7, 13]], GOLD[1]);
  return t.ink();
}
function cutIcon() { const t = paint(); for (let i = 0; i < 13; i++) { t.p(14 - i, 1 + i, WHITE); t.p(13 - i, 1 + i, WHITE); t.p(14 - i, 2 + i, SCREEN[1]); } return t; }
Object.assign(ICONS, {
  star: starIcon().rows(), ribbon: ribbonIcon().rows(), dog: dogIcon().rows(), pop: popIcon().rows(), eyes: eyesIcon().rows(),
  crystal: crystalIcon().rows(), heart: heartIcon().rows(), note: noteIcon().rows(), snowflake: flakeIcon().rows(), invite: inviteIcon().rows(),
  storm: stormIcon().rows(), cut: cutIcon().rows(), arrow: arrowIcon().rows(), clock: clockIcon().rows(), cup: cupIcon().rows(), flipUp: flipIcon(true).rows(), flipDown: flipIcon(false).rows(),
});

// ---- bosses ----
// The Brainstorm: an angry storm cloud with an idea bulb on its head, raining sticky notes.
function brainstorm16(f) {
  const t = paint(32, 32), bob = f ? 1 : 0;
  t.e(15.5, 3.2, 3, 3, f ? GOLD[0] : GOLD[1]); t.p(14, 2, WHITE); t.r(14, 6, 17, 7, METAL[2]);
  if (f) t.pts([[10, 1], [21, 1], [9, 4], [22, 4]], GOLD[0]);
  const C = ['#ffffff', '#dfe3ee', '#b3b8cc', '#868ba6'];
  for (const [cx, cy, r] of [[8.5, 15, 5.5], [15.5, 13, 7], [22.5, 15, 5.5], [11.5, 17, 5], [19.5, 17, 5]]) t.e(cx, cy + bob, r, r, C[0]);
  for (const [cx, cy] of [[7, 20], [12.5, 21.5], [18.5, 21.5], [24, 20]]) t.e(cx, cy + bob, 2.6, 2.6, C[0]);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (t.g[y][x] === C[0] && y >= 8) { if (y >= 21 + bob) t.g[y][x] = C[3]; else if (y >= 18 + bob) t.g[y][x] = C[2]; else if (y >= 15 + bob || x >= 24) t.g[y][x] = C[1]; }
  const ey = 13 + bob;
  for (const ex of [10, 19]) { t.r(ex, ey, ex + 2, ey + 2, INK); t.p(ex + (f ? 2 : 0), ey, WHITE); }
  for (const [x, y] of [[8, -3], [9, -3], [10, -2], [11, -2], [12, -1]]) { t.p(x, ey + y, INK); t.p(31 - x, ey + y, INK); }
  t.r(12, 18 + bob, 19, 20 + bob, INK); t.r(13, 19 + bob, 18, 19 + bob, f ? RED[1] : RED[2]); for (const tx of [13, 15, 17]) t.p(tx, 18 + bob, WHITE);
  t.ink();
  for (const [x, y] of [[5, 25], [4, 26], [3, 27], [4, 27], [5, 27], [4, 28], [3, 29], [2, 30]]) t.p(f ? x : 31 - x, y, GOLD[1]);
  for (const [x, y, c] of [[9, 27, GOLD[1]], [14, 28, SCREEN[1]], [20, 27, CLAY[1]], [25, 29, GOLD[1]]]) { const yy = y + (f ? 1 : -1); t.r(x - 1, yy - 1, x + 2, yy + 2, INK); t.r(x, yy, x + 1, yy + 1, c); }
  return t.rows();
}
// The Deadline: an alarm clock that has had enough.
function deadline(f) {
  const t = paint(32, 32), sh = f ? 1 : 0;
  t.e(8 - sh, 6, 4, 3.4, GOLD[1]); t.e(23 + sh, 6, 4, 3.4, GOLD[1]); t.p(7 - sh, 4, GOLD[0]).p(22 + sh, 4, GOLD[0]); t.r(14, 2, 17, 4, METAL[2]); t.r(15, 1, 16, 1, METAL[1]);
  t.e(15.5, 17, 11, 11, RED[1]); t.e(13, 14, 8, 8, RED[0], (x, y) => ((x - 15.5) / 11) ** 2 + ((y - 17) / 11) ** 2 > 0.72 && x + y < 26); t.e(15.5, 17, 11, 11, RED[2], (x, y) => ((x - 15.5) / 11) ** 2 + ((y - 17) / 11) ** 2 > 0.72 && x + y > 38);
  t.e(15.5, 17, 8.4, 8.4, WHITE); t.e(15.5, 17, 8.4, 8.4, CREAM[1], (x, y) => x + y > 37);
  for (const [x, y] of [[15, 9], [16, 9], [15, 25], [16, 25], [7, 17], [24, 17]]) t.p(x, y, METAL[3]);
  // eyes and brows
  for (const ex of [10, 19]) { t.r(ex, 14, ex + 2, 16, INK); t.p(ex + (f ? 2 : 0), 14, WHITE); }
  for (const [x, y] of [[9, 11], [10, 12], [11, 12], [12, 13]]) { t.p(x, y, INK); t.p(31 - x, y, INK); }
  // hands make the mouth: a frown at ten to four
  t.pts([[15, 20], [14, 21], [13, 22], [12, 23], [16, 20], [17, 21], [18, 22], [19, 23]], INK); t.p(15, 19, RED[1]).p(16, 19, RED[1]);
  t.r(7, 28, 10, 30, METAL[2]); t.r(21, 28, 24, 30, METAL[2]); t.r(7, 30, 10, 30, METAL[3]); t.r(21, 30, 24, 30, METAL[3]);
  t.ink();
  if (f) t.pts([[2, 3], [1, 6], [29, 3], [30, 6], [3, 1], [28, 1]], GOLD[0]);
  return t.rows();
}
// The Committee: three of them behind one table, six eyes, one dog.
function committee(f, aligned) {
  const t = paint(48, 32);
  const SUITS = ['#3a4c96', '#5a4f80', '#3d6b5a'], HAIR = ['#4f3019', '#c9cbd6', '#23202e'], SKIN = ['#f0b78c', '#cf8f63', '#f0b78c'];
  if (!aligned) {
    [8, 23, 38].forEach((cx, i) => {
      const up = f && i === 1 ? -1 : 0;
      t.e(cx, 22 + up, 7.5, 8, SUITS[i]); t.e(cx - 3, 19 + up, 3, 4, mix(SUITS[i], WHITE, 0.25)); t.r(cx - 1, 16 + up, cx, 22, WHITE); t.r(cx - 1, 17 + up, cx, 21, [RED[1], GOLD[1], BLUE[1]][i]);
      t.e(cx, 9 + up, 5.5, 6, SKIN[i]); t.e(cx + 3, 10 + up, 2.5, 5, mix(SKIN[i], '#6b4029', 0.3));
      if (i === 0) { t.e(cx, 5 + up, 5.6, 3, HAIR[0]); t.r(cx - 5, 5 + up, cx - 4, 9 + up, HAIR[0]); }
      if (i === 1) { t.r(cx - 6, 6 + up, cx - 5, 11 + up, HAIR[1]); t.r(cx + 5, 6 + up, cx + 6, 11 + up, HAIR[1]); t.e(cx, 3.5 + up, 3, 1, mix(SKIN[i], WHITE, 0.4)); }
      if (i === 2) { t.e(cx, 5 + up, 6, 3.4, HAIR[2]); t.r(cx - 6, 5 + up, cx - 5, 13 + up, HAIR[2]); t.r(cx + 5, 5 + up, cx + 6, 13 + up, HAIR[2]); }
      for (const ex of [cx - 3, cx + 1]) { t.r(ex, 8 + up, ex + 1, 9 + up, WHITE); t.p(ex + (f ? 1 : 0), 9 + up, INK); t.r(ex - (ex < cx ? 0 : 0), 6 + up, ex + 1, 6 + up, INK); }
      t.p(cx - 3, 7 + up, INK); t.p(cx + 2, 7 + up, INK);
      t.r(cx - 2, 12 + up, cx + 1, 12 + up, '#7a2f2a'); if (i === 1 && f) t.r(cx - 1, 13 + up, cx, 13 + up, '#7a2f2a');
    });
  } else {
    // aligned: one wide body, one enormous head, three ties
    t.e(24, 26, 21, 9, '#3a3f78'); t.e(14, 22, 8, 4, '#5560a8');
    for (const [x, c] of [[14, RED[1]], [24, GOLD[1]], [34, BLUE[1]]]) { t.r(x - 2, 19, x + 1, 23, WHITE); t.r(x - 1, 20, x, 24, c); }
    t.e(24, 9.5, 15, 9, '#e8b088'); t.e(16, 6, 8, 4, '#ffd9b5'); t.e(24, 9.5, 15, 9, '#b9794a', (x) => x >= 35);
    t.e(24, 2.5, 14, 2.6, '#4f3019'); t.r(9, 3, 11, 9, '#4f3019'); t.r(37, 3, 39, 9, '#23202e'); t.r(20, 0, 28, 2, '#c9cbd6');
    for (const ex of [12, 22, 32]) { t.r(ex, 7, ex + 3, 9, WHITE); t.r(ex + 1 + (f ? 1 : 0), 7, ex + 2 + (f ? 1 : 0), 9, INK); t.r(ex, 5, ex + 3, 5, INK); }
    t.r(15, 13, 33, 13 + (f ? 2 : 0), '#7a2f2a'); if (f) t.r(16, 13, 32, 13, WHITE);
  }
  // the table across the front, with their stuff on it
  t.r(0, 24, 47, 24, WOOD[0]); t.r(0, 25, 47, 28, WOOD[1]); t.r(0, 29, 47, 31, WOOD[2]); t.r(0, 31, 47, 31, WOOD[3]);
  t.r(4, 25, 10, 27, WHITE); t.r(5, 26, 9, 26, METAL[1]); t.r(19, 25, 26, 27, WHITE); t.r(20, 26, 25, 26, RED[1]); t.r(31, 24, 33, 27, RED[1]); t.p(31, 24, RED[0]);
  // the dog
  t.e(42.5, 21, 3.4, 3, WHITE); t.r(39, 18, 40, 22, '#a86a30'); t.r(45, 18, 46, 22, '#a86a30'); t.p(41, 20, INK).p(44, 20, INK); t.r(42, 22, 43, 22, INK); if (f) t.p(42, 23, RED[0]);
  return t.ink().rows();
}
// One Small Tweak: a sticky note with a red pen and very big eyes.
function tweak(f) {
  const t = paint(16, 16), y0 = f ? 1 : 0;
  t.r(3, 3 + y0, 12, 12 + y0, GOLD[1]); t.r(3, 3 + y0, 12, 3 + y0, GOLD[0]); t.r(10, 10 + y0, 12, 12 + y0, GOLD[2]);
  for (const ex of [4, 8]) { t.r(ex, 5 + y0, ex + 2, 7 + y0, WHITE); t.r(ex + 1, 6 + y0, ex + 1 + (f ? 1 : 0), 7 + y0, INK); }
  t.r(6, 9 + y0, 8, 9 + y0, '#7a2f2a'); t.p(5, 10 + y0, '#7a2f2a');
  t.pts([[13, 2], [14, 1]], RED[1]).p(12, 3, METAL[1]);
  return t.ink().rows();
}
Object.assign(BIG, {
  brainstorm: { w: 32, h: 32, frames: [brainstorm16(0), brainstorm16(1)] },
  deadline: { w: 32, h: 32, frames: [deadline(0), deadline(1)] },
  committee: { w: 48, h: 32, frames: [committee(0, false), committee(1, false)] },
  aligned: { w: 48, h: 32, frames: [committee(0, true), committee(1, true)] },
  tweak: { w: 16, h: 16, frames: [tweak(0), tweak(1)] },
});

// ---- the card ----
// A banded gradient with a row of checker dither between bands. v(x, y) -> 0 (first colour) .. 1 (last).
function grad(t, cols, v) {
  for (let y = 0; y < t.h; y++) for (let x = 0; x < t.w; x++) {
    const b = Math.max(0, Math.min(0.9999, v(x, y))) * cols.length, up = b % 1 > 0.72 && (x + y) % 2 === 0 ? 1 : 0;
    t.g[y][x] = cols[Math.min(cols.length - 1, Math.floor(b) + up)];
  }
}
const bgCache = new Map();
export function cardBg(id) {
  if (bgCache.has(id)) return bgCache.get(id);
  const t = paint(CARD_W, CARD_H), R = rnd(id.length * 977 + 13);
  if (id === 'night') {
    const SKY = ['#141a3d', '#1a2350', '#222e66', '#2b3a78', '#354890'];
    for (let y = 0; y < CARD_H; y++) for (let x = 0; x < CARD_W; x++) { const b = (y / CARD_H) * 4.2; const i = Math.min(4, Math.floor(b + ((x + y) % 2 ? 0.25 : -0.25) * (b % 1 > 0.5 ? 1 : 0))); t.g[y][x] = SKY[i]; }
    for (let i = 0; i < 70; i++) t.p(Math.floor(R() * CARD_W), Math.floor(R() * 70), R() < 0.3 ? '#9fd6ff' : WHITE);
    t.e(134, 20, 10, 10, '#fff6d8'); t.e(137, 17, 7, 7, '#fffdf0'); t.pts([[130, 22], [131, 23], [136, 25], [129, 17]], '#e8dcae');
    t.e(40, 122, 80, 26, '#dfeaf7'); t.e(120, 126, 78, 28, WHITE); t.e(40, 122, 80, 26, '#c5d6ea', (x, y) => y > 106);
    const pine = (cx, base, hgt, c) => { for (let y = 0; y < hgt; y++) { const w = Math.round((y / hgt) * (hgt * 0.42)) - (y % 5 === 4 ? 2 : 0); t.r(cx - w, base - hgt + y, cx + w, base - hgt + y, c); } t.r(cx, base, cx, base + 2, '#3a2416'); };
    pine(12, 100, 34, '#143326'); pine(26, 104, 24, '#1c4a37'); pine(150, 102, 28, '#143326'); pine(138, 105, 18, '#1c4a37');
    for (let i = 0; i < 40; i++) t.p(Math.floor(R() * CARD_W), Math.floor(R() * CARD_H), WHITE);
  } else if (id === 'candy') {
    for (let y = 0; y < CARD_H; y++) for (let x = 0; x < CARD_W; x++) t.g[y][x] = ((x + y) >> 3) % 2 ? RED[1] : '#b52b33';
    t.r(9, 9, CARD_W - 10, CARD_H - 10, GOLD[2]); t.r(10, 10, CARD_W - 11, CARD_H - 11, GOLD[1]); t.r(12, 12, CARD_W - 13, CARD_H - 13, CREAM[0]);
    t.r(12, 12, CARD_W - 13, 12, CREAM[2]); t.r(12, 12, 12, CARD_H - 13, CREAM[2]);
    for (const [cx, cy] of [[12, 12], [CARD_W - 13, 12], [12, CARD_H - 13], [CARD_W - 13, CARD_H - 13]]) t.e(cx, cy, 3, 3, GOLD[1]);
  } else if (id === 'wrap') {
    // Wrapping paper: green on green diagonal stripes, small gold stars and red berries on a staggered grid.
    const G = ['#2a7d56', '#236b4a'];
    for (let y = 0; y < CARD_H; y++) for (let x = 0; x < CARD_W; x++) t.g[y][x] = G[((x + CARD_H - y) >> 3) % 2];
    // Small and scattered (no two in a row or column close together), so words still read on top.
    for (let j = 0, y = 8; y < CARD_H; y += 18, j++) for (let i = 0, x = 6 + (j % 3) * 7; x < CARD_W; x += 24, i++) {
      if ((i + j) % 2) { t.r(x - 1, y, x + 1, y, GOLD[2]); t.r(x, y - 1, x, y + 1, GOLD[2]); t.p(x, y, GOLD[1]); }
      else { t.r(x, y, x + 1, y + 1, RED[1]); t.p(x, y, RED[0]); t.p(x + 2, y - 1, LEAF[0]); t.p(x + 1, y - 1, LEAF[0]); }
    }
    for (const [x0, y0, x1, y1] of [[6, 6, CARD_W - 7, 6], [6, CARD_H - 7, CARD_W - 7, CARD_H - 7], [6, 6, 6, CARD_H - 7], [CARD_W - 7, 6, CARD_W - 7, CARD_H - 7]]) t.r(x0, y0, x1, y1, GOLD[1]);
  } else if (id === 'sweater') {
    // Ugly sweater: red knit, with a band of diamonds, a gold line and a zigzag at the top and the bottom.
    const K = ['#c93a3f', '#b12e36'];
    for (let y = 0; y < CARD_H; y++) for (let x = 0; x < CARD_W; x++) { const sx = x % 4, sy = y % 3; t.g[y][x] = (sy === 0 && (sx === 0 || sx === 3)) || (sy === 1 && (sx === 1 || sx === 2)) ? K[1] : K[0]; }
    for (let x = 0; x < CARD_W; x++) {
      // top: a band of diamonds and a gold line (kept shallow: the picture needs the room)
      for (let y = 0; y <= 8; y++) { const d = Math.abs(y - 4) + Math.abs((x % 12) - 5.5); t.p(x, y, d < 1 ? RED[0] : d < 3.6 ? CREAM[0] : LEAF[2]); }
      t.p(x, 9, CREAM[0]); t.p(x, 11, GOLD[1]);
      // bottom: the zigzag and the lines only, so the words have room
      const zb = CARD_H - 8 - Math.abs((x % 8) - 4); t.p(x, zb, CREAM[0]); t.p(x, zb - 1, CREAM[0]);
      t.p(x, CARD_H - 6, GOLD[1]); t.r(x, CARD_H - 4, x, CARD_H - 1, LEAF[2]); if (x % 6 === 2) t.r(x, CARD_H - 3, x + 1, CARD_H - 2, CREAM[0]);
    }
  } else if (id === 'fire') {
    // Fire's going: a dark room lit from below, a mantel across the top with a garland and stockings.
    const W = ['#2a141e', '#3a1822', '#4d1f24', '#63271f', '#7a3020', '#91391f', '#a84420'];
    grad(t, W, (x, y) => 1.12 - Math.hypot((x - 80) / 120, (y - 128) / 104));
    for (let i = 0; i < 26; i++) { const x = Math.floor(R() * CARD_W), y = 34 + Math.floor(R() * 70); t.p(x, y, R() < 0.5 ? GOLD[0] : '#ffb45a'); }
    // the hearth along the bottom: dark stone, logs, embers, and the tops of the flames
    t.r(0, 101, CARD_W - 1, CARD_H - 1, '#1c0d14'); t.r(0, 101, CARD_W - 1, 101, '#3a1a1c');
    for (let x = 0; x < CARD_W; x += 16) { t.r(x, 106, x + 14, 106, '#2a141a'); t.r(x + 8, 102, x + 8, 105, '#2a141a'); t.r(x, 107, x, CARD_H - 1, '#2a141a'); }
    t.e(64, 108, 22, 3.4, WOOD[3]); t.e(98, 108, 22, 3.4, WOOD[3]); t.e(80, 105, 24, 3.2, WOOD[2]); t.r(58, 104, 100, 104, WOOD[1]);
    for (let x = 60; x < 101; x++) {
      const hgt = Math.round(1 + 6 * Math.exp(-(((x - 80) / 16) ** 2)) * (0.5 + 0.5 * Math.abs(Math.sin(x * 0.9) * Math.cos(x * 0.37))));
      for (let k = 0; k < hgt; k++) t.p(x, 103 - k, k >= hgt - 1 ? '#f2a03a' : k >= hgt - 3 ? '#ffc04a' : GOLD[0]);
    }
    for (let i = 0; i < 22; i++) t.p(44 + Math.floor(R() * 72), 104 + Math.floor(R() * 7), R() < 0.5 ? '#ff8a3a' : GOLD[0]);
    for (const [x, c] of [[12, RED], [30, LEAF], [129, LEAF], [147, RED]]) {
      t.r(x - 3, 13, x + 3, 25, c[1]); t.e(x + 2, 26, 6, 3.4, c[1]); t.r(x - 3, 13, x - 3, 25, c[0]); t.r(x + 3, 17, x + 3, 23, c[2]); t.e(x + 2, 26, 6, 3.4, c[2], (px, py) => py >= 28);
      t.r(x - 4, 12, x + 4, 15, WHITE); t.r(x - 4, 15, x + 4, 15, CREAM[2]);
    }
    t.r(0, 7, CARD_W - 1, 8, WOOD[0]); t.r(0, 9, CARD_W - 1, 10, WOOD[1]); t.r(0, 11, CARD_W - 1, 11, WOOD[3]);
    for (let i = 0, x = 2; x < CARD_W + 4; x += 6, i++) { t.e(x, 4 + (i % 2), 4.2, 3, i % 2 ? LEAF[2] : LEAF[1]); if (i % 3 === 1) t.p(x - 1, 3, LEAF[0]); if (i % 4 === 2) { t.r(x, 5, x + 1, 6, RED[1]); t.p(x, 5, RED[0]); } }
  } else if (id === 'frost') {
    // Blue frost: pale ice, bluer at the edges, with frost ferns growing in from the corners.
    const ICE = ['#eaf5ff', '#deeefc', '#d0e6f9', '#c1ddf5', '#b3d5f1'];
    grad(t, ICE, (x, y) => Math.hypot((x - 80) / 112, (y - 56) / 80) - 0.08);
    const fern = (x0, y0, sx, sy, len) => {
      for (let i = 0; i < len; i++) {
        const x = x0 + sx * i, y = y0 + sy * i; t.p(x, y, WHITE); t.p(x + sx, y, WHITE);
        if (i % 5 !== 4) continue;
        const L = Math.round((len - i) * 0.5);
        for (let k = 1; k <= L; k++) { t.p(x + sx * k, y, WHITE); t.p(x, y + sy * k, WHITE); if (k % 3 === 2 && k < L) { t.p(x + sx * k, y - sy, WHITE); t.p(x + sx * k, y + sy, WHITE); t.p(x - sx, y + sy * k, WHITE); t.p(x + sx, y + sy * k, WHITE); } }
      }
    };
    fern(0, 0, 1, 1, 38); fern(CARD_W - 1, 0, -1, 1, 30); fern(0, CARD_H - 1, 1, -1, 28); fern(CARD_W - 1, CARD_H - 1, -1, -1, 38);
    for (let i = 0; i < 16; i++) { const x = 6 + Math.floor(R() * (CARD_W - 12)), y = 6 + Math.floor(R() * (CARD_H - 12)); if (Math.hypot((x - 80) / 60, (y - 56) / 40) < 1) continue; t.r(x - 2, y, x + 2, y, WHITE); t.r(x, y - 2, x, y + 2, WHITE); t.pts([[x - 1, y - 1], [x + 1, y + 1], [x + 1, y - 1], [x - 1, y + 1]], '#f6fbff'); }
    for (let i = 0; i < 50; i++) t.p(Math.floor(R() * CARD_W), Math.floor(R() * CARD_H), WHITE);
    for (const [x0, y0, x1, y1] of [[6, 6, CARD_W - 7, 6], [6, CARD_H - 7, CARD_W - 7, CARD_H - 7], [6, 6, 6, CARD_H - 7], [CARD_W - 7, 6, CARD_W - 7, CARD_H - 7]]) t.r(x0, y0, x1, y1, '#7fb4e0');
  } else if (id === 'city') {
    // City lights: dusk over a skyline, far towers and near ones with their windows on. Lower in the middle.
    const SKY = ['#17123a', '#211850', '#32206a', '#4a2a82', '#6a3690', '#8f4796', '#b45c98'];
    grad(t, SKY, (x, y) => (y / CARD_H) * 1.04);
    for (let i = 0; i < 46; i++) t.p(Math.floor(R() * CARD_W), Math.floor(R() * 52), R() < 0.3 ? '#ffd9f0' : WHITE);
    const skyline = (seed, minH, maxH, c, lit, shape) => {
      const Q = rnd(seed); let x = -2;
      while (x < CARD_W) {
        const w = 7 + Math.floor(Q() * 10), mid = Math.exp(-(((x + w / 2 - 80) / 44) ** 2));
        const hgt = Math.round((minH + Q() * (maxH - minH)) * shape(mid)), top = CARD_H - hgt;
        t.r(x, top, x + w - 1, CARD_H - 1, c);
        if (!lit && Q() < 0.3) t.r(x + (w >> 1), top - 4, x + (w >> 1), top - 1, c);
        if (lit) for (let yy = top + 2; yy < CARD_H - 1; yy += 4) for (let xx = x + 1; xx < x + w - 1; xx += 3) if (Q() < 0.5) t.r(xx, yy, xx, yy + 1, Q() < 0.8 ? '#ffd76a' : '#9fe6ff');
        x += w;
      }
    };
    skyline(7, 26, 56, '#5a3488', false, (mid) => 1 - 0.6 * mid); skyline(31, 7, 10, '#151026', true, (mid) => 1 + 0.5 * mid);
    for (let i = 0; i < 30; i++) t.p(Math.floor(R() * CARD_W), Math.floor(R() * CARD_H), WHITE);
  } else if (id === 'tinsel') {
    // Tinsel: deep blue, with swags of silver and gold fringe across the top and a pink one along the bottom.
    t.r(0, 0, CARD_W - 1, CARD_H - 1, '#142a52');
    for (let i = 0; i < 120; i++) t.p(Math.floor(R() * CARD_W), Math.floor(R() * CARD_H), R() < 0.5 ? '#1b3566' : '#0f2144');
    const SILVER = ['#ffffff', '#d6dcec', '#9aa3c0', '#6a7396'], PINK = ['#ffe0f0', '#ffa3cf', '#f0569d', '#b02a70'], GILT = ['#fff6c8', GOLD[0], GOLD[1], GOLD[2]];
    const swag = (y0, sag, span, shift, C, up) => {
      for (let x = 0; x < CARD_W; x++) {
        const yc = y0 + (up ? -1 : 1) * sag * Math.sin(((x + shift) / span) * Math.PI) ** 2, len = 2 + Math.floor(R() * 3), c = C[1 + Math.floor(R() * 3)];
        for (let k = -2; k <= len; k++) t.p(x, Math.round(yc + (up ? -k : k)), k === len && R() < 0.5 ? C[3] : c);
        if (R() < 0.16) t.p(x, Math.round(yc + (up ? -1 : 1) * Math.floor(R() * len)), C[0]);
      }
    };
    swag(0, 3, 53.4, 0, SILVER, false); swag(4, 4, 80, 20, GILT, false); for (let x = 0; x < CARD_W; x++) { const top = CARD_H - 4 - Math.round(5 * Math.exp(-(((x - 80) / 50) ** 2))) - Math.floor(R() * 3); for (let y = top; y < CARD_H; y++) t.p(x, y, y === top && R() < 0.5 ? PINK[3] : PINK[1 + Math.floor(R() * 3)]); if (R() < 0.2) t.p(x, top + 1 + Math.floor(R() * 4), PINK[0]); }
    [[14, 30], [35, 84], [58, 26], [101, 88], [124, 28], [146, 80], [22, 58], [139, 52]].forEach(([x, y], i) => { const c = [SILVER[0], GILT[1], PINK[1]][i % 3]; t.r(x - 1, y, x + 1, y, c); t.r(x, y - 1, x, y + 1, c); t.p(x, y, WHITE); });
  } else {
    t.r(0, 0, CARD_W - 1, CARD_H - 1, '#f6efdf');
    for (let i = 0; i < 260; i++) t.p(Math.floor(R() * CARD_W), Math.floor(R() * CARD_H), R() < 0.5 ? '#ece2cb' : '#fffaf0');
    for (const [x0, y0, x1, y1] of [[6, 6, CARD_W - 7, 6], [6, CARD_H - 7, CARD_W - 7, CARD_H - 7], [6, 6, 6, CARD_H - 7], [CARD_W - 7, 6, CARD_W - 7, CARD_H - 7]]) t.r(x0, y0, x1, y1, LEAF[2]);
    const holly = (cx, cy, fx, fy) => {
      for (const [dx, dy] of [[6, 1], [1, 6]]) { t.e(cx + fx * dx, cy + fy * dy, dx > dy ? 6 : 3, dx > dy ? 3 : 6, LEAF[1]); t.e(cx + fx * dx, cy + fy * dy, dx > dy ? 4 : 1.4, dx > dy ? 1.2 : 4, LEAF[0]); }
      t.e(cx + fx, cy + fy, 2.2, 2.2, RED[1]); t.e(cx + fx * 4, cy + fy * 4, 2, 2, RED[1]); t.p(cx + fx, cy + fy - 1, RED[0]); t.p(cx + fx * 4, cy + fy * 4 - 1, RED[0]);
    };
    holly(8, 8, 1, 1); holly(CARD_W - 9, CARD_H - 9, -1, -1);
  }
  const rows = t.rows(); bgCache.set(id, rows); return rows;
}
const finCache = new Map();
// Nine finishes (2 Dec; the first three are gold, lights and ribbon). Each is painted on its own canvas,
// so ink never creeps round the blue border that may lie under it.
// What the layout needs (safeBox reads the art): across the middle of the card keep everything within
// seven pixels of the side and bottom edges and ten of the top. Gold takes seven all round; an eleventh
// row at the top already moves the words on the fullest cards. Only the
// ribbon breaks that, and it costs the card a lot of room.
// blue: the Committee's last petty change ("The border is brand blue now."). A finish that is itself a border
// all the way round (gold, cane, stamp, neon: REPAINTS) is repainted blue, since nothing laid under it would show;
// any other finish gets a three-pixel blue border laid under it, so the finish still sits on top.

// Hand-drawn pieces for the finishes: rows of characters, each a colour in `pal` ('.' is empty).
const put = (t, x, y, rows, pal) => rows.forEach((r, j) => [...r].forEach((ch, i) => { if (pal[ch]) t.p(x + i, y + j, pal[ch]); }));
// How far inside a rounded rectangle (the card's edge, corners of radius R) a pixel is: 0 on the edge row.
const inset = (x, y, R) => {
  const qx = Math.abs(x + 0.5 - CARD_W / 2) - (CARD_W / 2 - R), qy = Math.abs(y + 0.5 - CARD_H / 2) - (CARD_H / 2 - R);
  return Math.floor(R - (Math.hypot(Math.max(qx, 0), Math.max(qy, 0)) + Math.min(Math.max(qx, qy), 0)));
};

const DREIDEL = {
  // spinning on its point, and fallen over each way. L light, B body, D shade, g the letter, H h the handle.
  up: ['....k....', '...kHk...', 'kkkkhkkkk', 'kLLBBBBDk', 'kLgBgBgDk', 'kLgggggDk', '.kLBBBDk.', '..kLBDk..', '...kDk...', '....k....'],   // ten rows: an eleventh costs the layout a line
  downL: ['....kkkkkk....', '..kkLLLLLk....', '.kLLBgBgBk....', 'kLBBBgggBhHHHk', '.kDDBBBBBk....', '..kkDDDDDk....', '....kkkkkk....'],
  downR: ['....kkkkkk....', '....kLLLLLkk..', '....kBgBgBLLk.', 'kHHHhBgggBBBLk', '....kBBBBBDDk.', '....kDDDDDkk..', '....kkkkkk....'],
  stack: ['.kkk.', 'kYYGk', 'kYGGk', 'kkkkk', 'kYGGk', 'kGGgk', '.kkk.'],
  gelt: ['.kkk.', 'kYYGk', 'kYGGk', 'kGGgk', '.kkk.'],
};
const FINISH = {
  gold(t, blue) {
    const G = blue ? BLUE : GOLD;
    const frame = (i, c) => { t.r(i, i, CARD_W - 1 - i, i, c); t.r(i, CARD_H - 1 - i, CARD_W - 1 - i, CARD_H - 1 - i, c); t.r(i, i, i, CARD_H - 1 - i, c); t.r(CARD_W - 1 - i, i, CARD_W - 1 - i, CARD_H - 1 - i, c); };
    frame(0, G[2]); frame(1, G[1]); frame(2, G[0]); frame(3, G[2]); frame(6, G[1]);
    for (const [cx, cy] of [[6, 6], [CARD_W - 7, 6], [6, CARD_H - 7], [CARD_W - 7, CARD_H - 7]]) { t.e(cx, cy, 3.2, 3.2, G[1]); t.p(cx - 1, cy - 1, G[0]); }
  },
  lights(t) {
    const COL = [RED, GOLD, SCREEN, LEAF];
    for (let x = 0; x < CARD_W; x++) { const y = Math.round(4 + 3 * Math.sin((x / 26) * Math.PI) ** 2); t.p(x, y, '#143326'); if (x % 13 === 6) { const c = COL[Math.floor(x / 13) % 4]; t.r(x - 1, y + 1, x + 1, y + 4, c[1]); t.p(x, y + 5, c[1]); t.p(x - 1, y + 2, c[0]); t.p(x + 1, y + 4, c[2]); t.p(x, y + 1, METAL[3]); } }
    for (let x = 0; x < CARD_W; x++) { const y = CARD_H - 1 - Math.round(3 + 2 * Math.sin((x / 20) * Math.PI) ** 2); t.p(x, y, '#143326'); if (x % 10 === 5) { const c = COL[Math.floor(x / 10) % 4]; t.r(x, y - 2, x + 1, y - 1, c[1]); t.p(x, y - 2, c[0]); } }
  },
  ribbon(rb) {
    rb.r(16, 0, 25, CARD_H - 1, RED[1]); rb.r(16, 0, 17, CARD_H - 1, RED[0]); rb.r(24, 0, 25, CARD_H - 1, RED[2]);
    rb.r(0, 12, CARD_W - 1, 21, RED[1]); rb.r(0, 12, CARD_W - 1, 13, RED[0]); rb.r(0, 20, CARD_W - 1, 21, RED[2]);
    rb.e(13, 13, 7, 5, RED[1]); rb.e(29, 13, 7, 5, RED[1]); rb.e(11, 11, 3, 2, RED[0]); rb.e(27, 11, 3, 2, RED[0]); rb.e(15, 15, 3, 2, RED[2]); rb.e(31, 15, 3, 2, RED[2]);
    rb.r(18, 12, 23, 20, RED[2]); rb.r(19, 13, 22, 19, RED[1]);
    rb.ink();
  },
  // Candy cane stripes: a bent cane all the way round. Wide red stripe, thin red stripe, lit from the top left.
  cane(t, blue) {
    const WHT = ['#ffffff', '#f4e9ec', '#d9c2cc'], RD = blue ? ['#9db8ff', BLUE[1], BLUE[2]] : ['#ff8a8a', '#e23a40', '#a51d2d'], GRN = blue ? BLUE : ['#7fd69a', '#3fa66a', '#23704a'];
    for (let y = 0; y < CARD_H; y++) for (let x = 0; x < CARD_W; x++) {
      const d = inset(x, y, 9);
      if (d < 0 || d > 6) continue;
      if (d === 0 || d === 6) { t.p(x, y, INK); continue; }
      const s = (((x + y) % 14) + 14) % 14;
      const C = s < 5 ? RD : s === 8 ? GRN : s === 10 ? RD : WHT;
      // a round stick: the light sits a pixel in from the lit side, the shade on the far side
      const top = y < CARD_H / 2 ? d : 6 - d, lit = (x < 12 || x > CARD_W - 13) ? (x < CARD_W / 2 ? d : 6 - d) : top;
      t.p(x, y, lit === 2 ? C[0] : lit >= 5 ? C[2] : C[1]);
    }
  },
  // Dreidels: a row still spinning along the top, a row that has fallen along the bottom, gelt between them.
  dreidels(t) {
    const BL = { k: INK, L: '#9db8ff', B: '#3b6fd6', D: '#27478f', g: '#ffe58a', H: '#f2c14e', h: '#b8862b' };
    const GD = { k: INK, L: '#fff1b0', B: '#f2c14e', D: '#b8862b', g: '#27478f', H: '#7fa2ff', h: '#3b6fd6' };
    const WH = { k: INK, L: '#ffffff', B: '#e6ecfb', D: '#aab8dc', g: '#3b6fd6', H: '#f2c14e', h: '#b8862b' };
    const COIN = { k: INK, Y: '#fff1b0', G: '#f2c14e', g: '#b8862b' };
    const three = [BL, GD, WH];
    for (let i = 0; i < 8; i++) {
      const x = 6 + i * 20;
      put(t, x, 0, DREIDEL.up, three[i % 3]);
      t.p(x - 2, 4 + (i % 2), INK); t.p(x + 10, 5 - (i % 2), INK);            // a tick of spin either side
      if (i < 7) put(t, x + 12, i % 2 ? 1 : 4, DREIDEL.gelt, COIN);
    }
    // along the bottom: gelt in ones and stacks, and three dreidels that have fallen over
    const row = ['c', 's', 'c', 'L', 'c', 'c', 's', 'R', 'c', 's', 'c', 'c', 'L', 'c', 's', 'c'];
    let x = 4;
    for (const it of row) {
      if (it === 'c') { put(t, x, CARD_H - 5, DREIDEL.gelt, COIN); x += 9; }
      else if (it === 's') { put(t, x, CARD_H - 7, DREIDEL.stack, COIN); x += 9; }
      else { put(t, x, CARD_H - 7, it === 'L' ? DREIDEL.downL : DREIDEL.downR, it === 'R' ? BL : it === 'L' && x < 60 ? WH : GD); x += 18; }
    }
  },
  // Postage stamp edge: a cream margin with perforations bitten out of it, and the thin printed line inside.
  stamp(t, blue) {
    const P = blue ? [BLUE[1], '#4a7ce0', BLUE[2]] : ['#fffaf0', '#f3ead6', '#dccfb4'], HOLE = '#15121c', LINE = blue ? '#162a5c' : '#7a5a48';
    const R = rnd(4711);
    const depth = (x, y) => Math.min(x, y, CARD_W - 1 - x, CARD_H - 1 - y);
    for (let y = 0; y < CARD_H; y++) for (let x = 0; x < CARD_W; x++) {
      const d = depth(x, y);
      if (d > 6) continue;
      if (d === 6) { t.p(x, y, LINE); continue; }
      t.p(x, y, d === 5 ? P[2] : R() < 0.1 ? P[1] : P[0]);
    }
    // perforations: a notch every six pixels, two wide at its foot and four at the edge, shaded on the lower right
    const notch = (x, y, dx, dy) => {   // (x, y): the first pixel of the notch on the edge; (dx, dy): along the edge
      const nx = dy === 0 ? 0 : (x === 0 ? 1 : -1), ny = dx === 0 ? 0 : (y === 0 ? 1 : -1);   // inwards
      for (let i = -1; i <= 2; i++) t.p(x + dx * i, y + dy * i, HOLE);
      for (let i = 0; i <= 1; i++) t.p(x + dx * i + nx, y + dy * i + ny, HOLE);
      t.p(x + dx * 2 + nx, y + dy * 2 + ny, P[2]); t.p(x + dx + nx * 2, y + dy + ny * 2, P[2]);
    };
    for (let x = 4; x < CARD_W - 3; x += 6) { notch(x, 0, 1, 0); notch(x, CARD_H - 1, 1, 0); }
    for (let y = 4; y < CARD_H - 3; y += 6) { notch(0, y, 0, 1); notch(CARD_W - 1, y, 0, 1); }
    for (const [x, y] of [[0, 0], [CARD_W - 1, 0], [0, CARD_H - 1], [CARD_W - 1, CARD_H - 1]]) t.p(x, y, HOLE);
  },
  // Neon glow: four tubes of a sign, pink across and blue down, white-hot in the middle, dark caps where they end.
  // The glow is a dark tint of the tube's own colour, so the sign still reads as lit on a pale card.
  neon(t, blue) {
    const BRAND = ['#eef3ff', BLUE[0], 'rgba(39,71,143,0.7)', 'rgba(22,42,92,0.34)'];
    const PINK = blue ? BRAND : ['#fff0fb', '#ff7ad9', 'rgba(170,30,140,0.62)', 'rgba(90,20,110,0.3)'];
    const CYAN = blue ? BRAND : ['#f0feff', '#6ff0ff', 'rgba(20,130,190,0.62)', 'rgba(20,60,130,0.3)'];
    const CAP = '#2b2740';
    for (let y = 0; y < CARD_H; y++) for (let x = 0; x < CARD_W; x++) {
      const d = inset(x, y, 9);
      if (d < 0 || d > 6) continue;
      const edge = x < 8 || x > CARD_W - 9;
      const side = edge && y > 17 && y < CARD_H - 18;                 // the two upright tubes
      const gap = edge && ((y >= 15 && y <= 17) || (y >= CARD_H - 18 && y <= CARD_H - 16));
      const C = side ? CYAN : PINK, a = Math.abs(d - 3);
      if (gap) { if (a <= 1 && y !== 16 && y !== CARD_H - 17) t.p(x, y, CAP); continue; }
      t.p(x, y, C[a]);
    }
  },
  // Pixel snow drift: snow settled along the bottom, a cap of it along the top, a few flakes still coming down the sides.
  snow(t) {
    const S = ['#ffffff', '#eaf1ff', '#c6d6f3', '#9bb0dc'], EDGE = '#6a7cab';
    // the drift: rolling, deeper in the corners, never more than six deep across the middle
    const H = Array.from({ length: CARD_W }, (_, x) => {
      const e = Math.min(x, CARD_W - 1 - x);
      const h = Math.round(4.2 + 1.3 * Math.sin(x / 10.5 + 0.8) + 0.9 * Math.sin(x / 4.7 + 2) + 3 * Math.exp(-((e / 12) ** 2)));
      return Math.max(3, Math.min(e >= 36 ? 6 : 8, h));
    });
    for (let x = 0; x < CARD_W; x++) {
      const h = H[x], y0 = CARD_H - h, hi = Math.max(h, H[x - 1] || 0, H[x + 1] || 0);
      for (let y = CARD_H - hi - 1; y < y0; y++) t.p(x, y, EDGE);                      // the outline climbs each step
      for (let y = y0; y < CARD_H; y++) { const k = y - y0; t.p(x, y, k === 0 ? S[0] : k === 1 ? S[1] : (k === 2 && (x + y) % 2) ? S[1] : k <= 4 ? S[2] : (x + y) % 2 ? S[2] : S[3]); }
    }
    // the cap along the top: thin, with soft lumps
    const C = Array.from({ length: CARD_W }, (_, x) => Math.max(2, Math.min(5, Math.round(3.2 + 1.1 * Math.sin(x / 8.3 + 1) + 0.8 * Math.sin(x / 3.1)))));
    for (let x = 0; x < CARD_W; x++) {
      const h = C[x], lo = Math.max(h, C[x - 1] || 0, C[x + 1] || 0);
      for (let y = 0; y < h; y++) t.p(x, y, y === h - 1 ? S[2] : y === 0 ? S[0] : S[1]);
      for (let y = h; y <= lo; y++) t.p(x, y, EDGE);
    }
    // flakes down the sides: small crosses and single specks, each with a touch of shade so they show on pale paper
    const flake = (x, y, big) => { if (big) { for (const [a, b] of [[0, -1], [-1, 0], [1, 0], [0, 1]]) t.p(x + a, y + b, S[2]); t.p(x + 1, y + 1, EDGE); } else t.p(x, y + 1, EDGE); t.p(x, y, S[0]); };
    for (const [x, y, big] of [[3, 12, 1], [5, 21, 0], [2, 30, 0], [4, 41, 1], [1, 52, 0], [5, 60, 0], [3, 71, 1], [2, 83, 0], [5, 92, 0],
      [156, 15, 0], [154, 25, 1], [157, 36, 0], [155, 47, 0], [156, 58, 1], [154, 68, 0], [158, 77, 0], [155, 88, 1], [157, 96, 0]]) flake(x, y, big);
  },
  // Confetti: thrown from the corners, thinning out along the edges, with a streamer in two of them.
  confetti(t) {
    const COL = [RED, GOLD, BLUE, LEAF, ['#ffb3e0', '#ff6ab8', '#b8387c'], ['#c9a8ff', '#8f62e8', '#5a3aa8'], ['#9ff0f0', '#33c4cf', '#1c8490']];
    // little cut paper shapes, each a few pixels: squares, strips and slanted bits. The first pixel catches the light.
    const SHAPES = [
      [[0, 0], [1, 0], [0, 1], [1, 1]], [[0, 0], [1, 0], [2, 0], [0, 1], [1, 1], [2, 1]], [[0, 0], [1, 0], [0, 1], [1, 1], [0, 2], [1, 2]],
      [[0, 0], [1, 0], [1, 1], [2, 1]], [[1, 0], [2, 0], [0, 1], [1, 1]], [[0, 0], [0, 1], [1, 1], [1, 2]], [[1, 0], [0, 1], [1, 1], [0, 2]],
      [[0, 0], [1, 0], [2, 0]], [[0, 0], [0, 1], [0, 2]], [[0, 0], [1, 0]],
    ];
    const R = rnd(20261202), placed = [];
    const depth = (x, y) => Math.min(x, y, CARD_W - 1 - x, CARD_H - 1 - y);
    const corner = (x, y) => Math.hypot(Math.min(x, CARD_W - 1 - x), Math.min(y, CARD_H - 1 - y));
    const dot = (x, y, c) => { if (depth(x, y) <= (corner(x, y) < 20 ? 10 : 6)) t.p(x, y, c); };   // never further in than the layout allows
    for (let n = 0; n < 9000 && placed.length < 150; n++) {
      const x = Math.floor(R() * (CARD_W - 2)), y = Math.floor(R() * (CARD_H - 2)), d = depth(x, y), c = corner(x, y);
      const deep = c < 20 ? 8 : 4;
      if (d > deep || R() < (d / (deep + 1)) ** 1.5) continue;
      if (placed.some(([px, py]) => Math.abs(px - x) < 5 && Math.abs(py - y) < 5)) continue;
      placed.push([x, y]);
      const C = COL[Math.floor(R() * COL.length)], sh = SHAPES[Math.floor(R() * SHAPES.length)];
      const my = Math.max(...sh.map(([, dy]) => dy));
      for (const [dx, dy] of sh) if (!sh.some(([a, b]) => a === dx && b === dy + 1)) dot(x + dx, y + dy + 1, C[2]);   // shade along its lower edge
      sh.forEach(([dx, dy], i) => dot(x + dx, y + dy, i === 0 ? C[0] : C[1]));
    }
    // streamers: a gold curl in the top left, a pink one in the bottom right
    const curl = (pts, C) => { for (const [x, y] of pts) t.p(x, y + 2, C[2]); pts.forEach(([x, y], i) => { t.p(x, y + 1, C[1]); t.p(x, y, i % 5 < 2 ? C[0] : C[1]); }); };
    curl([[8, 3], [9, 2], [10, 1], [11, 1], [12, 2], [13, 3], [14, 4], [15, 4], [16, 3], [17, 2], [18, 1], [19, 1], [20, 2], [21, 3], [22, 4], [23, 4], [24, 3], [25, 2], [26, 1], [27, 1], [28, 2]], GOLD);
    curl([[151, 105], [150, 106], [149, 107], [148, 107], [147, 106], [146, 105], [145, 104], [144, 104], [143, 105], [142, 106], [141, 107], [140, 107], [139, 106], [138, 105], [137, 104], [136, 104], [135, 105], [134, 106], [133, 107]], COL[4]);
  },
};
const REPAINTS = ['gold', 'cane', 'stamp', 'neon'];
export function cardFinish(id, blue = false) {
  const key = id + (blue ? '+blue' : '');
  if (finCache.has(key)) return finCache.get(key);
  const t = paint(CARD_W, CARD_H);
  if (FINISH[id]) {
    FINISH[id](t, blue);
    if (blue && !REPAINTS.includes(id)) {
      const f = t.g.map((row) => row.slice());
      for (let i = 0; i < 3; i++) for (let y = i; y < CARD_H - i; y++) for (let x = i; x < CARD_W - i; x++) if (x === i || y === i || x === CARD_W - 1 - i || y === CARD_H - 1 - i) t.g[y][x] = BLUE[2 - i];
      for (let y = 0; y < CARD_H; y++) for (let x = 0; x < CARD_W; x++) if (f[y][x]) t.g[y][x] = f[y][x];
    }
  }
  const rows = t.rows(); finCache.set(key, rows); return rows;
}

// ---- pictures made just for the card (1 Dec). 32x32, outlined like the cast. ----
function snowman() {
  const t = paint(32, 32), S = ['#ffffff', '#e4edf8', '#c3d3e8'];
  t.e(15.5, 23, 9, 7.5, S[0]); t.e(15.5, 12.5, 6.5, 6, S[0]);
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (t.g[y][x] === S[0]) { if (y >= 28 || (y >= 16 && y <= 17)) t.g[y][x] = S[2]; else if (x >= 21 || y >= 26) t.g[y][x] = S[1]; }
  t.r(11, 2, 20, 7, '#2a2636'); t.r(8, 7, 23, 8, '#2a2636'); t.r(11, 5, 20, 6, RED[1]); t.r(11, 2, 12, 4, '#4a4560');
  t.r(13, 11, 13, 12, INK); t.r(18, 11, 18, 12, INK);
  t.r(15, 13, 19, 13, CLAY[1]); t.r(15, 14, 17, 14, CLAY[2]); t.p(20, 13, CLAY[2]);
  t.pts([[12, 15], [13, 16], [14, 16], [18, 16], [19, 15]], INK);
  t.r(9, 17, 22, 18, RED[1]); t.r(9, 17, 22, 17, RED[0]); t.r(18, 19, 20, 24, RED[1]); t.r(20, 19, 20, 24, RED[2]); t.pts([[18, 25], [20, 25]], RED[1]);
  for (const y of [21, 24, 27]) t.r(14, y, 15, y, INK);
  t.pts([[6, 21], [5, 20], [4, 19], [3, 18], [4, 17], [2, 19]], WOOD[2]).pts([[25, 21], [26, 20], [27, 19], [28, 18], [27, 17], [29, 19]], WOOD[2]);
  return t.ink().shade().rows();
}
// A Hanukkah menorah, all nine lit (Jason, 1 Dec: it takes the mug of cocoa's place). 40 wide so the nine
// candles stand apart once inked: four either side, the shamash taller in the middle.
function menorah() {
  const W = 40, t = paint(W, 32), cx = 19.5, top = 13;
  const FLAME = ['#fff6c2', GOLD[0], CLAY[0]];
  // The arms: four half-rings from each candle down and in to the stem.
  [[5.5, 3], [9.5, 7], [13.5, 11], [17.5, 15]].forEach(([rx, ry]) => {
    for (let a = 0; a <= 180; a += 0.5) {
      const x = cx + rx * Math.cos((a * Math.PI) / 180), y = top + ry * Math.sin((a * Math.PI) / 180);
      t.p(x, Math.min(27, y), a > 100 ? GOLD[1] : GOLD[2]);
    }
  });
  t.r(19, 11, 20, 28, GOLD[1]); t.r(19, 11, 19, 28, GOLD[0]);                       // the stem
  t.r(14, 28, 25, 29, GOLD[1]); t.r(14, 28, 25, 28, GOLD[0]); t.r(24, 29, 25, 29, GOLD[2]);   // the foot
  t.r(11, 30, 28, 31, GOLD[1]); t.r(11, 30, 28, 30, GOLD[0]); t.r(26, 31, 28, 31, GOLD[2]);
  // Eight candles, blue and white turn about, each in a small gold cup, each with its flame.
  [2, 6, 10, 14, 25, 29, 33, 37].forEach((x, i) => {
    t.p(x, top, GOLD[0]);
    t.r(x, 8, x, top - 1, i % 2 ? CREAM[0] : BLUE[0]);
    t.p(x, 7, FLAME[2]); t.p(x, 6, FLAME[1]); t.p(x, 5, FLAME[0]);
  });
  // The shamash: two wide, a head taller than the rest.
  t.r(19, 5, 20, 10, CREAM[0]); t.r(20, 5, 20, 10, CREAM[2]);
  t.r(19, 3, 20, 4, FLAME[1]); t.p(19, 4, FLAME[2]); t.p(20, 4, FLAME[2]); t.p(19, 2, FLAME[0]); t.p(20, 1, FLAME[0]); t.p(20, 2, FLAME[1]);
  return t.ink().shade().rows();
}
function globe() {
  const t = paint(32, 32), inside = (x, y) => ((x - 15.5) / 11) ** 2 + ((y - 13) / 11) ** 2 <= 1;
  t.e(15.5, 13, 11, 11, '#a9d8f2'); t.e(15.5, 13, 11, 11, '#8cc4e8', (x, y) => x + y > 34);
  t.e(15.5, 13, 11, 11, WHITE, (x, y) => y >= 19 + Math.round(Math.sin(x / 2.4))); t.e(15.5, 13, 11, 11, '#dbe7f5', (x, y) => y >= 22);
  for (const [y0, y1, half] of [[6, 9, 2], [9, 13, 3.5], [13, 18, 5]]) for (let y = y0; y <= y1; y++) { const w = Math.round(0.5 + ((y - y0) / (y1 - y0)) * half); t.r(16 - w, y, 15 + w, y, LEAF[1]); t.p(15 + w, y, LEAF[2]); t.p(16 - w, y, LEAF[0]); }
  t.r(15, 19, 16, 20, WOOD[2]); t.r(15, 4, 16, 5, GOLD[1]); t.p(15, 4, GOLD[0]); t.pts([[14, 11], [17, 15], [13, 16]], RED[1]).pts([[17, 10], [14, 14]], GOLD[0]);
  for (const [x, y] of [[9, 8], [22, 7], [8, 13], [23, 12], [11, 5], [21, 16], [7, 17], [19, 4], [10, 15], [24, 15]]) if (inside(x, y)) t.p(x, y, WHITE);
  t.pts([[8, 6], [7, 7], [7, 8], [6, 9], [6, 10], [6, 11]], WHITE);
  t.r(8, 23, 23, 24, GOLD[1]); t.r(8, 23, 23, 23, GOLD[0]); t.r(22, 24, 23, 24, GOLD[2]);
  t.r(6, 25, 25, 29, WOOD[1]); t.r(6, 25, 25, 25, WOOD[0]); t.r(6, 29, 25, 29, WOOD[3]); t.r(24, 26, 25, 29, WOOD[2]);
  return t.ink().shade().rows();
}
function ginger() {
  const t = paint(32, 32), G = ['#dfa468', '#bd7a3e', '#94582a'];
  t.e(15.5, 8, 6.6, 6.6, G[1]); t.r(11, 14, 20, 24, G[1]);
  t.r(5, 15, 26, 19, G[1]); t.e(5, 17, 2.7, 2.7, G[1]); t.e(26, 17, 2.7, 2.7, G[1]);
  t.r(10, 24, 14, 28, G[1]); t.r(17, 24, 21, 28, G[1]); t.e(11.5, 28.5, 3.2, 2.2, G[1]); t.e(19.5, 28.5, 3.2, 2.2, G[1]);
  const body = (x, y) => x >= 0 && y >= 0 && x < 32 && y < 32 && t.g[y][x];
  const edge = [];
  for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) if (t.g[y][x]) { if (!body(x + 1, y) || !body(x, y + 1)) edge.push([x, y, G[2]]); else if (!body(x - 1, y) || !body(x, y - 1)) edge.push([x, y, G[0]]); }
  for (const [x, y, c] of edge) t.g[y][x] = c;
  t.r(13, 6, 13, 8, INK); t.r(18, 6, 18, 8, INK); t.p(13, 6, WHITE); t.p(18, 6, WHITE);
  t.pts([[12, 10], [13, 11], [14, 12], [15, 12], [16, 12], [17, 12], [18, 11], [19, 10]], '#6a2c22'); t.r(10, 9, 11, 9, RED[0]); t.r(20, 9, 21, 9, RED[0]);
  for (const m of [0, 1]) { const X = (x) => (m ? 31 - x : x); t.pts([[X(7), 15], [X(8), 16], [X(7), 17], [X(8), 18], [X(7), 19]], WHITE); }
  t.pts([[10, 26], [11, 25], [12, 26], [13, 25], [14, 26], [17, 26], [18, 25], [19, 26], [20, 25], [21, 26]], WHITE);
  t.r(15, 15, 16, 16, RED[1]); t.p(15, 15, RED[0]); t.r(15, 19, 16, 20, LEAF[1]); t.p(15, 19, LEAF[0]); t.r(15, 22, 16, 23, RED[1]); t.p(15, 22, RED[0]);
  return t.ink().shade().rows();
}
// The Got-a-sec guy, for the card (1 Dec): his portrait, mouth already open, one hand up. 40x28.
// 28 rows, not 32: with "Got a sec?" in front, the longest line needs the four rows on the fullest cards (test/card.test.mjs).
const GOTASEC_H = 28;
function gotasecPic() {
  const S = SKINS.light, t = paint(40, 32);
  t.r(32, 28, 35, 31, S.b); t.r(35, 28, 35, 31, S.c);                       // wrist, off the bottom
  t.r(30, 20, 36, 27, S.b); t.r(30, 27, 36, 27, S.c); t.r(36, 21, 36, 27, S.c);   // palm
  for (const [x, top] of [[30, 16], [32, 13], [34, 14], [36, 17]]) { t.r(x, top, x, 20, S.b); t.p(x, top, S.a); }   // four fingers, apart
  t.r(31, 17, 31, 19, INK); t.r(33, 15, 33, 19, INK); t.r(35, 17, 35, 19, INK);
  t.r(37, 22, 38, 23, S.b); t.p(38, 23, S.c); t.p(37, 24, S.c);             // thumb
  t.pts([[31, 22], [32, 22], [31, 23]], S.a); t.pts([[32, 25], [33, 25], [34, 25]], S.c);
  t.ink();
  const face = portrait('gotasec');
  return t.rows().map((row, y) => [...row].map((ch, x) => (x < 32 && face[y][x] !== '.' ? face[y][x] : ch)).join('')).slice(32 - GOTASEC_H);   // the empty rows above his head go, the shoulders stay
}
export const PICS = {
  gotasec: { w: 40, h: GOTASEC_H, rows: gotasecPic() },
  snowman: { w: 32, h: 32, rows: snowman() },
  menorah: { w: 40, h: 32, rows: menorah() },
  globe: { w: 32, h: 32, rows: globe() },
  ginger: { w: 32, h: 32, rows: ginger() },
};

// ===================================================================================
// HUNGRY HUNGRY HANUKKAH (remade 4 Dec): the hidden game behind the bullpen menorah, as a Game Boy Color game.
// Jason approved the look on 4 Dec from the still (tools/hhh-gbc-look.html, since retired: this is that drawing).
// The screen is 160 x 144 and one character is one screen pixel. Everything here uses GBC.pal, its own small
// palette ('.' is see-through); the team are the usual sprite() rows in PALETTE, drawn at the same size.
// Where things go on the screen is in public/data/hanukkah.js (HHH); the room itself is drawn whole here.
//   room          the office kitchenette at night, all of it that never moves: wall and wallpaper, bunting, the
//                 window with the night and the moon, the menorah on the sill with its candles but no flames,
//                 the stove (without its pan), the blue carpet and the five rings under the hops
//   table         the party table, drawn over the three hungry teammates (it hides their legs). At HHH.table
//   flames        where the menorah's nine flames go, [x, y] top-left, left to right; flames[4] is the shamash
//   flame         a flame, two frames (it flickers)
//   pan           Catering's frying pan: rest, and the flip when a piece goes up. At HHH.pan
//   burner        the gas under the pan, two frames. steam: three frames over the pan
//   latke, sufganiyah        8 pixels across; x centre, y bottom is where the food is
//   latkeBite, sufganiyahBite what is left at a teammate's mouth for a beat (they face left: the right side is gone)
//   plate         on the leader's head (and the five markers under the screen)
//   ringLit       a ring lit up, while a piece is about to land in it
//   splat         where a piece hit the carpet, one per food. It stays there: the carpet is the miss count
//   shadows       the shadow under a piece in the air, biggest (on the floor) to smallest (highest)
// ===================================================================================
const GBC_PAL = {
  '.': null,
  k: '#181020',                                   // ink
  W: '#f0d8a0', V: '#e0c080',                     // wall, wallpaper dots
  T: '#885828', q: '#c08840',                     // skirting, its top edge
  C: '#5870a8', c: '#4860a0', l: '#7088c0', M: '#a8c0f0',   // carpet, its dots, the hop rings
  B: '#2850c8', w: '#f8f8f8', b: '#58a8f8',       // blue, white, pale blue
  N: '#182868', n: '#203880', s: '#f8f8a8', m: '#f8f8d0',   // night, lower night, stars, moon
  G: '#f8c030', g: '#b87810',                     // the menorah's gold
  F: '#f88018', Y: '#f8e038',                     // flame
  S: '#e8e8f0', H: '#383848', x: '#484860', v: '#8890b0', h: '#a0a0b0', R: '#d02830', P: '#585868',   // the stove and the pan
  e: '#582808', o: '#b86818', a: '#e8a030', y: '#f8d868',   // fried: outline, dark, golden, light
  r: '#d82038', u: '#e8a858', z: '#b87030',       // jelly, dough, dough in shadow
  Z: '#1e2558',                                   // a shadow on the carpet
};
function gbcGrid(w, h) {
  const g = Array.from({ length: h }, () => Array(w).fill('.'));
  const R = (x, y, rw, rh, c) => { for (let j = y; j < y + rh; j++) for (let i = x; i < x + rw; i++) if (j >= 0 && i >= 0 && j < h && i < w) g[j][i] = c; };
  return { R, rows: () => g.map((r) => r.join('')) };
}
function gbcRoom() {
  const { R, rows } = gbcGrid(160, 144);
  R(0, 0, 160, 108, 'W');
  for (let y = 6; y < 100; y += 12) for (let x = (y % 24 ? 4 : 10); x < 160; x += 12) R(x, y, 2, 2, 'V');
  R(0, 100, 160, 8, 'T'); R(0, 100, 160, 1, 'q'); R(0, 107, 160, 1, 'k');
  R(0, 108, 160, 36, 'C');
  for (let y = 110; y < 144; y += 4) for (let x = (y % 8 ? 1 : 3); x < 160; x += 4) R(x, y, 1, 1, 'c');
  for (let y = 112; y < 144; y += 8) for (let x = (y % 16 ? 6 : 2); x < 160; x += 8) R(x, y, 1, 1, 'l');
  // bunting
  R(0, 3, 160, 1, 'k');
  for (let i = 0, x = 2; x < 160; x += 10, i++) for (let j = 0; j < 5; j++) R(x + j, 4, 9 - 2 * j, j + 1, i % 2 ? 'w' : 'B');
  // the window, the night, the sill
  const wx = 52, wy = 20, ww = 56, wh = 50;
  R(wx - 2, wy - 2, ww + 4, wh + 4, 'k'); R(wx - 1, wy - 1, ww + 2, wh + 2, 'w'); R(wx, wy, ww, wh, 'N');
  R(wx, wy + 30, ww, 20, 'n');
  [[4, 5], [15, 11], [27, 4], [40, 9], [50, 16], [9, 20], [46, 26]].forEach(([x, y]) => R(wx + x, wy + y, 1, 1, 's'));
  R(wx + 44, wy + 4, 5, 5, 'm'); R(wx + 46, wy + 4, 3, 3, 'N');
  R(wx - 4, wy + wh + 1, ww + 8, 3, 'w'); R(wx - 4, wy + wh + 4, ww + 8, 1, 'k');
  // the menorah on the sill, every candle in its cup, no flames (the flames are the score)
  const mx = wx + 10, base = wy + wh;
  R(mx + 12, base - 2, 12, 2, 'g'); R(mx + 14, base - 3, 8, 1, 'G'); R(mx + 17, base - 16, 2, 14, 'G');
  R(mx, base - 10, 36, 2, 'G'); R(mx, base - 9, 36, 1, 'g');
  for (let i = 0; i < 9; i++) {
    const x = mx + i * 4 + 1, sh = i === 4, top = base - (sh ? 22 : 17);
    R(x, top + 5, 2, base - 10 - top - 5, 'G');
    R(x, top, 2, 5, sh ? 'w' : ['b', 'w'][i % 2]);
  }
  // the stove (the pan, the gas and the steam move, so they are drawn on top)
  const sx = 15, sy = 100;
  R(sx, sy, 24, 30, 'k'); R(sx + 1, sy + 1, 22, 28, 'S'); R(sx + 1, sy + 1, 22, 4, 'H');
  R(sx + 3, sy + 7, 3, 2, 'R'); R(sx + 8, sy + 7, 3, 2, 'k'); R(sx + 13, sy + 7, 3, 2, 'k'); R(sx + 18, sy + 7, 3, 2, 'k');
  R(sx + 3, sy + 12, 18, 13, 'k'); R(sx + 4, sy + 13, 16, 11, 'x'); R(sx + 5, sy + 14, 6, 2, 'v'); R(sx + 4, sy + 11, 16, 1, 'h');
  // a ring on the carpet under each of the five hops: the five set places. A piece's shadow sits inside the ring
  // it is coming down to.
  [48, 64, 80, 96, 112].forEach((x) => { R(x - 4, 139, 8, 1, 'M'); R(x - 6, 140, 2, 1, 'M'); R(x + 4, 140, 2, 1, 'M'); R(x - 4, 141, 8, 1, 'M'); });
  return rows();
}
function gbcTable() {
  // 42 x 38, top-left at HHH.table: a cup and a plate on top, the blue and white cloth, one leg
  const { R, rows } = gbcGrid(42, 38);
  const ty = 4;
  R(0, ty, 42, 22, 'k'); R(1, ty + 1, 41, 3, 'w');
  for (let x = 1; x < 42; x += 6) { R(x, ty + 4, 3, 12, 'B'); R(x + 3, ty + 4, 3, 12, 'w'); }
  for (let x = 1; x < 42; x += 6) { R(x, ty + 16, 3, 2, 'w'); R(x + 3, ty + 16, 3, 2, 'B'); }
  R(1, ty + 18, 41, 3, 'N'); R(3, ty + 22, 3, 12, 'k'); R(4, ty + 22, 1, 11, 'T');
  R(12, ty - 2, 10, 2, 'k'); R(13, ty - 2, 8, 1, 'w'); R(28, 0, 5, 4, 'k'); R(29, 1, 3, 3, 'b');
  return rows();
}
function gbcSteam() {
  // three wisps over the pan, rising a pixel a frame; 12 wide, 8 tall
  return [0, 1, 2].map((f) => {
    const { R, rows } = gbcGrid(12, 8);
    [[0, 5], [4, 2], [8, 6]].forEach(([x, y], i) => { const yy = ((y - f - i) % 6 + 6) % 6 + 2; R(x, yy, 1, 2, 'w'); if (yy > 3) R(x + 1, yy - 2, 1, 2, 'w'); });
    return rows();
  });
}
const gbcShadow = (w) => ['.' + 'Z'.repeat(w - 2) + '.', 'Z'.repeat(w)];
export const GBC = {
  pal: GBC_PAL,
  room: gbcRoom(),
  table: gbcTable(),
  flames: [0, 1, 2, 3, 4, 5, 6, 7, 8].map((i) => [63 + i * 4, i === 4 ? 43 : 48]),
  flame: [['F.', 'FF', 'YY', 'YY'], ['.F', 'FF', 'YY', 'YY']],
  pan: {
    rest: ['kPPPPPPPPPPPPPPkkkkkkkkk', 'kPPPPPPPPPPPPPPkkkkkkkkk', 'kkkkkkkkkkkkkkkk........'],
    // the flip: the far end comes up
    flip: ['kkkk....................', 'kPPPkkkk................', '.kPPPPPPkkkk............', '..kkkPPPPPPPkkkk........', '.....kkkkPPPPPPPkkkkkkkk', '.........kkkkkkkkkkkkkkk'],
  },
  burner: [['FFFF..YYYY'], ['YYYY..FFFF']],
  steam: gbcSteam(),
  latke: ['..eeee..', '.eayaae.', 'eayaoaae', 'eaaoaaoe', '.eoaaoe.', '..eeee..'],
  sufganiyah: ['..eeee..', '.ewwwwe.', 'ewwrrwwe', 'euwwwwue', 'euuuuuue', 'ezuuuuze', '.ezzzze.', '..eeee..'],
  latkeBite: ['..eeee..', '.eayae..', 'eayae...', 'eaaoe.e.', '.eoaae..', '..eee...'],
  sufganiyahBite: ['..eeee..', '.ewwwe..', 'ewwre...', 'euwwe.e.', 'euuuue..', 'ezuuuze.', '.ezzzze.', '..eeee..'],
  plate: ['kwwwwwwwwwwwwwwk', 'kwwbbbbbbbbbbwwk', 'kkkkkkkkkkkkkkkk'],
  // a ring on the carpet lit up: drawn over the room's ring (centred on the spot, top at HHH.shadow.y) while a piece
  // is coming down to it
  ringLit: ['..wwwwwwww..', 'ww........ww', '..wwwwwwww..'],
  splat: {
    latke: ['...eeeee....', '.eeaayaaee..', 'eaayaoaaaoe.', '.eooaaooee.a', 'a.eeee.e....'],
    sufganiyah: ['..r.eeee..r.', '.eeuwwwuee..', 'euuwrrrwuue.', '.ezuurruzze.', 'r..eeee.e..r'],
  },
  shadows: [10, 9, 8, 7, 6].map(gbcShadow),
};

// The prize: a sufganiyah, as a sticker on the card and the icon beside "Obtained: SUFGANIYAH."
// And for all eight with nothing dropped (Jason, 7 Dec: "i want a golden sufganiyah"): the same one in gold, glinting.
function sufganiyahIcon(gold = false) {
  const t = paint(); const DOUGH = gold ? ['#fff3a8', '#f8c830', '#d89408', '#9a6204'] : ['#f9d79c', '#e2a35a', '#b7712f', '#8a4f1e']; const BAND = gold ? '#fffbe0' : '#fbe9c4';
  t.e(7.5, 9, 6.4, 5.2, DOUGH[1]);
  t.e(7.5, 9, 6.4, 5.2, DOUGH[2], (x, y) => y > 10.5 || (x > 11 && y > 8));
  t.e(7.5, 9, 6.4, 5.2, DOUGH[3], (x, y) => y > 12.5);
  t.e(6.6, 7, 4.6, 2.6, DOUGH[0], (x, y) => y < 8);
  t.r(2, 9, 13, 9, BAND); t.p(1, 9, DOUGH[0]).p(14, 9, DOUGH[1]); t.r(11, 9, 13, 9, DOUGH[0]);         // the pale ring where it floated
  t.pts([[4, 6], [6, 5], [10, 5], [11, 6], [3, 7], [12, 7], [5, 7], [9, 7]], WHITE);                     // sugar
  t.r(7, 4, 8, 5, RED[1]); t.p(6, 5, RED[1]).p(9, 5, RED[2]).p(8, 6, RED[2]).p(7, 6, RED[1]).p(7, 4, RED[0]);   // the jelly, showing
  if (gold) t.pts([[13, 2], [13, 3], [13, 4], [12, 3], [14, 3], [2, 12], [1, 12], [3, 12], [2, 11], [2, 13]], WHITE);   // two glints
  return t.ink();
}
ICONS.sufganiyah = sufganiyahIcon().rows();
ICONS.goldsufganiyah = sufganiyahIcon(true).rows();

// ---- every floor has its own colours (1 Dec) ----
// Jason: the second floor looked too much like the first. Each room can wear a skin: the same tiles with the
// carpet and the wall paint swapped. A skinned tile is named '<tile>@<skin>' and is used straight from a room's legend.
// The bullpen keeps the originals (blue-grey carpet, cream walls).
export const ROOM_SKINS = {
  // The studio: warm sand floor, mint walls. A making place, lighter and warmer than the bullpen.
  studio: {
    carpet: ['#d9b98c', '#c9a678', '#b38f62'],
    wall: ['#e4f4ec', '#c9e6d8', '#a7cdb9'],
    top: ['#2f6f66', '#255a53', '#1b443f'],
  },
  // The boardroom: plum carpet, walnut panelling. Seen with the lights down.
  board: {
    carpet: ['#9a6a8c', '#86577a', '#714766'],
    wall: ['#c9a27a', '#b08660', '#8f6a48'],
    top: ['#4a2f3f', '#3b2432', '#2b1a25'],
  },
};
function reskin(rows, S) {
  const swap = {};
  CARPET.forEach((c, i) => { swap[c] = S.carpet[i]; });
  NAVYS.forEach((c, i) => { swap[c] = S.top[i]; });
  // Wall paint is only swapped on tiles that are wall (their top-left pixel is the wall's top line),
  // so cream paper, cloth and mugs elsewhere keep their colour.
  const isWall = PALETTE[rows[0][0]] === CREAM[2];
  if (isWall) CREAM.forEach((c, i) => { swap[c] = S.wall[i]; });
  return rows.map((r) => [...r].map((ch) => { const to = swap[PALETTE[ch]]; return to ? key(to) : ch; }).join(''));
}
for (const [skin, S] of Object.entries(ROOM_SKINS)) for (const id of Object.keys(TILES).filter((k) => !k.includes('@'))) TILES[`${id}@${skin}`] = reskin(TILES[id], S);
