import test from 'node:test';
import assert from 'node:assert/strict';
import Combat from '../src/systems/Combat.js';
import ShoppingSession from '../src/systems/ShoppingSession.js';
import { allItems, getShopCatalog } from '../src/data/shopCatalog.js';
import { combatItems } from '../src/data/combatItems.js';
import { getItemDetails } from '../src/utils/itemDetails.js';
import { getFootprintCells, rotateFootprint } from '../src/utils/rotation.js';

const spear = allItems.find(item => item.id === 'spear');
const board = items => ({ columns: 8, rows: 8, bags: [], items });

test('lança é geral, comprável sem receita e ocupa quatro espaços retos em qualquer giro', () => {
  for (const classId of [null, 'arthur']) assert.ok(getShopCatalog(classId).some(item => item.id === 'spear'));
  const details = getItemDetails('spear');
  assert.equal(details.itemClass.id, 'general');
  assert.equal(details.rarity.id, 'rare');
  assert.deepEqual(details.recipes, []);
  assert.notEqual(spear.acquisition, 'fusion');
  assert.equal(spear.width, 1);
  assert.equal(spear.height, 4);
  for (let turns = 0; turns < 4; turns++) {
    const rotated = rotateFootprint(spear, turns);
    const cells = getFootprintCells(rotated);
    assert.equal(cells.length, 4);
    assert.equal(new Set(cells.map(cell => turns % 2 ? cell.y : cell.x)).size, 1);
  }
  const session = new ShoppingSession();
  session.offers[0] = { id: 'spear', sold: false, locked: false };
  const gold = session.gold;
  assert.equal(session.buy('spear'), null);
  assert.equal(session.gold, gold - spear.price);
  const bought = session.board.items.find(item => item.catalogId === 'spear');
  assert.ok(bought);
  assert.equal(bought.width * bought.height, 4);
});

test('lança causa mais dano que espada de ferro, demora mais e só ataca equipada', () => {
  assert.ok(combatItems.spear.damage > combatItems['iron-sword'].damage);
  assert.ok(combatItems.spear.cooldown > combatItems['iron-sword'].cooldown);
  for (const side of ['player', 'enemy']) {
    const equipped = { ...spear, x: 0, y: 0 };
    const combat = new Combat(board(side === 'player' ? [equipped] : []),
      board(side === 'enemy' ? [equipped] : []), { random: () => 0.5 });
    assert.deepEqual(combat.advance(3400), []);
    const hit = combat.advance(100).find(event => event.type === 'attack');
    assert.equal(hit.side, side);
    assert.equal(hit.damage, 5);
    assert.equal(hit.healthDamage, 5);
    assert.equal(combat.fighters[side].stamina, 2.4);
  }
  const stored = new Combat(board([{ ...spear, x: null, y: null }]), board([]));
  assert.equal(stored.fighters.player.weapons.length, 0);
});

test('penetração divide o dano entre vida e armadura para ambos os lados', () => {
  assert.ok(getItemDetails('spear').effectRows.some(row => row.label === 'Penetração de armadura' && row.value.includes('30%')));
  for (const side of ['player', 'enemy']) {
    for (const [armor, expectedArmor, expectedHealth] of [[10, 3.5, 1.5], [2, 2, 3], [0, 0, 5]]) {
      const target = side === 'player' ? 'enemy' : 'player';
      const combat = new Combat(board(side === 'player' ? [{ ...spear, x: 0, y: 0 }] : []),
        board(side === 'enemy' ? [{ ...spear, x: 0, y: 0 }] : []), { random: () => 0.5 });
      combat.fighters[target].armor = armor;
      const hit = combat.advance(3500).find(event => event.type === 'attack');
      assert.equal(hit.armorDamage, expectedArmor);
      assert.equal(hit.healthDamage, expectedHealth);
      assert.equal(hit.armorDamage + hit.healthDamage, hit.damage);
      assert.equal(combat.fighters[target].armor, armor - expectedArmor);
      assert.equal(combat.fighters[target].health, 30 - expectedHealth);
    }
  }
});

test('penetração respeita bloqueio total, parcial, erro e redução de dano', () => {
  const create = () => new Combat(board([{ ...spear, x: 0, y: 0 }]), board([]), { random: () => 0.5 });
  const attack = { type: 'attack', side: 'player', target: 'enemy', itemId: 'spear', hit: true, damage: 5 };
  for (const [block, healthDamage, armorDamage] of [[5, 0, 0], [2, 0.9, 2.1]]) {
    const combat = create();
    combat.fighters.enemy.armor = 10;
    combat.fighters.enemy.shields = [{ id: 'test-shield', blockChance: 1, blockDamage: block, extraBlockChance: 0 }];
    const hit = combat.applyAttack(attack);
    assert.equal(hit.healthDamage, healthDamage);
    assert.equal(hit.armorDamage, armorDamage);
  }
  const reduced = create();
  reduced.fighters.enemy.armor = 10;
  reduced.fighters.enemy.armoredDamageMultiplier = 0.9;
  const hit = reduced.applyAttack(attack);
  assert.equal(hit.armorDamage, 3.15);
  assert.equal(hit.healthDamage, 1.35);
  const missed = new Combat(board([{ ...spear, x: 0, y: 0 }]), board([]), { random: () => 0.99 });
  missed.fighters.enemy.armor = 10;
  const miss = missed.advance(3500).find(event => event.type === 'attack');
  assert.equal(miss.hit, false);
  assert.equal(miss.healthDamage, 0);
  assert.equal(miss.armorDamage, 0);
});

test('crítico aumenta as duas parcelas e penetração letal não permite cura', () => {
  const combat = new Combat(board([{ ...spear, x: 0, y: 0 }]), board([]), { random: () => 0 });
  combat.fighters.enemy.armor = 10;
  const hit = combat.advance(3500).find(event => event.type === 'attack');
  assert.equal(hit.critical, true);
  assert.equal(hit.damage, 7.5);
  assert.equal(hit.healthDamage, 2.25);
  assert.equal(hit.armorDamage, 5.25);
  const lethal = new Combat(board([{ ...spear, x: 0, y: 0 }]), board([]), { random: () => 0.5 });
  lethal.fighters.enemy.armor = 100;
  lethal.fighters.enemy.health = 1;
  lethal.fighters.enemy.damageHealers = [{ id: 'healer', ratio: 1 }];
  lethal.advance(3500);
  assert.equal(lethal.fighters.enemy.health, 0);
  assert.equal(lethal.result, 'victory');
});
