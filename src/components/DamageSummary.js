import { theme } from '../config/theme.js';
import { getDamageSummary } from '../utils/damageSummary.js';

export default function addDamageSummary(scene, x, y, session) {
  const summary = getDamageSummary(session.damageStats, session.wins + session.losses + session.draws);
  scene.damageSummaryText = scene.add.text(x, y,
    `Maior dano causado em um golpe: ${summary.maxHitDamage}\nTotal de dano recebido: ${summary.damageReceived}`, {
      fontFamily: theme.fontFamily, fontSize: '23px', color: theme.text, align: 'center',
      wordWrap: { width: 560 }, lineSpacing: 10,
    }).setOrigin(0.5);
  const note = !summary.tracked ? 'Dados de dano ainda não registrados nesta jornada.'
    : summary.partial ? `Dados de ${summary.tracked} de ${summary.total} batalhas · contagem iniciada nesta atualização.`
      : 'Nesta jornada · dano efetivo à vida e à armadura.';
  scene.damageSummaryNote = scene.add.text(x, y + 65, note, {
    fontFamily: theme.fontFamily, fontSize: '16px', color: theme.muted, align: 'center',
    wordWrap: { width: 560 }, lineSpacing: 4,
  }).setOrigin(0.5);
}
