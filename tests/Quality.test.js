import test from 'node:test';
import assert from 'node:assert/strict';
import { getQuality, getQualityProfile, setQuality, filterQualityAssets } from '../src/config/quality.js';
import { itemAssets, selectionAssets, battleAssets, menuAssets } from '../src/data/sceneAssets.js';
import Combat from '../src/systems/Combat.js';
import { createOpponent } from '../src/data/opponents.js';
import { seededRandom } from '../src/utils/seededRandom.js';

test('qualidade baixa dispensa as texturas e limita apenas a apresentação', () => {
  const assets = [...menuAssets, ...selectionAssets, ...itemAssets, ...battleAssets];
  try {
    setQuality('normal');
    assert.equal(getQualityProfile().fps, 60);
    assert.deepEqual(filterQualityAssets(assets), assets);
    setQuality('low');
    assert.equal(getQualityProfile().fps, 30);
    assert.equal(getQualityProfile().battleHudFps, 10);
    assert.deepEqual(filterQualityAssets(assets), []);
    setQuality('unknown');
    assert.equal(getQuality(), 'low');
  } finally { setQuality('normal'); }
});

test('30 FPS na qualidade baixa preserva todos os eventos e resultados em 1x, 2x, 3x e 5x', () => {
  for (const round of [1, 5, 11]) {
    const player = createOpponent(round, 3).board, enemy = createOpponent(round, 17).board;
    const simulate = (seed, fps, speeds) => {
      const combat = new Combat(player, enemy, { random: seededRandom(seed) });
      const events = [];
      for (let frame = 0; frame < 20000 && !combat.result; frame++) {
        events.push(...combat.advance(1000 / fps * speeds[frame % speeds.length]));
      }
      assert.ok(combat.result);
      return { result: combat.result, elapsedMs: combat.elapsedMs, fighters: combat.fighters, events };
    };
    for (let seed = 1; seed <= 20; seed++) {
      const expected = simulate(seed, 60, [1]);
      for (const speeds of [[1], [2], [3], [5], [1, 2, 3, 5, 1]]) {
        assert.deepEqual(simulate(seed, 30, speeds), expected, `rodada ${round}, semente ${seed}, velocidades ${speeds}`);
      }
    }
  }
});
