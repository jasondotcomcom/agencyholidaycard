// Dumps art as JSON for the preview sheet. node tools/sheet.mjs <art file> > out.json
const ART = await import(process.argv[2]);
const { ROOM } = await import('../public/data/rooms/bullpen.js');
const out = { pal: ART.PALETTE, tiles: ART.TILES, icons: ART.ICONS, big: ART.BIG, room: ROOM, sprites: {} };
for (const id of [...ART.JOBS, 'gotasec']) { out.sprites[id] = {}; for (const d of ['down', 'left', 'right', 'up']) out.sprites[id][d] = [ART.sprite(id, d, 0), ART.sprite(id, d, 1)]; }
out.portraits = {}; for (const id of [...ART.JOBS, 'gotasec']) out.portraits[id] = ART.portrait(id);
// shape check
let bad = 0; const ok = (rows, w, h, n) => { if (rows.length !== h) { bad++; console.error('ROWS', n, rows.length); } rows.forEach((r, i) => { if (r.length !== w) { bad++; console.error('WIDTH', n, 'row', i, r.length, JSON.stringify(r)); } for (const ch of r) if (!(ch in ART.PALETTE)) { bad++; console.error('COLOUR', n, ch); } }); };
for (const [k, v] of Object.entries(ART.TILES)) ok(v, 16, 16, 'tile ' + k);
for (const [k, v] of Object.entries(ART.ICONS)) ok(v, 16, 16, 'icon ' + k);
for (const [id, v] of Object.entries(out.sprites)) for (const [d, fr] of Object.entries(v)) fr.forEach((f, i) => ok(f, 16, 24, `${id} ${d} ${i}`));
for (const [k, v] of Object.entries(out.portraits)) ok(v, 32, 32, 'portrait ' + k);
for (const [k, b] of Object.entries(ART.BIG)) b.frames.forEach((f, i) => ok(f, b.w, b.h, `big ${k} ${i}`));
console.error(bad ? bad + ' shape problems' : 'shapes ok');
console.log(JSON.stringify(out));
