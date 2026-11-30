import test from 'node:test';
import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createAppServer } from '../server/index.js';
import { completedRaw, completeJourney } from './helpers/completedJourney.js';
import { encodeRun } from '../src/systems/runCodec.js';
import { allItems } from '../src/data/shopCatalog.js';

async function app(t, options = {}) {
  const server = createAppServer({ databasePath: ':memory:', scryptCost: 1024, ...options });
  server.listen(0, '127.0.0.1'); await once(server, 'listening');
  t.after(() => server.listening ? new Promise(resolve => server.close(resolve)) : undefined);
  const origin = `http://127.0.0.1:${server.address().port}`;
  async function call(path, data, user, headers = {}) {
    const response = await fetch(origin + path, { method: data === undefined ? 'GET' : 'POST',
      headers: { Origin: origin, 'Content-Type': 'application/json',
        ...(user ? { Cookie: user.cookie, 'X-Run-Owner': user.id } : {}), ...headers },
      ...(data === undefined ? {} : { body: JSON.stringify(data) }) });
    return { status: response.status, cookie: response.headers.get('set-cookie')?.split(';')[0], data: await response.json() };
  }
  return { server, call, async register(username = 'history_user') {
    const result = await call('/api/auth/register', { username, password: 'Senha de teste 123' });
    assert.equal(result.status, 201);
    return { id: result.data.user.id, cookie: result.cookie };
  } };
}

test('histórico exige sessão, dono correto e origem permitida', async t => {
  const api = await app(t), user = await api.register();
  assert.equal((await api.call('/api/history')).status, 401);
  assert.equal((await api.call('/api/history', { raw: completedRaw(user.id) })).status, 401);
  assert.equal((await api.call('/api/history', undefined, user, { 'X-Run-Owner': 'another-account' })).status, 409);
  assert.equal((await api.call('/api/history/stats')).status, 401);
  assert.equal((await api.call('/api/history/stats', undefined, user, { 'X-Run-Owner': 'another-account' })).status, 409);
  assert.equal((await api.call('/api/history', { raw: completedRaw(user.id) }, user, { Origin: 'https://other.example' })).status, 403);
});

test('registra derrota uma vez, preserva mochila antes da fusão e isola dados de outra conta', async t => {
  const api = await app(t), user = await api.register();
  const session = completeJourney(), raw = encodeRun(session, 'completed', user.id);
  const first = await api.call('/api/history', { raw }, user);
  assert.equal(first.status, 201);
  assert.equal((await api.call('/api/history', { raw }, user)).status, 200);
  const rows = await api.call('/api/history', undefined, user);
  assert.equal(rows.data.journeys.length, 1);
  assert.equal(rows.data.journeys[0].losses, 5);
  assert.equal(rows.data.journeys[0].result, 'defeat');
  assert.equal(rows.data.journeys[0].startedAt, session.startedAt);
  assert.equal(rows.data.journeys[0].board, undefined, 'List response excludes the heavy snapshot');
  const detail = await api.call(`/api/history/${session.runId}`, undefined, user);
  assert.equal(detail.status, 200);
  assert.equal(detail.data.board.items.find(piece => piece.id === 'sword').catalogId, 'sword');
  assert.equal(detail.data.board.items.find(piece => piece.id === 'sword').rotation, 90);
  assert.equal(detail.data.board.items.find(piece => piece.id === 'refined-iron').x, 3);
  assert.equal(detail.data.board.items.find(piece => piece.id === 'potion').x, null);
  assert.equal(session.board.items.find(piece => piece.id === 'sword').catalogId, 'iron-sword');
  const sword = allItems.find(item => item.id === 'sword'), oldName = sword.name;
  try {
    sword.name = 'Nome alterado em uma versão futura';
    const frozen = await api.call(`/api/history/${session.runId}`, undefined, user);
    assert.equal(frozen.data.board.items.find(piece => piece.id === 'sword').name, oldName, 'Archive freezes item definitions');
  } finally { sword.name = oldName; }
  const altered = JSON.parse(raw); altered.state.gold++;
  assert.equal((await api.call('/api/history', { raw: JSON.stringify(altered) }, user)).status, 409);
  assert.equal((await api.call('/api/run', { revision: 0, operationId: crypto.randomUUID(), raw }, user)).status, 400);
  const other = await api.register('other_history_user');
  assert.deepEqual((await api.call('/api/history', undefined, other)).data.journeys, []);
  assert.equal((await api.call(`/api/history/${session.runId}`, undefined, other)).status, 404);
  assert.equal((await api.call('/api/history', { raw }, other)).status, 400);
});

test('aguarda decisão da vitória, distingue infinito e rejeita contadores terminais inconsistentes', async t => {
  const api = await app(t), user = await api.register();
  const victory = completeJourney({ victory: true });
  assert.equal((await api.call('/api/history', { raw: encodeRun(victory, 'victory', user.id) }, user)).status, 400);
  assert.equal((await api.call('/api/history', { raw: encodeRun(victory, 'completed', user.id) }, user)).status, 201);
  const endless = completeJourney({ endless: true });
  const raw = encodeRun(endless, 'completed', user.id);
  assert.equal((await api.call('/api/history', { raw }, user)).status, 201);
  const detail = (await api.call(`/api/history/${endless.runId}`, undefined, user)).data;
  assert.equal(detail.summary.conquered, true);
  assert.equal(detail.summary.endless, true);
  assert.equal(detail.summary.result, 'defeat');
  assert.equal(detail.summary.draws, 1);
  assert.equal(detail.summary.rounds, 15);
  assert.ok(detail.winningBoard);
  const invalid = JSON.parse(raw); invalid.state.draws++;
  assert.equal((await api.call('/api/history', { raw: JSON.stringify(invalid) }, user)).status, 400);
});

test('histórico tem paginação sem duplicações e persiste ao reiniciar o servidor', async t => {
  const directory = await mkdtemp(join(tmpdir(), 'ulbris-history-'));
  const databasePath = join(directory, 'accounts.sqlite');
  const first = await app(t, { databasePath, now: () => 123456789 });
  const user = await first.register();
  for (let i = 0; i < 22; i++) assert.equal((await first.call('/api/history', { raw: completedRaw(user.id) }, user)).status, 201);
  const page1 = (await first.call('/api/history', undefined, user)).data;
  const page2 = (await first.call(`/api/history?offset=${page1.nextOffset}`, undefined, user)).data;
  assert.equal(page1.journeys.length, 20);
  assert.equal(page2.journeys.length, 2);
  assert.equal(page2.nextOffset, null);
  assert.equal(new Set([...page1.journeys, ...page2.journeys].map(row => row.id)).size, 22);
  assert.equal((await first.call('/api/history?offset=-1', undefined, user)).status, 400);
  await new Promise(resolve => first.server.close(resolve));
  const second = await app(t, { databasePath, now: () => 123456789 });
  t.after(() => rm(directory, { recursive: true, force: true }));
  assert.equal((await second.call('/api/history', undefined, user)).data.journeys.length, 20);
  const stats = (await second.call('/api/history/stats', undefined, user)).data;
  assert.equal(stats.journeys, 22, 'Totals include history beyond the first page and survive restart');
  assert.equal(stats.battles, 110);
  assert.equal(stats.losses, 110);
});

test('estatísticas incluem empates e infinito, não duplicam reenvios e isolam contas', async t => {
  const api = await app(t), user = await api.register();
  const empty = (await api.call('/api/history/stats', undefined, user)).data;
  for (const key of ['journeys', 'battles', 'wins', 'losses', 'draws', 'conquered', 'winRate', 'bestWins', 'bestRound', 'endless']) assert.equal(empty[key], 0);
  assert.equal(empty.latestJourney, null);
  assert.deepEqual(empty.classes, []);
  const sessions = [completeJourney({ endless: true }), completeJourney({ victory: true }), completeJourney()];
  const startedAt = sessions[0].startedAt;
  sessions.forEach((session, index) => { session.completedAt = startedAt + 10000 - index * 1000; });
  for (const session of sessions) {
    const raw = encodeRun(session, 'completed', user.id);
    assert.equal((await api.call('/api/history', { raw }, user)).status, 201);
    assert.equal((await api.call('/api/history', { raw }, user)).status, 200);
  }
  const response = await api.call('/api/history/stats', undefined, user);
  assert.equal(response.status, 200);
  const stats = response.data;
  assert.equal(stats.journeys, 3);
  assert.equal(stats.wins, 20);
  assert.equal(stats.losses, 9);
  assert.equal(stats.draws, 1);
  assert.equal(stats.battles, 30);
  assert.equal(stats.conquered, 2, 'An endless defeat still conquered the journey');
  assert.equal(stats.winRate, 67, 'Draws are included in the denominator');
  assert.equal(stats.bestWins, 10);
  assert.equal(stats.bestRound, 15);
  assert.equal(stats.endless, 1);
  assert.equal(stats.latestJourney.id, sessions[0].runId, 'Latest completion wins over delayed upload order');
  assert.equal(stats.latestJourney.board, undefined);
  assert.deepEqual(stats.classes, [{ classId: 'arthur', journeys: 3, conquered: 2 }]);
  const other = await api.register('other_stats_user');
  assert.deepEqual((await api.call('/api/history/stats', undefined, other)).data, empty);
});
