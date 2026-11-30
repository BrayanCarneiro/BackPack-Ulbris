import { decodeRun } from './runCodec.js';

// Separate outbox: starting another run cannot erase an offline completion.
export default class JourneyHistorySync {
  constructor({ owner, request, storage, retryMs = 3000 }) {
    Object.assign(this, { owner, request, storage, retryMs });
    this.prefix = `ulbris.history.${owner}.pending.`;
    this.disposed = false;
    this.sending = null;
    this.timer = null;
    this.message = '';
  }
  getStorage() { return this.storage ?? globalThis.localStorage; }
  rows() {
    const storage = this.getStorage(), rows = [];
    for (let index = 0; index < storage.length; index++) {
      const key = storage.key(index);
      if (key?.startsWith(this.prefix)) rows.push({ key, raw: storage.getItem(key) });
    }
    return rows;
  }
  state() {
    try { return { pending: this.rows().length, message: this.message }; }
    catch { return { pending: null, message: 'Não foi possível acessar os resultados pendentes neste navegador.' }; }
  }
  enqueue(raw) {
    if (this.disposed) return false;
    try {
      const { session, phase, ownerId } = decodeRun(raw);
      if (phase !== 'completed' || ownerId !== this.owner) return false;
      const storage = this.getStorage(), key = this.prefix + session.runId;
      if (storage.getItem(key) === null) storage.setItem(key, raw);
      void this.flush();
      return true;
    } catch {
      this.message = 'Não foi possível guardar o resultado. Mantenha esta tela aberta e tente novamente.';
      return false;
    }
  }
  flush() {
    if (this.disposed) return Promise.resolve(false);
    if (this.sending) return this.sending;
    clearTimeout(this.timer); this.timer = null;
    this.sending = Promise.resolve().then(() => this.send()).finally(() => { this.sending = null; });
    return this.sending;
  }
  async send() {
    try {
      while (!this.disposed) {
        const row = this.rows()[0];
        if (!row) { this.message = ''; return true; }
        const { session, phase, ownerId } = decodeRun(row.raw);
        if (phase !== 'completed' || ownerId !== this.owner || row.key !== this.prefix + session.runId) throw Object.assign(new Error('Invalid queued history'), { status: 400 });
        const response = await this.request(row.raw);
        if (response?.journey?.id !== session.runId) throw new Error('Invalid history response');
        if (this.disposed) return false;
        const storage = this.getStorage();
        if (storage.getItem(row.key) === row.raw) storage.removeItem(row.key);
      }
    } catch (error) {
      const blocked = [400, 401, 403, 409, 413].includes(error.status);
      this.message = error.status === 401 || error.code === 'account_changed'
        ? 'Entre novamente na mesma conta para enviar os resultados pendentes.'
        : blocked ? 'Há um resultado pendente que não pôde ser validado. A cópia foi preservada.'
          : 'Resultado guardado neste navegador. O envio será repetido quando o servidor responder.';
      if (!this.disposed && !blocked) {
        this.timer = setTimeout(() => { this.timer = null; void this.flush(); }, this.retryMs);
        this.timer.unref?.();
      }
      return false;
    }
    return false;
  }
  dispose() { this.disposed = true; clearTimeout(this.timer); }
}
