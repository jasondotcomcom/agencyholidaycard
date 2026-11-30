// The Got-a-sec guy: the short side fight. A turn battle using ENEMIES.gotasec.
import { ENEMIES } from '../data/battles.js';
import { TurnBattle } from './turnbattle.js';

export class GotasecFight extends TurnBattle {
  static won(state) { return state.loot.includes(ENEMIES.gotasec.loot); }

  // after: called when the fight is over (the room parks him for good).
  constructor(game, after) {
    const E = ENEMIES.gotasec;
    super(game, 'gotasec', E, {
      onEnd: (kind) => {
        if (kind === 'win' && E.loot && !game.state.loot.includes(E.loot)) game.state.loot.push(E.loot);
      },
      after: () => { if (after) after(); },
    });
  }
}
