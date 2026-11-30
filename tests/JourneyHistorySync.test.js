import test from 'node:test';
import assert from 'node:assert/strict';
import JourneyHistorySync from '../src/systems/JourneyHistorySync.js';
import { completeJourney, completedRaw } from './helpers/completedJourney.js';
import { decodeRun } from '../src/systems/runCodec.js';
import { setRunOwner, setHistorySync, clearRun, saveRun, runSaveKey } from '../src/systems/RunSave.js';

class Storage {
  values = new Map();
  get length() { return this.values.size; }
  key(index) { return [...this.values.keys()][index] ?? null; }
  getItem(key) { return this.values.get(key) ?? null; }
  setItem(key, value) { this.values.set(key, String(value)); }
  removeItem(key) { this.values.delete(key); }
}
function database() {
  const server = { offline: false, loseResponse: false, records: new Map(), calls: 0 };
  server.request = async raw => {
    if (server.offline) throw new Error('offline');
    server.calls++;
    const { session } = decodeRun(raw);
    if (!server.records.has(session.runId)) server.records.set(session.runId, raw);
    if (server.loseResponse) { server.loseResponse = false; throw new Error('response lost'); }
    return { journey: { id: session.runId } };
  };
  return server;
}
function sync(t, server, storage, owner = 'account-A') {
  const controller = new JourneyHistorySync({ owner, storage, request: server.request, retryMs: 100000 });
  t.after(() => controller.dispose());
  return controller;
}

test('duas jornadas encerradas offline sobrevivem ao reload e são enviadas sem substituir uma à outra', async t => {
  const server = database(), storage = new Storage(); server.offline = true;
  const first = sync(t, server, storage);
  assert.equal(first.enqueue(completedRaw('account-A')), true);
  await first.flush();
  assert.equal(first.enqueue(completedRaw('account-A', { victory: true })), true);
  await first.flush();
  assert.equal(first.state().pending, 2);
  first.dispose();
  server.offline = false;
  const restored = sync(t, server, storage);
  assert.equal(await restored.flush(), true);
  assert.equal(restored.state().pending, 0);
  assert.equal(server.records.size, 2);
});

test('resposta perdida mantém cópia e reenvio idempotente não duplica resultado', async t => {
  const server = database(), storage = new Storage(); server.loseResponse = true;
  const first = sync(t, server, storage), raw = completedRaw('account-A');
  first.enqueue(raw); await first.flush();
  assert.equal(server.records.size, 1);
  assert.equal(first.state().pending, 1);
  first.dispose();
  const restored = sync(t, server, storage);
  await restored.flush();
  assert.equal(restored.state().pending, 0);
  assert.equal(server.records.size, 1);
  assert.equal(server.calls, 2);
});

test('resultado pertence à conta de origem; outra conta não o envia nem apaga', async t => {
  const server = database(), storage = new Storage(); server.offline = true;
  const original = sync(t, server, storage);
  assert.equal(original.enqueue(completedRaw('account-B')), false);
  original.enqueue(completedRaw('account-A')); await original.flush(); original.dispose();
  server.offline = false;
  const other = sync(t, server, storage, 'account-B');
  await other.flush();
  assert.equal(server.calls, 0);
  assert.equal(storage.length, 1);
  await sync(t, server, storage).flush();
  assert.equal(server.records.size, 1);
});

test('falha de validação mantém resultado pendente sem repetição automática infinita', async t => {
  const storage = new Storage();
  const controller = sync(t, { request: async () => { throw Object.assign(new Error('conflict'), { status: 409 }); } }, storage);
  controller.enqueue(completedRaw('account-A')); await controller.flush();
  assert.equal(controller.state().pending, 1);
  assert.equal(controller.timer, null);
  assert.match(controller.state().message, /preservada/);
});

test('encerramento real guarda resultado antes de limpar save ativo; visitante não entra no histórico da conta', async t => {
  const previous = globalThis.localStorage;
  const storage = new Storage(), server = database(); server.offline = true;
  globalThis.localStorage = storage;
  t.after(() => { setRunOwner(null); setHistorySync(null); globalThis.localStorage = previous; });
  setRunOwner('account-A');
  const controller = sync(t, server, storage);
  setHistorySync(controller);
  const session = completeJourney();
  storage.setItem(runSaveKey(), 'old-active-save');
  assert.equal(clearRun(session), true);
  assert.equal(storage.getItem(runSaveKey()), null);
  await controller.flush();
  assert.equal(controller.state().pending, 1);
  assert.equal(clearRun(session), true);
  await controller.flush();
  assert.equal(controller.state().pending, 1);
  setRunOwner(null);
  const guest = completeJourney();
  assert.equal(clearRun(guest), true);
  assert.equal(storage.length, 1);
  assert.equal(saveRun(session), false, 'Old session cannot be adopted by visitor');
});
