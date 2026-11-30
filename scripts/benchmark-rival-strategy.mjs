import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { performance } from 'node:perf_hooks';
import { createOpponent } from '../src/systems/OpponentPlanner.js';
import Combat from '../src/systems/Combat.js';
import { seededRandom } from '../src/utils/seededRandom.js';
import PackingBoard from '../src/systems/PackingBoard.js';
import { getCombatItem } from '../src/data/combatItems.js';
import { getStarTargets } from '../src/utils/itemStars.js';

const phase = process.argv[2] ?? 'after';
assert.ok(['before', 'after'].includes(phase));
if (phase === 'before') assert.ok(!existsSync('reports/rival-strategy-before.json'), 'A referência anterior já existe; preserve-a para comparar com a IA nova.');
const started = performance.now();
const rows = [];
for (const round of [7, 8, 9, 10, 15, 20]) {
  for (let seed = 0; seed < 6; seed++) {
    const difficulty = round > 10 ? 5 : 3;
    const opponent = createOpponent(round, seed, { difficulty, includeHistory: false });
    const board = new PackingBoard(opponent.board);
    for (const piece of board.items) assert.equal(board.getPlacementError('item', piece.id, piece.x, piece.y), null);
    const activeSupport = board.items.filter(piece => {
      const stats = getCombatItem(piece);
      return (stats.weaponCooldownMultiplier || stats.weaponDamageBonus || stats.weaponDamagePerBurn || stats.weaponLifeStealChance)
        && getStarTargets(piece, board.items).some(target => getCombatItem(target).damage);
    }).length;
    rows.push({ round, seed, difficulty, opponent, activeSupport });
  }
  console.log(`${phase}: round ${round}`);
}
const generationMs = Math.round(performance.now() - started);
const summary = [];
if (phase === 'after') {
  const baseline = JSON.parse(readFileSync('reports/rival-strategy-before.json', 'utf8'));
  for (const round of [7, 8, 9, 10, 15, 20]) {
    let wins = 0, losses = 0, draws = 0;
    const subset = rows.filter(row => row.round === round);
    for (const row of subset) {
      const old = baseline.rows.find(old => old.round === row.round && old.seed === row.seed);
      if (round === 7) assert.deepEqual(row.opponent.board, old.opponent.board, 'Early rounds stay identical');
      for (let seed = 0; seed < 20; seed++) for (const reverse of [false, true]) {
        const sides = [row.opponent.board, old.opponent.board];
        if (reverse) sides.reverse();
        const combat = new Combat(...sides, { random: seededRandom(9137 + seed * 104729 + row.seed) });
        combat.advance(180000);
        assert.ok(combat.result);
        if (combat.result === 'draw') draws++;
        else if ((combat.result === 'victory') !== reverse) wins++;
        else losses++;
      }
    }
    summary.push({ round, wins, losses, draws, battles: wins + losses + draws,
      averageActiveSupport: subset.reduce((sum, row) => sum + row.activeSupport, 0) / subset.length,
      averageGold: subset.reduce((sum, row) => sum + row.opponent.gold, 0) / subset.length,
      strategies: subset.map(row => row.opponent.strategy ?? 'legacy') });
  }
}
writeFileSync(`reports/rival-strategy-${phase}.json`, JSON.stringify({ phase, generationMs, rows, summary }, null, 2));
console.log(JSON.stringify({ generationMs, summary }, null, 2));
