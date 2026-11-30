import test from 'node:test';
import assert from 'node:assert/strict';
import Combat from '../src/systems/Combat.js';
import ShoppingSession from '../src/systems/ShoppingSession.js';
import { encodeRun, decodeRun } from '../src/systems/runCodec.js';

const board = (ids = []) => ({ bags: [], items: ids.map(id => ({ id, x: 0, y: 0 })) });
const effectiveDamage = event => (event.armorDamage ?? 0) + (event.healthDamage ?? 0);

test('estatísticas usam dano efetivo após bloqueios e limites de vida, sem contar cura como dano', () => {
  const combat = new Combat(board(['sword', 'shield', 'potion']), board(['sword', 'shield', 'potion']), { random: () => 0 });
  const events = combat.advance(180000);
  for (const side of ['player', 'enemy']) {
    const attacks = events.filter(event => event.type === 'attack' && event.side === side);
    assert.equal(combat.statistics[side].maxHitDamage, Math.max(0, ...attacks.map(effectiveDamage)));
    const received = events.filter(event => event.type === 'attack' ? event.target === side : ['burn', 'bleed', 'fatigue'].includes(event.type) && event.side === side);
    const expected = Math.round(received.reduce((sum, event) => sum + effectiveDamage(event), 0) * 1e6) / 1e6;
    assert.equal(combat.statistics[side].damageReceived, expected);
  }
  assert.ok(events.some(event => event.type === 'heal'));
  assert.ok(events.some(event => event.type === 'attack' && event.blocked > 0));
  const before = structuredClone(combat.statistics);
  combat.advance(180000);
  assert.deepEqual(combat.statistics, before, 'Advancing a finished battle cannot count damage again');
});

test('total recebido inclui queimadura, sangramento e fadiga e independe da divisão dos frames', () => {
  function simulate(delta) {
    const combat = new Combat(board(['flaming-daggers', 'bloody-sword']), board(['vital-crystal', 'potion']), { random: () => 0 });
    const events = [];
    while (!combat.result) events.push(...combat.advance(delta));
    return { combat, events };
  }
  const fast = simulate(180000), slow = simulate(100);
  assert.deepEqual(fast.combat.statistics, slow.combat.statistics);
  assert.ok(fast.events.some(event => event.type === 'burn'));
  assert.ok(fast.events.some(event => event.type === 'bleed'));
  const enemyDamage = fast.events.filter(event => event.type === 'attack' ? event.target === 'enemy' : ['burn', 'bleed', 'fatigue'].includes(event.type) && event.side === 'enemy')
    .reduce((sum, event) => sum + effectiveDamage(event), 0);
  assert.ok(Math.abs(enemyDamage - fast.combat.statistics.enemy.damageReceived) < 1e-6);
  const fatigue = new Combat(board(), board());
  const events = fatigue.advance(180000);
  assert.equal(fatigue.statistics.player.maxHitDamage, 0);
  assert.equal(fatigue.statistics.player.damageReceived, events.filter(event => event.type === 'fatigue' && event.side === 'player').reduce((sum, event) => sum + event.healthDamage, 0));
});

test('jornada acumula somente batalhas concluídas, mantém maior golpe e retoma contadores sem duplicar', () => {
  let session = new ShoppingSession({ classId: 'arthur' });
  session.beginBattle();
  session.finishBattle('victory', { maxHitDamage: 8, damageReceived: 12.5 });
  session.finishBattle('victory', { maxHitDamage: 999, damageReceived: 999 });
  assert.deepEqual(session.damageStats, { maxHitDamage: 8, damageReceived: 12.5, battles: 1 });
  session = decodeRun(encodeRun(session)).session;
  session.beginBattle(); session.cancelBattle();
  assert.deepEqual(session.damageStats, { maxHitDamage: 8, damageReceived: 12.5, battles: 1 });
  session.beginBattle();
  session.finishBattle('defeat', { maxHitDamage: 4, damageReceived: 30 });
  assert.deepEqual(session.damageStats, { maxHitDamage: 8, damageReceived: 42.5, battles: 2 });
  for (let i = 0; i < 9; i++) {
    session.beginBattle(); session.finishBattle('victory', { maxHitDamage: 10, damageReceived: 2 });
  }
  session = decodeRun(encodeRun(session, 'victory')).session;
  assert.deepEqual(session.damageStats, { maxHitDamage: 10, damageReceived: 60.5, battles: 11 });
  assert.equal(session.continueEndless(), true);
  session.beginBattle(); session.finishBattle('victory', { maxHitDamage: 9, damageReceived: 1 });
  assert.deepEqual(session.damageStats, { maxHitDamage: 10, damageReceived: 61.5, battles: 12 });
});

test('saves antigos iniciam contagem parcial e dados de dano inválidos são recusados', () => {
  const session = new ShoppingSession({ classId: 'arthur' });
  session.beginBattle(); session.finishBattle('victory');
  const saved = JSON.parse(encodeRun(session));
  delete saved.state.damageStats;
  const restored = decodeRun(JSON.stringify(saved)).session;
  assert.equal(restored.wins, 1);
  assert.equal(restored.damageStats.battles, 0);
  restored.beginBattle(); restored.finishBattle('victory', { maxHitDamage: 2, damageReceived: 3 });
  assert.equal(restored.damageStats.battles, 1);
  const invalid = JSON.parse(encodeRun(restored));
  invalid.state.damageStats.damageReceived = -1;
  assert.throws(() => decodeRun(JSON.stringify(invalid)));
  invalid.state.damageStats.damageReceived = 0;
  invalid.state.damageStats.battles = 3;
  assert.throws(() => decodeRun(JSON.stringify(invalid)));
});
