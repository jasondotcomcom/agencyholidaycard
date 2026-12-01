// Side fights: short turn battles against one ENEMIES entry, keyed by enemy id (gotasec, followup, hold...).
// The result (win or timeout) goes in game.sides, never in the card state. An enemy with `loot` gives it on a win.
import { ENEMIES } from '../data/battles.js';
import { TurnBattle } from './turnbattle.js';
import { recordSide } from './logic.js';

export class SideFight extends TurnBattle {
  // Won: its fight was won (or, for an enemy with loot, the loot is already in hand).
  static won(state, sides, id) {
    const E = ENEMIES[id];
    if (sides && sides[id]) return sides[id] === 'win';
    return !!(E && E.loot && state.loot.includes(E.loot));
  }

  // after: called when the fight is over, with 'win' or 'timeout' (the room parks or removes the wanderer).
  constructor(game, id, after) {
    const E = ENEMIES[id];
    super(game, id, E, {
      onEnd: (kind) => {
        if (!game.sides) game.sides = {};
        recordSide(game.sides, id, kind);
        if (kind === 'win' && E.loot && !game.state.loot.includes(E.loot)) game.state.loot.push(E.loot);
      },
      after: (kind) => { if (after) after(kind); },
    });
  }
}

// The bullpen's Got-a-sec guy, kept by name.
export class GotasecFight extends SideFight {
  static won(state, sides) { return SideFight.won(state, sides, 'gotasec'); }
  constructor(game, after) { super(game, 'gotasec', after); }
}
