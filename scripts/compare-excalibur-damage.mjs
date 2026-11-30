import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { allItems } from '../src/data/shopCatalog.js';
import { combatItems } from '../src/data/combatItems.js';
import { createOpponent } from '../src/systems/OpponentPlanner.js';
import Combat, { createFighter } from '../src/systems/Combat.js';
import PackingBoard from '../src/systems/PackingBoard.js';
import { seededRandom } from '../src/utils/seededRandom.js';

const fixture = JSON.parse(readFileSync('reports/excalibur-backpack-diagnosis.json', 'utf8'));
const make = (id, x, y, index) => ({ ...allItems.find(piece => piece.id === id),
  catalogId: id, id: `${id}#${index}`, x: x - 1, y: y - 1, rotation: 0 });
const board = new PackingBoard({ classId: 'arthur', columns: 8, rows: 8,
  bags: [[1, 1], [5, 1], [1, 5], [5, 5]].map(([x, y], index) => make(index ? 'traveler-bag' : 'knight-bag', x, y, index)),
  items: fixture.positions.map(([id, x, y], index) => make(id, x, y, index)),
});
for (const piece of board.items) assert.equal(board.getPlacementError('item', piece.id, piece.x, piece.y), null);
const originalDamage = combatItems.excalibur.damage;
const opponentsPath = 'reports/excalibur-damage-opponents.json';
let panels;
try {
  // Freeze purchases and layouts at the old value, isolating the damage change on both combatants.
  combatItems.excalibur.damage = 20;
  if (existsSync(opponentsPath)) panels = JSON.parse(readFileSync(opponentsPath, 'utf8')).panels;
  else {
    const archived = JSON.parse(readFileSync('reports/rival-strategy-after.json', 'utf8')).rows;
    panels = [];
    for (const [round, difficulty, groups] of [[10, 3, 6], [20, 5, 6], [30, 6, 4], [60, 9, 4]]) {
      const enemies = [];
      for (let group = 0; group < groups; group++) {
        const saved = archived.find(row => row.round === round && row.difficulty === difficulty && row.seed === group);
        enemies.push(saved?.opponent ?? createOpponent(round, group, { difficulty, includeHistory: false }));
        console.log(`Reference: round ${round}, group ${group}`);
      }
      panels.push({ round, difficulty, enemies });
    }
    writeFileSync(opponentsPath, JSON.stringify({ referenceDamage: 20, panels }, null, 2));
  }
  const results = [];
  for (const damage of [20, 18, 16]) {
    combatItems.excalibur.damage = damage;
    const fighter = createFighter(board);
    for (const { round, difficulty, enemies } of panels) {
      let wins = 0, losses = 0, draws = 0, seconds = 0, health = 0;
      for (const [group, enemy] of enemies.entries()) for (let seed = 0; seed < 20; seed++) for (const reverse of [false, true]) {
        const sides = [board, enemy.board];
        if (reverse) sides.reverse();
        const combat = new Combat(...sides, { random: seededRandom(728391 + group * 104729 + seed * 7919) });
        combat.advance(180000);
        assert.ok(combat.result);
        if (combat.result === 'draw') draws++;
        else if ((combat.result === 'victory') !== reverse) wins++;
        else losses++;
        seconds += combat.elapsedMs / 1000;
        health += combat.fighters[reverse ? 'enemy' : 'player'].health;
      }
      const battles = wins + losses + draws;
      const result = { damage, effectiveDamage: fighter.weapons[0].damage, round, difficulty, groups: enemies.length,
        battles, wins, losses, draws, winRate: +(wins / battles * 100).toFixed(2),
        averageSeconds: +(seconds / battles).toFixed(2), averageHealth: +(health / battles).toFixed(2) };
      results.push(result);
      console.log(JSON.stringify(result));
    }
  }
  writeFileSync('reports/excalibur-damage-comparison.json', JSON.stringify({
    method: 'Identical legal player formation and frozen rival purchases/layouts. Damage changes globally, including enemy Excaliburs. Twenty seeds, both sides. Knight bag assumed at upper left. No journey simulation.', results,
  }, null, 2));
} finally { combatItems.excalibur.damage = originalDamage; }
