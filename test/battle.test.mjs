// Run: node test/battle.test.mjs
import {
  createBattle, currentActor, enemyDue, partyMove, enemyTurn, enemyLands, activeMembers, formOf,
  fill, clockText, copyAt, copyLines, battleNumbers, perfectCounted,
  recordSide, sideOver, wandererGone, wandererDone, penaltyFor, clockAfterPenalty,
} from '../public/js/logic.js';
import { ROOM as STUDIO } from '../public/data/rooms/studio.js';
import { ROOM as BOARD } from '../public/data/rooms/boardroom.js';
import { ROOM as BULLPEN } from '../public/data/rooms/bullpen.js';
import { MOVES, ENEMIES, BATTLE_COPY } from '../public/data/battles.js';
import { COPY } from '../public/data/copy.js';
import { CARD } from '../public/data/card.js';

let pass = 0, fail = 0;
const ok = (c, m) => { if (c) pass++; else { fail++; console.log('FAIL', m); } };
const mv = (job, id) => MOVES[job].find((m) => m.id === id);
const PARTY = ['copywriter', 'artdirector', 'suit', 'ceo'];

// ---- turn order ----
{
  const b = createBattle(ENEMIES.gotasec, PARTY);
  ok(b.hp === 10 && b.clock === 60, 'gotasec starts with data hp and clock');
  ok(currentActor(b).id === 'copywriter', 'first member acts first');
  partyMove(b, mv('copywriter', 'longstory'), false);
  ok(currentActor(b).id === 'artdirector' && !enemyDue(b), 'second member next, enemy not yet');
  partyMove(b, mv('artdirector', 'stare'), false);
  ok(enemyDue(b), 'enemy due after two party turns');
  const e = enemyTurn(b);
  ok(e.move && e.move.id === 'circles' && !enemyDue(b), 'enemy uses its first move, counter resets');
  enemyLands(b, e.move, false);
  ok(b.clock === 45, 'unblocked move drains its minutes');
  ok(currentActor(b).id === 'suit', 'order carries on after the enemy');
  const e2 = (partyMove(b, mv('suit', 'hardstop'), false), partyMove(b, mv('ceo', 'thought'), false, () => 0.1), enemyTurn(b));
  ok(e2.move.id === 'question', 'enemy moves cycle in order');
  ok(currentActor(b).id === 'copywriter', 'order wraps round');
}

// ---- damage and perfect ----
{
  const b = createBattle(ENEMIES.gotasec, PARTY);
  const r = partyMove(b, mv('copywriter', 'longstory'), true);
  ok(r.damage === 4 && b.hp === 6, 'PERFECT is power + 1');
  const r2 = partyMove(b, mv('artdirector', 'stare'), false);
  ok(r2.damage === 3 && b.hp === 3, 'GOOD is power');
}

// ---- effects ----
{
  // cut: next enemy move drains half
  const b = createBattle(ENEMIES.gotasec, PARTY);
  partyMove(b, mv('copywriter', 'redpen'), false);
  const e = enemyTurn(b);
  const l = enemyLands(b, e.move, false);
  ok(l.drain === 8 && b.clock === 52, 'cut halves the next drain (15 -> 8)');
  const l2 = enemyLands(b, { drain: 10 }, false);
  ok(l2.drain === 10, 'cut is used up');
}
{
  // weaken: next two hits +1
  const b = createBattle(ENEMIES.gotasec, ['strategist', 'suit']);
  const r0 = partyMove(b, mv('strategist', 'reframe'), false);
  ok(r0.damage === 2, 'weaken move itself is not boosted');
  ok(partyMove(b, mv('suit', 'hardstop'), false).damage === 4, 'weaken +1 (1)');
  ok(partyMove(b, mv('strategist', 'offline'), false).damage === 4, 'weaken +1 (2)');
  b.hp = 10;
  ok(partyMove(b, mv('suit', 'hardstop'), false).damage === 3, 'weaken wears off after two');
}
{
  // time: puts minutes back, never above the start
  const b = createBattle(ENEMIES.gotasec, ['suit']);
  b.clock = 30;
  const r = partyMove(b, mv('suit', 'loopin'), false);
  ok(b.clock === 45 && r.minutesShown === 15, 'time adds minutes');
  b.clock = 55; partyMove(b, mv('suit', 'loopin'), false);
  ok(b.clock === 60, 'time caps at the starting clock');
}
{
  // skip: enemy loses its next turn
  const b = createBattle(ENEMIES.gotasec, ['technologist']);
  partyMove(b, mv('technologist', 'mute'), false);
  partyMove(b, mv('technologist', 'mute'), false);
  const e = enemyTurn(b);
  ok(e.skipped && !enemyDue(b), 'skip: enemy turn is lost');
  partyMove(b, { power: 1 }, false); partyMove(b, { power: 1 }, false);
  ok(enemyTurn(b).move, 'skip is used up');
}
{
  // block: next enemy move blocked automatically (no move uses it now; the rule still works)
  const b = createBattle(ENEMIES.gotasec, ['technologist']);
  partyMove(b, { power: 1, effect: 'block' }, false);
  const l = enemyLands(b, ENEMIES.gotasec.moves[0], false);
  ok(l.blocked && l.auto && b.clock === 60, 'block: next move is blocked');
  ok(!enemyLands(b, ENEMIES.gotasec.moves[0], false).blocked, 'block is used up');
}
// ---- focus (Headphones On) ----
{
  const hp = mv('technologist', 'headphones');
  ok(hp.effect === 'focus' && !Object.values(MOVES).flat().some((m) => m.effect === 'block'), 'Headphones On is focus; no move blocks now');
  ok(typeof BATTLE_COPY.focus === 'string' && BATTLE_COPY.focus.length > 0, 'BATTLE_COPY.focus exists');
  const b = createBattle(ENEMIES.gotasec, ['technologist', 'suit']);
  ok(b.mods.focus === 0, 'a fight starts with no focus');
  const r0 = partyMove(b, hp, false);
  ok(!r0.perfect && !r0.focused && r0.damage === 1, 'Headphones On itself is judged normally (off-beat: GOOD)');
  ok(b.mods.focus === 2 && b.mods.focusBy === 'technologist' && r0.focus === 2, 'focus: two charges after it lands');
  const r1 = partyMove(b, mv('suit', 'hardstop'), false);
  ok(r1.perfect && r1.focused && r1.damage === 4 && b.mods.focus === 1, 'focus 1: off-beat hit counts PERFECT (+1), one charge used');
  ok(perfectCounted(r1) && battleNumbers(r1)[0].tone === 'perfect', 'focus 1: shows as a counted PERFECT');
  enemyTurn(b); enemyLands(b, ENEMIES.gotasec.moves[0], false);
  ok(b.mods.focus === 1, 'the enemy turn and an undefended move do not use a charge');
  const r2 = partyMove(b, mv('technologist', 'mute'), false);
  ok(r2.perfect && r2.focused && r2.damage === 2 && b.mods.focus === 0, 'focus 2: second off-beat hit PERFECT, charges gone');
  const r3 = partyMove(b, mv('suit', 'hardstop'), false);
  ok(!r3.perfect && !r3.focused && r3.damage === 3, 'third hit judged normally again');
  ok(b.mods.skip === true, "You're On Mute still sets skip while focused");
}
{
  // An on-beat hit while focused: still PERFECT, still uses a charge (no double bonus).
  const b = createBattle(ENEMIES.gotasec, ['technologist']);
  partyMove(b, mv('technologist', 'headphones'), true);
  ok(b.mods.focus === 2, 'an on-beat Headphones On also gives two');
  const r = partyMove(b, mv('technologist', 'mute'), true);
  ok(r.perfect && r.damage === 2 && b.mods.focus === 1, 'on-beat focused hit: PERFECT once, a charge used');
}
{
  // Reset, not stack: Headphones On again while charges remain uses one, then sets back to 2.
  const b = createBattle(ENEMIES.gotasec, ['technologist']);
  partyMove(b, mv('technologist', 'headphones'), false);
  const r = partyMove(b, mv('technologist', 'headphones'), false);
  ok(r.focused && r.perfect && b.mods.focus === 2, 'focus again: the move itself is focused, then reset to 2 (not 3)');
  partyMove(b, mv('technologist', 'headphones'), false);
  ok(b.mods.focus === 2, 'never more than 2');
}
{
  // No tap (the ring ran out): judged as before, keeps the charges.
  const b = createBattle(ENEMIES.gotasec, ['technologist']);
  partyMove(b, mv('technologist', 'headphones'), false);
  const r = partyMove(b, mv('technologist', 'mute'), false, Math.random, { tapped: false });
  ok(!r.perfect && !r.focused && r.damage === 1 && b.mods.focus === 2, 'no tap: not PERFECT, charges kept');
  // A tapped gamble that backfires still spends its charge.
  const bc = createBattle(ENEMIES.gotasec, ['technologist', 'ceo']);
  partyMove(bc, mv('technologist', 'headphones'), false);
  const g = partyMove(bc, mv('ceo', 'thought'), false, () => 0.9);
  ok(g.focused && g.perfect && g.gamble === 'lose' && bc.mods.focus === 1, 'a backfiring gamble uses the charge');
}
{
  // perfectOnly: a focused off-beat hit lands; charges carry over a form change.
  const pf = { forms: [{ id: 'a', hp: 1, moves: [{ id: 'x', drain: 1 }] }, { id: 'b', hp: 20, perfectOnly: true, mercyAfter: 99, moves: [{ id: 'y', drain: 1 }] }], clock: 60 };
  const b = createBattle(pf, ['technologist', 'suit']);
  const r0 = partyMove(b, mv('technologist', 'headphones'), false);
  ok(r0.formDown && b.form === 1 && b.mods.focus === 2, 'form change keeps the charges');
  const r1 = partyMove(b, mv('suit', 'hardstop'), false);
  ok(!r1.missed && r1.damage === 4 && b.hp === 16, 'focused off-beat hit lands on a perfectOnly form');
  const r2 = partyMove(b, mv('technologist', 'mute'), false);
  ok(!r2.missed && r2.damage === 2 && b.mods.focus === 0, 'second focused hit lands too');
  const r3 = partyMove(b, mv('suit', 'hardstop'), false);
  ok(r3.missed && r3.damage === 0, 'third off-beat hit misses the perfectOnly form again');
  // The real last form of the Committee.
  const cm = ENEMIES.committee;
  const last = cm.forms && cm.forms[cm.forms.length - 1];
  ok(last && last.perfectOnly, 'the Committee ends on a perfectOnly form');
  const bb = createBattle(cm, ['technologist', 'suit']);
  bb.form = cm.forms.length - 1; bb.hp = bb.maxHp = last.hp;
  partyMove(bb, mv('technologist', 'headphones'), false);
  const rr = partyMove(bb, mv('suit', 'hardstop'), false);
  ok(!rr.missed && rr.damage > 0 && rr.perfect, "focus works against the Committee's last form");
}
{
  // Not carried between fights.
  const b = createBattle(ENEMIES.gotasec, ['technologist']);
  partyMove(b, mv('technologist', 'headphones'), false);
  const b2 = createBattle(ENEMIES.gotasec, ['technologist']);
  ok(b.mods.focus === 2 && b2.mods.focus === 0 && b2.mods.focusBy === null, 'a new fight starts with no charges');
  ok(!partyMove(b2, mv('technologist', 'mute'), false).perfect, 'so its first off-beat hit is not PERFECT');
}
{
  // gamble
  const b = createBattle(ENEMIES.gotasec, ['ceo']);
  const w = partyMove(b, mv('ceo', 'thought'), false, () => 0.2);
  ok(w.gamble === 'win' && w.damage === 6, 'gamble win lands for power');
  const l = partyMove(b, mv('ceo', 'thought'), true, () => 0.9);
  ok(l.gamble === 'lose' && l.damage === 0 && l.healed === 3 && b.hp === 7, 'gamble loss heals the enemy');
  const b2 = createBattle(ENEMIES.gotasec, ['ceo']); b2.hp = 9;
  ok(partyMove(b2, mv('ceo', 'thought'), false, () => 0.9).healed === 1 && b2.hp === 10, 'heal never above max');
}
{
  // leave
  const b = createBattle(ENEMIES.gotasec, ['ceo', 'suit']);
  const r = partyMove(b, mv('ceo', 'gottarun'), false);
  ok(r.damage === 5 && b.members[0].left, 'leave lands, then they leave');
  ok(currentActor(b).id === 'suit', 'a member who left is skipped');
  partyMove(b, mv('suit', 'hardstop'), false);
  enemyTurn(b);
  ok(currentActor(b).id === 'suit', 'still skipped later');
  const b3 = createBattle(ENEMIES.gotasec, ['ceo']);
  partyMove(b3, mv('ceo', 'gottarun'), false);
  ok(!activeMembers(b3).length && currentActor(b3) === null && enemyDue(b3), 'everyone left: the enemy just goes');
}

// ---- defend, clock, timeout ----
{
  const b = createBattle(ENEMIES.gotasec, PARTY);
  const l = enemyLands(b, ENEMIES.gotasec.moves[2], true);
  ok(l.blocked && !l.auto && b.clock === 60, 'defended move: no drain');
  enemyLands(b, ENEMIES.gotasec.moves[2], false);
  enemyLands(b, ENEMIES.gotasec.moves[2], false);
  ok(b.clock === 20 && !b.done, 'clock drains');
  const t = enemyLands(b, ENEMIES.gotasec.moves[2], false);
  ok(t.timeout && b.done === 'timeout' && b.clock === 0, 'clock runs out: timeout');
}
{
  const b = createBattle(ENEMIES.gotasec, PARTY);
  b.hp = 2;
  const r = partyMove(b, mv('artdirector', 'stare'), false);
  ok(r.win && b.done === 'win' && b.hp === 0, 'win when hp is gone');
}

// ---- committee: forms, clock carried, tweaks, heal, perfectOnly ----
{
  const C = ENEMIES.committee;
  const b = createBattle(C, PARTY);
  ok(b.forms.length === 3 && b.hp === 14 && b.clock === 120, 'committee starts in form one');
  const tweaks = [];
  let e = enemyTurn(b);
  let l = enemyLands(b, e.move, false, tweaks);
  ok(l.tweak === 'dog' && tweaks.join() === 'dog' && b.clock === 110, 'unblocked tweak lands on the card');
  e = enemyTurn(b);
  l = enemyLands(b, e.move, true, tweaks);
  ok(l.saved === 'legal' && !tweaks.includes('legal') && b.clock === 110, 'blocked tweak is saved');
  l = enemyLands(b, C.forms[0].moves[0], false, tweaks);
  ok(l.tweak === null && tweaks.length === 1 && l.drain === 10, 'a tweak happens only once; repeat just drains');
  l = enemyLands(b, C.forms[0].moves[0], true, tweaks);
  ok(l.saved === null, 'blocking an already-done tweak saves nothing');
  b.clock = 80;
  b.hp = 1;
  const r = partyMove(b, mv('suit', 'hardstop'), false);
  ok(r.formDown && r.nextForm && r.nextForm.id === 'aligned' && b.hp === 10 && !b.done, 'form one falls, form two arrives');
  ok(b.clock === 80, 'clock carries across forms');
  b.hp = 5;
  e = enemyTurn(b); e = enemyTurn(b);
  ok(e.move.id === 'round', 'form two cycles its own moves');
  l = enemyLands(b, e.move, false, tweaks);
  ok(l.healed === 3 && b.hp === 8, 'heal move heals the enemy');
  b.hp = 1;
  partyMove(b, mv('suit', 'hardstop'), false);
  ok(formOf(b).id === 'tweak' && b.hp === 3, 'last form: one small tweak');
  // perfectOnly with mercy on the 6th try
  let misses = 0;
  for (let i = 0; i < 5; i++) if (partyMove(b, { power: 1 }, false).missed) misses++;
  ok(misses === 5 && b.hp === 3, 'off-beat hits miss on a perfectOnly form');
  const sixth = partyMove(b, { power: 1 }, false);
  ok(!sixth.missed && b.hp === 2, 'the sixth try lands anyway (mercy)');
  const p = partyMove(b, { power: 1 }, true);
  ok(!p.missed && p.damage === 2 && b.done === 'win', 'a perfect lands and finishes it');
}
{
  const b = createBattle(ENEMIES.committee, PARTY);
  b.form = 2; b.hp = 3; b.maxHp = 3;
  const r = partyMove(b, { power: 3 }, true);
  ok(r.win, 'a perfect on the first try lands');
}

// ---- the card is what's at stake: the card-changing forms answer every party turn, and throw all seven ----
{
  const C = ENEMIES.committee;
  ok(C.forms[0].every === 1 && !C.forms[1].every && C.forms[2].every === 1, 'the Committee and One Small Tweak go after every party turn; Aligned waits for two');
  const all = C.forms.flatMap((f) => f.moves.map((m) => m.tweak).filter(Boolean));
  ok(all.length === 7 && new Set(all).size === 7 && all.every((t) => CARD.tweaks[t] && CARD.tweaks[t].note), 'seven different changes, each with its note');
  ok(Object.keys(CARD.tweaks).length === 7 && Object.keys(CARD.tweaks).every((t) => all.includes(t)), 'every change on the card list can be thrown');
  ok(C.forms[2].moves.every((m) => m.name === 'Just One Thing' && m.say === 'Just one thing.' && m.drain === 5), 'One Small Tweak says the same thing every time');
  const b = createBattle(C, PARTY);
  ok(!enemyDue(b), 'the party goes first');
  partyMove(b, { power: 1 }, false);
  ok(enemyDue(b), 'form one answers after one party turn');
  const tweaks = [];
  for (let i = 0; i < 4; i++) { const e = enemyTurn(b); enemyLands(b, e.move, false, tweaks); partyMove(b, { power: 1 }, false); }
  ok(tweaks.join() === 'dog,legal,logo,pop', 'never blocking: all four of the Committee\'s changes land');
  b.hp = 1; partyMove(b, { power: 3 }, false);
  ok(formOf(b).id === 'aligned', 'form two');
  enemyLands(b, enemyTurn(b).move, false, tweaks);
  ok(!enemyDue(b), 'Aligned has just gone');
  partyMove(b, { power: 1 }, false);
  ok(!enemyDue(b), 'Aligned waits for a second party turn');
  b.hp = 1; partyMove(b, { power: 3 }, false);
  ok(formOf(b).id === 'tweak', 'form three');
  const saved = [];
  for (let i = 0; i < 3; i++) {
    const e = enemyTurn(b);
    const l = enemyLands(b, e.move, i === 1, tweaks);   // the second one is blocked
    if (l.saved) saved.push(l.saved);
    partyMove(b, { power: 1 }, false);                   // off the beat: misses, the Tweak answers again
    ok(enemyDue(b) || b.done, 'One Small Tweak answers every miss');
  }
  ok(tweaks.slice(4).join() === 'exclaim,blue' && saved.join() === 'nudge', 'each unblocked Just One Thing leaves its own mark; a blocked one leaves none: ' + tweaks + ' / ' + saved);
  const again = enemyLands(b, enemyTurn(b).move, false, tweaks);
  ok(again.tweak === null && again.drain === 5, 'a change that already landed only drains when it comes round again');
  const back = enemyLands(b, enemyTurn(b).move, false, tweaks);
  ok(back.tweak === 'nudge', 'a blocked change comes round again');
}

// ---- words ----
{
  ok(fill(BATTLE_COPY.uses, { who: 'Suit', move: 'Hard Stop' }) === 'Suit: Hard Stop!', 'fill who/move');
  ok(fill(BATTLE_COPY.time, { minutes: 15 }) === 'You get 15 minutes back.', 'fill minutes');
  ok(clockText(120) === '2:00' && clockText(65) === '1:05' && clockText(0) === '0:00' && clockText(-5) === '0:00', 'clock text');
  ok(copyAt(COPY, 'gotasec.open') === 'Got a sec?', 'copy path');
  ok(copyLines(COPY, ENEMIES.gotasec.win).length === 2, 'win lines from paths');
  ok(copyLines(COPY, ENEMIES.committee.timeout).length === 3, 'timeout lines from paths');
  ok(copyLines(COPY, ['nope.nope']).length === 0, 'missing path is empty');
  for (const f of ENEMIES.committee.forms) for (const m of f.moves) if (m.tweak) ok(CARD.tweaks[m.tweak] && CARD.tweaks[m.tweak].note, 'tweak note exists ' + m.tweak);
  for (const job of Object.keys(MOVES)) ok(MOVES[job].length === 2, 'two moves for ' + job);
}

// ---- the numbers that pop (damage, heal, clock) ----
{
  const only = (list) => list.map((n) => `${n.at}:${n.text}:${n.tone}`).join(' ');
  const b = createBattle(ENEMIES.gotasec, PARTY);
  const hp0 = b.hp, clock0 = b.clock;
  const r = partyMove(b, mv('copywriter', 'longstory'), false);
  ok(only(battleNumbers(r)) === 'enemy:-3:hit', 'a GOOD hit pops -3 off the enemy');
  ok(!perfectCounted(r), 'no +1 on a GOOD hit');
  const r2 = partyMove(b, mv('artdirector', 'squint'), true);
  ok(only(battleNumbers(r2)) === 'enemy:-3:perfect' && perfectCounted(r2), 'a PERFECT pops -3 (power 2 + 1), perfect tone, +1 counted');
  ok(b.hp === hp0 - 6 && b.clock === clock0, 'showing numbers changes nothing');
  const e = enemyTurn(b);
  const er = enemyLands(b, e.move, false);
  ok(only(battleNumbers(er)) === 'clock:-0:15:drain', 'an undefended drain pops -0:15 off the clock');
  const b2 = createBattle(ENEMIES.gotasec, PARTY); enemyLands(b2, ENEMIES.gotasec.moves[2], false);
  const er2 = enemyLands(b2, ENEMIES.gotasec.moves[0], true);
  ok(battleNumbers(er2).length === 0, 'a blocked move pops nothing');
  // time back (only what actually came back)
  const r3 = partyMove(b2, mv('suit', 'loopin'), false);
  ok(only(battleNumbers(r3)) === 'enemy:-1:hit clock:+0:15:heal', 'Loop In Later: -1 and +0:15');
  const b3 = createBattle(ENEMIES.gotasec, PARTY);
  b3.next = 2;
  ok(only(battleNumbers(partyMove(b3, mv('suit', 'loopin'), false))) === 'enemy:-1:hit', 'no time number when the clock was already full');
  // gamble backfire: no damage number, a green heal
  const b4 = createBattle(ENEMIES.gotasec, PARTY); b4.hp = 5; b4.next = 3;
  const g = partyMove(b4, mv('ceo', 'thought'), true, () => 0.9);
  ok(only(battleNumbers(g)) === 'enemy:+3:heal' && !perfectCounted(g), 'a backfire pops +3 heal and no damage, no +1');
  // the perfect-only last form: a miss shows nothing
  const c = createBattle(ENEMIES.committee, PARTY); c.form = 2; c.hp = 3; c.maxHp = 3;
  const miss = partyMove(c, mv('copywriter', 'longstory'), false);
  ok(miss.missed && battleNumbers(miss).length === 0, 'a miss on the perfect-only form pops nothing');
  // enemy heal (One More Round)
  const c2 = createBattle(ENEMIES.committee, PARTY); c2.form = 1; c2.maxHp = 10; c2.hp = 5;
  const heal = enemyLands(c2, ENEMIES.committee.forms[1].moves[1], false);
  ok(only(battleNumbers(heal)) === 'enemy:+3:heal clock:-0:10:drain', 'One More Round: -0:10 and +3');
  // the +1 only when it counted: a capped hit
  const b5 = createBattle(ENEMIES.gotasec, PARTY); b5.hp = 2;
  ok(!perfectCounted(partyMove(b5, mv('copywriter', 'longstory'), true)), 'no +1 when the hit was capped by HP left');
  const b6 = createBattle(ENEMIES.gotasec, PARTY); b6.mods.weaken = 2;
  const w = partyMove(b6, mv('copywriter', 'longstory'), true);
  ok(w.damage === 5 && perfectCounted(w), 'weakened PERFECT: 5, +1 counted');
  ok(battleNumbers(null).length === 0, 'nothing in, nothing out');
  // every move has a desc (the button line)
  for (const job of Object.keys(MOVES)) for (const m of MOVES[job]) ok(typeof m.desc === 'string' && m.desc.length > 0, 'desc for ' + m.id);
}

// ---- side fights, general: any single-form enemy with a sprite plays the same way ----
{
  for (const id of ['gotasec', 'followup', 'hold']) {
    const E = ENEMIES[id];
    ok(E && E.sprite && !E.forms, id + ': a single-form sprite enemy');
    const b = createBattle(E, PARTY);
    ok(b.hp === E.hp && b.clock === E.clock && b.maxClock === E.clock, id + ': starts with its data hp and clock');
    ok(copyLines(COPY, [E.open]).length === 1 && copyLines(COPY, E.win).length >= 1 && copyLines(COPY, E.timeout).length >= 1, id + ': open, win and timeout lines exist');
    // Play it out undefended: it always ends, one way or the other.
    let n = 0;
    while (!b.done && n++ < 200) {
      if (enemyDue(b)) { const e = enemyTurn(b); if (e.move) enemyLands(b, e.move, false); }
      else partyMove(b, MOVES[currentActor(b).id][0], false, () => 0.9);
    }
    ok(b.done === 'win' || b.done === 'timeout', id + ': the fight ends (' + b.done + ')');
    // Clock only: let every move land, and it times out.
    const t = createBattle(E, PARTY); let k = 0;
    while (!t.done && k++ < 50) { const e = enemyTurn(t); enemyLands(t, e.move, false); }
    ok(t.done === 'timeout' && t.clock === 0, id + ': the clock runs out');
  }
  ok(ENEMIES.gotasec.loot === 'invite' && !ENEMIES.followup.loot && !ENEMIES.hold.loot, 'only the bullpen Got-a-sec has loot');
  // Which side fights are over: kept apart from the card state.
  const sides = {};
  ok(!sideOver(sides, 'followup'), 'nothing over yet');
  recordSide(sides, 'followup', 'win'); recordSide(sides, 'hold', 'timeout'); recordSide(sides, 'gotasec', 'nonsense');
  ok(sides.followup === 'win' && sides.hold === 'timeout' && !('gotasec' in sides), 'win and timeout recorded, anything else ignored');
  ok(sideOver(sides, 'hold') && !sideOver(sides, 'gotasec'), 'sideOver');
}

// ---- "leave": a wanderer is gone for good once its fight is over ----
{
  const fu = STUDIO.npcs.find((n) => n.id === 'followup'), hold = BOARD.npcs.find((n) => n.id === 'hold'), gs = BULLPEN.npcs.find((n) => n.id === 'gotasec');
  ok(fu && fu.after === 'leave' && fu.encounter === 'followup', 'studio: the follow-up leaves after his fight');
  ok(hold && hold.after === 'leave' && hold.sprite === 'hold' && hold.encounter === 'hold', 'boardroom: the Hold leaves after its fight');
  ok(!wandererGone(fu, {}) && wandererGone(fu, { followup: 'win' }) && wandererGone(fu, { followup: 'timeout' }), 'gone after a win or a timeout, not before');
  ok(!wandererGone(hold, { followup: 'win' }) && wandererGone(hold, { hold: 'timeout' }), 'each by its own fight');
  ok(!wandererGone(gs, { gotasec: 'win' }), 'the bullpen Got-a-sec (no after) stays and parks');
}

// ---- the Hold's penalty on the Committee clock ----
{
  const P = ENEMIES.hold.penalty;
  ok(P && P.fight === 'committee' && P.minutes === 15, 'hold.penalty: 15 minutes off the committee');
  ok(penaltyFor({}, ENEMIES, 'committee') === 0, 'never met: no penalty');
  ok(penaltyFor({ hold: 'win' }, ENEMIES, 'committee') === 0, 'won: no penalty');
  ok(penaltyFor({ hold: 'timeout' }, ENEMIES, 'committee') === 15, 'timed out: 15 minutes');
  ok(penaltyFor({ hold: 'timeout' }, ENEMIES, 'gotasec') === 0, 'only the fight it names');
  ok(penaltyFor({ followup: 'timeout', gotasec: 'timeout' }, ENEMIES, 'committee') === 0, 'fights without a penalty cost nothing');
  ok(penaltyFor({ hold: 'timeout' }, { hold: { penalty: { fight: 'x', minutes: 5 } }, other: { penalty: { fight: 'x', minutes: 7 } } }, 'x') === 5, 'only timed-out fights count');
  const c = createBattle(ENEMIES.committee, PARTY);
  const start = clockAfterPenalty(c.clock, penaltyFor({ hold: 'timeout' }, ENEMIES, 'committee'));
  ok(c.clock === 120 && start === 105, 'committee: 120 minutes, 105 after a Hold timeout');
  ok(clockText(ENEMIES.committee.shipsAt - 120) === '3:00' && clockText(ENEMIES.committee.shipsAt - start) === '3:15', 'the committee opens at 3:00, or 3:15 after a Hold timeout');
  ok(clockAfterPenalty(10, 15) === 1 && clockAfterPenalty(60, 0) === 60, 'a penalty never empties the clock');
}

// ---- `until`: the Hold leaves once Consensus is won, fought or not ----
{
  const hold = BOARD.npcs.find((n) => n.id === 'hold');
  ok(hold.until === 'consensus', 'the Hold has until: consensus');
  ok(!wandererDone(hold, { consensus: false }) && wandererDone(hold, { consensus: true }), 'gone once Consensus is won, not before');
  ok(!wandererDone(STUDIO.npcs.find((n) => n.id === 'followup'), { consensus: true, construction: true }), 'no until: stays');
  const sides = {};
  ok(wandererDone(hold, { consensus: true }) && penaltyFor(sides, ENEMIES, 'committee') === 0 && !sideOver(sides, 'hold'), 'leaving by until records nothing and costs nothing');
}

console.log(`${pass} passed, ${fail} failed`);
process.exit(fail ? 1 : 0);
