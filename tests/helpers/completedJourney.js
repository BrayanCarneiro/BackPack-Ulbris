import ShoppingSession from '../../src/systems/ShoppingSession.js';
import { setShopOffers } from './shopOffers.js';
import { encodeRun } from '../../src/systems/runCodec.js';

export function completeJourney({ victory = false, endless = false } = {}) {
  const session = new ShoppingSession({ classId: 'arthur', opponentSeed: 7 });
  const battle = result => { session.beginBattle(); session.finishBattle(result); };
  if (victory || endless) for (let i = 0; i < 9; i++) battle('victory');
  else for (let i = 0; i < 4; i++) battle('defeat');
  setShopOffers(session);
  for (const id of ['sword', 'refined-iron', 'potion']) {
    if (session.buy(id)) throw new Error('Fixture purchase failed');
  }
  session.board.move('item', 'sword', 0, 0, 1);
  session.board.move('item', 'refined-iron', 3, 0);
  battle(victory || endless ? 'victory' : 'defeat');
  if (endless) {
    session.continueEndless();
    for (let i = 0; i < 4; i++) battle('defeat');
    battle('draw');
  }
  session.completedAt = Math.max(Date.now(), session.startedAt);
  return session;
}
export const completedRaw = (owner, options) => encodeRun(completeJourney(options), 'completed', owner);
