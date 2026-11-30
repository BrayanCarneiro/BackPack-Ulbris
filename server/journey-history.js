import { decodeRun } from '../src/systems/runCodec.js';

export function createJourneyHistory(db) {
  db.exec(`CREATE TABLE IF NOT EXISTS journey_history (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    run_id TEXT NOT NULL, raw TEXT NOT NULL, summary TEXT NOT NULL, snapshot TEXT,
    recorded_at INTEGER NOT NULL, PRIMARY KEY(user_id, run_id)
  ) STRICT;
  CREATE INDEX IF NOT EXISTS journey_history_recent ON journey_history(user_id, recorded_at DESC, run_id DESC);`);
  if (!db.prepare('PRAGMA table_info(journey_history)').all().some(column => column.name === 'snapshot')) {
    db.exec('ALTER TABLE journey_history ADD COLUMN snapshot TEXT');
  }
  const find = db.prepare('SELECT raw, summary, snapshot FROM journey_history WHERE user_id = ? AND run_id = ?');
  const list = db.prepare('SELECT summary FROM journey_history WHERE user_id = ? ORDER BY recorded_at DESC, run_id DESC LIMIT 21 OFFSET ?');
  const insert = db.prepare('INSERT INTO journey_history (user_id, run_id, raw, summary, snapshot, recorded_at) VALUES (?, ?, ?, ?, ?, ?)');

  function read(raw, owner, recordedAt) {
    const { session, phase, ownerId } = decodeRun(raw);
    if (phase !== 'completed' || ownerId !== owner) throw new Error('Invalid completion owner or phase');
    const summary = { id: session.runId, classId: session.classId, startedAt: session.startedAt,
      completedAt: session.completedAt, recordedAt, result: session.runResult,
      conquered: session.wins >= 10, endless: session.endless, wins: session.wins,
      losses: session.losses, draws: session.draws, lives: session.lives, gold: session.gold,
      rounds: session.wins + session.losses + session.draws, format: 1, rules: '0.7.0' };
    summary.damageStats = session.damageStats;
    return { summary, board: session.finalBoard, winningBoard: session.winningBoard };
  }

  return {
    save(owner, raw, recordedAt) {
      let record;
      try { record = read(raw, owner, recordedAt); }
      catch { throw Object.assign(new Error('O resultado enviado está inválido ou incompatível.'), { status: 400 }); }
      const existing = find.get(owner, record.summary.id);
      if (existing) {
        // The server timestamp is assigned only on the first successful insert.
        const previous = existing.snapshot ? JSON.parse(existing.snapshot) : read(existing.raw, owner, JSON.parse(existing.summary).recordedAt);
        record.summary.recordedAt = previous.summary.recordedAt;
        if (JSON.stringify(record) !== JSON.stringify(previous)) {
          throw Object.assign(new Error('Essa jornada já foi registrada com outro resultado.'), { status: 409, code: 'history_conflict' });
        }
        return { created: false, journey: previous.summary };
      }
      insert.run(owner, record.summary.id, raw, JSON.stringify(record.summary), JSON.stringify(record), recordedAt);
      return { created: true, journey: record.summary };
    },
    list(owner, offset) {
      const rows = list.all(owner, offset);
      return { journeys: rows.slice(0, 20).map(row => JSON.parse(row.summary)),
        nextOffset: rows.length > 20 ? offset + 20 : null };
    },
    detail(owner, id) {
      const row = find.get(owner, id);
      return row ? row.snapshot ? JSON.parse(row.snapshot) : read(row.raw, owner, JSON.parse(row.summary).recordedAt) : null;
    },
  };
}
