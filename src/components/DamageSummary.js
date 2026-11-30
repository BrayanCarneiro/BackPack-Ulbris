import { theme } from '../config/theme.js';
import { formatNumber } from '../utils/formatNumber.js';

export default function addDamageSummary(scene, x, y, session) {
  const stats = session.damageStats;
  const tracked = stats?.battles ?? 0;
  const total = session.wins + session.losses + session.draws;
  const value = key => tracked ? formatNumber(stats[key]) : '—';
  scene.damageSummaryText = scene.add.text(x, y,
    `Maior dano causado em um golpe: ${value('maxHitDamage')}\nTotal de dano recebido: ${value('damageReceived')}`, {
      fontFamily: theme.fontFamily, fontSize: '23px', color: theme.text, align: 'center',
      wordWrap: { width: 560 }, lineSpacing: 10,
    }).setOrigin(0.5);
  const note = !tracked ? 'Dados de dano ainda não registrados nesta jornada.'
    : tracked < total ? `Dados de ${tracked} de ${total} batalhas · contagem iniciada nesta atualização.`
      : 'Nesta jornada · dano efetivo à vida e à armadura.';
  scene.damageSummaryNote = scene.add.text(x, y + 65, note, {
    fontFamily: theme.fontFamily, fontSize: '16px', color: theme.muted, align: 'center',
    wordWrap: { width: 560 }, lineSpacing: 4,
  }).setOrigin(0.5);
}
