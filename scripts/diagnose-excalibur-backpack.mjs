import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { allItems } from '../src/data/shopCatalog.js';
import { createOpponent } from '../src/systems/OpponentPlanner.js';
import Combat, { createFighter } from '../src/systems/Combat.js';
import PackingBoard from '../src/systems/PackingBoard.js';
import { seededRandom } from '../src/utils/seededRandom.js';
import { getStarTargets } from '../src/utils/itemStars.js';

const positions = [
  ['excalibur', 3, 1], ['iron-shield', 1, 2], ['haste-stone', 5, 4], ['potion', 6, 3],
  ['oath-ring', 2, 1], ['whetstone', 5, 3], ['potion', 6, 4], ['vampiric-chestplate', 1, 5],
  ['armored-crystal', 1, 6], ['vital-crystal', 1, 7], ['vital-crystal', 1, 8], ['vigor-potion', 2, 8],
  ['whetstone', 2, 4], ['vital-crystal', 1, 4], ['white-crystal', 4, 6], ['red-crystal', 4, 7],
  ['blue-crystal', 4, 8], ['black-crystal', 3, 8],
];
const item = (id, x, y, index) => ({ ...allItems.find(piece => piece.id === id),
  id: `${id}#${index}`, catalogId: id, x: x - 1, y: y - 1, rotation: 0 });
// Bag positions were not supplied. Compare neutral coverage with the usual initial knight bag.
const boards = [false, true].map(knightBag => new PackingBoard({ classId: 'arthur', columns: 8, rows: 8,
  bags: [[1, 1], [5, 1], [1, 5], [5, 5]].map(([x, y], index) => item(knightBag && index === 0 ? 'knight-bag' : 'traveler-bag', x, y, index)),
  items: positions.map(([id, x, y], index) => item(id, x, y, index)),
}));
for (const board of boards) for (const piece of board.items) {
  assert.equal(board.getPlacementError('item', piece.id, piece.x, piece.y), null);
}
const archived = JSON.parse(readFileSync('reports/rival-strategy-after.json', 'utf8')).rows;
const scenarios = [];
for (const [round, difficulty, groups] of [[10, 3, 6], [20, 5, 6], [30, 6, 4], [60, 9, 4]]) {
  const enemies = Array.from({ length: groups }, (_, seed) => {
    const saved = archived.find(row => row.round === round && row.seed === seed && row.difficulty === difficulty);
    return saved?.opponent ?? createOpponent(round, seed, { difficulty, includeHistory: false });
  });
  for (const [index, board] of boards.entries()) {
    let wins = 0, losses = 0, draws = 0, time = 0, health = 0;
    let minimumHealth = Infinity, nearDeath = 0;
    for (const [group, enemy] of enemies.entries()) for (let seed = 0; seed < 20; seed++) for (const reverse of [false, true]) {
      const sides = [board, enemy.board];
      if (reverse) sides.reverse();
      const combat = new Combat(...sides, { random: seededRandom(728391 + group * 104729 + seed * 7919) });
      combat.advance(180000);
      assert.ok(combat.result);
      const fighter = combat.fighters[reverse ? 'enemy' : 'player'];
      if (combat.result === 'draw') draws++;
      else if ((combat.result === 'victory') !== reverse) wins++;
      else losses++;
      time += combat.elapsedMs / 1000;
      health += fighter.health;
      minimumHealth = Math.min(minimumHealth, fighter.health);
      if (fighter.health < fighter.maxHealth * 0.25) nearDeath++;
    }
    const battles = wins + losses + draws;
    scenarios.push({ round, difficulty, groups, knightBag: Boolean(index), battles, wins, losses, draws,
      averageSeconds: +(time / battles).toFixed(2), averageRemainingHealth: +(health / battles).toFixed(2),
      minimumRemainingHealth: minimumHealth, finishedBelow25Percent: nearDeath });
  }
  console.log(JSON.stringify(scenarios.slice(-2)));
}
const attributes = boards.map((board, index) => {
  const fighter = createFighter(board);
  const weapon = fighter.weapons[0];
  return { knightBag: Boolean(index), health: fighter.health, armor: fighter.armor, stamina: fighter.stamina,
    damage: weapon.damage, accuracy: weapon.accuracy, cooldown: weapon.cooldown, staminaCost: weapon.staminaCost,
    arthurBonus: weapon.arthurBonus, redCrystalTargets: getStarTargets(board.items.find(piece => piece.catalogId === 'red-crystal'), board.items).map(piece => piece.catalogId) };
});
writeFileSync('reports/excalibur-backpack-diagnosis.json', JSON.stringify({ bagAssumption: 'Neutral 8x8 coverage; optionally initial knight bag at columns 1–4, rows 1–4.',
  positions, attributes, scenarios }, null, 2));
console.log(JSON.stringify(attributes));
