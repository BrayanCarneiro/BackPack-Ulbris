import test from 'node:test';
import assert from 'node:assert/strict';
import ShoppingSession from '../src/systems/ShoppingSession.js';
import PackingBoard from '../src/systems/PackingBoard.js';
import { allItems } from '../src/data/shopCatalog.js';
import { getCombatItem } from '../src/data/combatItems.js';
import { getStarTargets } from '../src/utils/itemStars.js';
import { getReadyFusions } from '../src/utils/itemFusions.js';
import { getArthurBonus } from '../src/utils/arthurPassive.js';
import { arrangeRivalItems, chooseRivalStrategy, scoreRivalBoard, shopRivalStrategically } from '../src/systems/RivalStrategy.js';
import { seededRandom } from '../src/utils/seededRandom.js';

const item = (id, index = 0, extra = {}) => ({ ...allItems.find(piece => piece.id === id), catalogId: id,
  id: `${id}#${index}`, x: null, y: null, ...extra });
const board = ids => new PackingBoard({ columns: 8, rows: 8, classId: 'arthur',
  bags: [item('knight-bag', 0, { x: 0, y: 0 }), item('traveler-bag', 0, { x: 4, y: 0 })],
  items: ids.map((id, index) => item(id, index)) });
function valid(source) {
  assert.ok(source);
  const packed = new PackingBoard(source);
  for (const piece of packed.items) assert.equal(packed.getPlacementError('item', piece.id, piece.x, piece.y), null);
}

test('rival organiza lança, armaduras e estrelas com posições e giros legais e sem modificar a origem', () => {
  const source = board(['spear', 'iron-armor', 'iron-shield', 'commander-helmet', 'haste-stone', 'refined-iron']);
  const original = structuredClone(source);
  const packed = arrangeRivalItems(source, 'bulwark');
  valid(packed);
  assert.deepEqual(structuredClone(source), original);
  const spear = packed.items.find(piece => piece.catalogId === 'spear');
  assert.ok(getArthurBonus(spear, packed) >= 0.1, 'Weapon touches at least two armor pieces');
  const haste = packed.items.find(piece => piece.catalogId === 'haste-stone');
  assert.ok(getStarTargets(haste, packed.items).some(piece => piece.id === spear.id));
  assert.deepEqual(arrangeRivalItems(source, 'bulwark'), packed, 'Packing is deterministic');
});

test('rival prepara fusão real de fogo e usa celeridade nas armas', () => {
  const packed = arrangeRivalItems(board(['quick-daggers', 'fire-stone', 'haste-stone', 'shield', 'vigor-potion']), 'fire');
  valid(packed);
  assert.ok(getReadyFusions(packed.items, 'arthur').some(fusion => fusion.resultId === 'flaming-daggers'));
  assert.ok(getStarTargets(packed.items.find(piece => piece.catalogId === 'haste-stone'), packed.items)
    .some(piece => piece.catalogId === 'quick-daggers'));
});

test('avaliação valoriza suporte ativo e estamina quando a configuração fica sem energia', () => {
  const packed = arrangeRivalItems(board(['flaming-daggers', 'flaming-daggers', 'haste-stone', 'haste-stone', 'haste-stone', 'shield']), 'fire');
  const single = arrangeRivalItems(board(['flaming-daggers', 'haste-stone', 'shield']), 'fire');
  const active = scoreRivalBoard(packed, 'fire');
  const inactive = new PackingBoard(single);
  inactive.items.filter(piece => piece.catalogId === 'haste-stone').forEach(piece => { piece.x = null; piece.y = null; });
  assert.ok(scoreRivalBoard(single, 'fire') > scoreRivalBoard(inactive, 'fire'));
  const supported = new PackingBoard(packed);
  supported.items.push(item('vigor-potion', 50, { x: 7, y: 7 }));
  assert.ok(scoreRivalBoard(supported, 'fire') > active, 'Stamina potions improve an energy-hungry build');
  const spear = board([]); spear.items = [item('spear', 0, { x: 0, y: 0 })];
  const before = scoreRivalBoard(spear, 'bulwark');
  spear.items.push(item('vigor-potion', 50, { x: 7, y: 7 }));
  assert.equal(scoreRivalBoard(spear, 'bulwark'), before, 'No imaginary value for unused stamina');
});

test('compras estratégicas substituem arma básica, compram defesa e respeitam ofertas, saldo e inventário', () => {
  const session = new ShoppingSession({ classId: 'arthur', campaign: false, random: seededRandom(77) });
  session.round = 8;
  session.gold = 24;
  session.offers = ['sword', 'hatchet', 'spear', 'leather-chestplate', 'haste-stone', 'vigor-potion']
    .map(id => ({ id, sold: false, locked: false }));
  for (const id of ['sword', 'hatchet']) assert.equal(session.buy(id), null);
  session.board = arrangeRivalItems(session.board, 'bulwark');
  const initial = structuredClone(session.board);
  const initialGold = session.gold;
  const actions = shopRivalStrategically(session, { strategy: 'bulwark', maxRerolls: 0 });
  valid(session.board);
  assert.ok(actions.some(action => action.sell), 'Outdated weapons may be sold');
  assert.ok(actions.some(action => action.buy === 'spear'));
  assert.ok(actions.some(action => action.buy === 'leather-chestplate'));
  const replay = new ShoppingSession({ classId: 'arthur', campaign: false });
  replay.round = 8; replay.gold = initialGold; replay.board = new PackingBoard(initial);
  replay.purchaseCounts = new Map([['knight-bag', 1], ['sword', 1], ['hatchet', 1]]);
  replay.offers = ['sword', 'hatchet', 'spear', 'leather-chestplate', 'haste-stone', 'vigor-potion']
    .map((id, index) => ({ id, sold: index < 2, locked: false }));
  for (const action of actions) {
    assert.equal(action.sell ? replay.sell('item', action.sell) : replay.buy(action.buy, action.slot), null);
    assert.equal(replay.gold, action.gold);
    assert.ok(replay.gold >= 0);
  }
  assert.deepEqual(replay.board.items.map(piece => piece.id).sort(), session.board.items.map(piece => piece.id).sort());
  assert.ok(session.board.items.some(piece => getCombatItem(piece).isArmor));
});

test('cache de geometria preserva identidade, Juramento e preço de cada cópia', () => {
  const first = board(['knight-greatsword', 'haste-stone']);
  arrangeRivalItems(first);
  const second = board(['knight-greatsword', 'haste-stone']);
  second.items[0].id = 'my-new-sword'; second.items[0].oathBattles = 2; second.items[0].price = 18;
  const packed = arrangeRivalItems(second);
  valid(packed);
  assert.equal(packed.items[0].id, 'my-new-sword');
  assert.equal(packed.items[0].oathBattles, 2);
  assert.equal(packed.items[0].price, 18);
});

test('estilo aproveita armas já construídas e prepara evolução do Cavaleiro com ingredientes reais', () => {
  assert.equal(chooseRivalStrategy(board(['flaming-daggers', 'shield']), 'bulwark'), 'fire');
  assert.equal(chooseRivalStrategy(board(['battle-axe', 'shield']), 'fire'), 'berserker');
  assert.equal(chooseRivalStrategy(board(['spear', 'shield']), 'duelist'), 'bulwark');
  const packed = arrangeRivalItems(board(['iron-sword', 'whetstone', 'haste-stone', 'refined-iron', 'shield']), 'duelist');
  valid(packed);
  assert.ok(getReadyFusions(packed.items, 'arthur').some(fusion => fusion.resultId === 'knight-greatsword'));
});
