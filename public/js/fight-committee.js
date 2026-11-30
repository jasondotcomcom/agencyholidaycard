// The Committee: the final boss, three forms, one clock. Its moves try to change the card.
import { COPY } from '../data/copy.js';
import { ENEMIES } from '../data/battles.js';
import { CARD } from '../data/card.js';
import { TurnBattle } from './turnbattle.js';
import { copyAt } from './logic.js';
import { drawCardArt } from './cardview.js';

export class CommitteeFight extends TurnBattle {
  static con = 'consensus';
  static won(state) { return !!state.cons.consensus; }
  static intro() { return COPY.consensus.intro; }

  constructor(game, after) {
    const E = ENEMIES.committee;
    const card = game.state.card;
    if (!Array.isArray(card.tweaks)) card.tweaks = [];
    super(game, 'committee', E, {
      clockLabel: copyAt(COPY, E.clockLabel),
      shipsAt: E.shipsAt,
      tweaks: card.tweaks,
      tweakNote: (id) => (CARD.tweaks[id] && CARD.tweaks[id].note) || '',
      savedLine: COPY.consensus.saved,
      showCard: (ctx, x, y, scale, now) => drawCardArt(ctx, game.state, x, y, scale, now),
      // Win or timeout: either way it is decided, and the big drums come in.
      onEnd: () => {
        game.state.cons.consensus = true;
        game.audio.unlockLayer('consensus');
        game.audio.stinger('unlock');
      },
      after: () => { if (after) after(); },
    });
  }
}
