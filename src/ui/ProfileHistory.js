import { account } from '../services/account.js';
import { characters } from '../data/characters.js';
import { getFootprintCells } from '../utils/rotation.js';
import { getItemRarity } from '../data/itemRarities.js';
import { getDamageSummary } from '../utils/damageSummary.js';

const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const date = value => value ? new Date(value).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'Início não registrado (save antigo)';
const className = id => characters.find(character => character.id === id)?.name ?? id;

function formation(board) {
  const equipped = board.items.filter(piece => piece.x !== null);
  const bags = board.bags.filter(piece => piece.x !== null);
  const reserve = [...board.bags, ...board.items].filter(piece => piece.x === null);
  const cellIndex = (piece, cell) => (piece.y + cell.y) * 8 + piece.x + cell.x;
  const bagCells = new Set(bags.flatMap(piece => getFootprintCells(piece).map(cell => cellIndex(piece, cell))));
  const equipmentByCell = new Map();
  equipped.forEach((piece, index) => {
    for (const cell of getFootprintCells(piece)) equipmentByCell.set(cellIndex(piece, cell), index);
  });
  const colors = equipped.map(getItemRarity);
  const cells = Array.from({ length: 64 }, (_, index) => {
    const item = equipmentByCell.get(index);
    const color = item === undefined ? '' : `style="--piece-color:${colors[item].cssColor}"`;
    return `<span class="profile-board-cell ${bagCells.has(index) ? 'has-bag' : ''}" ${color}>${item === undefined ? '' : item + 1}</span>`;
  }).join('');
  return `<h3>Mochila da última batalha</h3><p class="account-note">Formação antes das fusões do resultado. Os números ligam os equipamentos à legenda.</p>
    <div class="profile-board" role="img" aria-label="Formação final em uma grade de 8 por 8; posições descritas na legenda">${cells}</div>
    <ol class="profile-board-legend">${equipped.map(piece => `<li><strong>${escape(piece.name)}</strong> · coluna ${piece.x + 1}, linha ${piece.y + 1} · ${piece.rotation ?? 0}°</li>`).join('') || '<li>Nenhum equipamento posicionado.</li>'}</ol>
    <h3>Mochilas equipadas</h3><ul class="profile-board-legend">${bags.map(piece => `<li>${escape(piece.name)} · coluna ${piece.x + 1}, linha ${piece.y + 1} · ${piece.rotation ?? 0}°</li>`).join('') || '<li>Nenhuma mochila posicionada.</li>'}</ul>
    <h3>Reserva</h3><ul class="profile-board-legend">${reserve.map(piece => `<li>${escape(piece.name)}</li>`).join('') || '<li>Reserva vazia.</li>'}</ul>`;
}

export default function mountProfileHistory(container) {
  const root = document.createElement('div');
  root.className = 'profile-real-history';
  root.innerHTML = `<div class="profile-section-heading"><div><h2>Histórico de jornadas</h2><p>Jornadas concluídas nesta conta · banco local.</p></div></div>
    <p class="profile-history-status" role="status">Carregando histórico…</p><div class="profile-history"></div>
    <button type="button" class="account-secondary profile-history-more" hidden>Carregar mais</button>`;
  container.replaceChildren(root);
  const status = root.querySelector('.profile-history-status');
  const list = root.querySelector('.profile-history');
  const more = root.querySelector('.profile-history-more');
  const seen = new Set();
  let offset = 0, loading = false;

  async function load() {
    if (loading) return;
    loading = true; more.hidden = true;
    status.textContent = 'Carregando histórico…';
    try {
      const result = await account.history(offset);
      if (!root.isConnected) return;
      for (const journey of result.journeys) {
        if (seen.has(journey.id)) continue;
        seen.add(journey.id);
        const details = document.createElement('details');
        details.className = 'profile-journey';
        const title = journey.result === 'victory' ? 'Jornada conquistada' : journey.endless ? 'Infinito encerrado' : 'Vidas esgotadas';
        details.innerHTML = `<summary><span class="profile-emblem" aria-hidden="true">${journey.conquered ? '⚑' : '⚔'}</span>
          <span><strong>${title}</strong><small>${escape(date(journey.completedAt))} · ${escape(className(journey.classId))}</small></span>
          <span class="profile-score">${journey.wins} V · ${journey.losses} D · ${journey.draws} E<span aria-hidden="true"> ＋</span></span></summary>
          <div class="profile-journey-detail"></div>`;
        let loaded = false, fetching = false;
        const body = details.querySelector('.profile-journey-detail');
        async function loadDetail() {
          if (loaded || fetching || !details.open) return;
          fetching = true;
          body.innerHTML = '<p role="status">Carregando mochila…</p>';
          try {
            const { summary, board } = await account.historyDetail(journey.id);
            if (!root.isConnected) return;
            const damage = getDamageSummary(summary.damageStats, summary.rounds);
            const damageNote = !damage.tracked ? 'Dados de dano não registrados nesta jornada.'
              : damage.partial ? `Dados de dano de ${damage.tracked} de ${damage.total} batalhas · contagem iniciada na atualização.`
                : 'Dano efetivo à vida e à armadura durante toda a jornada.';
            body.innerHTML = `<dl><div><dt>Início</dt><dd>${escape(date(summary.startedAt))}</dd></div><div><dt>Encerramento</dt><dd>${escape(date(summary.completedAt))}</dd></div>
              <div><dt>Modo</dt><dd>${summary.endless ? 'Infinito' : 'Jornada'}</dd></div><div><dt>Meta de 10 vitórias</dt><dd>${summary.conquered ? 'Alcançada' : 'Não alcançada'}</dd></div>
              <div><dt>Batalhas concluídas</dt><dd>${summary.rounds}</dd></div><div><dt>Ouro final</dt><dd>${summary.gold}</dd></div><div><dt>Vidas restantes</dt><dd>${summary.lives}</dd></div>
              <div><dt>Maior dano causado em um golpe</dt><dd>${escape(damage.maxHitDamage)}</dd></div>
              <div><dt>Total de dano recebido</dt><dd>${escape(damage.damageReceived)}</dd></div></dl>
              <p class="account-note profile-damage-note">${damageNote}</p>${formation(board)}`;
            loaded = true;
          } catch {
            body.innerHTML = '<p role="alert">Não foi possível carregar esta jornada.</p><button type="button" class="account-secondary">Tentar novamente</button>';
            body.querySelector('button').addEventListener('click', loadDetail);
          } finally { fetching = false; }
        }
        details.addEventListener('toggle', loadDetail);
        list.append(details);
      }
      status.textContent = result.pending?.pending
        ? `${result.pending.pending} resultado(s) aguardando envio. ${result.pending.message}`
        : list.children.length ? 'Abra uma jornada para consultar o resultado e a formação final.'
          : 'Nenhuma jornada registrada ainda. Conclua uma jornada conectado à sua conta para começar seu histórico.';
      offset = result.nextOffset;
      more.textContent = 'Carregar mais'; more.hidden = offset === null;
    } catch {
      if (!root.isConnected) return;
      status.textContent = 'Não foi possível consultar o histórico. Confira sua conexão e se a conta continua conectada.';
      more.textContent = 'Tentar novamente'; more.hidden = false;
    } finally { loading = false; }
  }
  more.addEventListener('click', load);
  void load();
}
