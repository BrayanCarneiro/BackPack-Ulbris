import { formatNumber } from './formatNumber.js';

export function getDamageSummary(stats, total) {
  const tracked = stats?.battles ?? 0;
  return {
    tracked,
    total,
    partial: tracked > 0 && tracked < total,
    maxHitDamage: tracked ? formatNumber(stats.maxHitDamage) : '—',
    damageReceived: tracked ? formatNumber(stats.damageReceived) : '—',
  };
}
