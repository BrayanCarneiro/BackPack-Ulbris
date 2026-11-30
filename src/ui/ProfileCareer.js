import { account } from '../services/account.js';
import { characters } from '../data/characters.js';

const escape = value => String(value).replace(/[&<>"']/g, char => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]);
const className = id => characters.find(character => character.id === id)?.name ?? id;
const metric = (value, label) => `<div class="profile-metric"><strong>${value}</strong><span>${label}</span></div>`;

export default function mountProfileCareer(container, { tab, onNavigate }) {
  const root = document.createElement('div');
  root.className = 'profile-real-career';
  container.replaceChildren(root);
  async function load() {
    root.innerHTML = '<p role="status">Carregando sua trajetória…</p>';
    try {
      const { stats, pending } = await account.profileStats();
      if (!root.isConnected) return;
      const overview = tab === 'overview';
      root.innerHTML = `<div class="profile-section-heading"><div><h2>${overview ? 'Diário do aventureiro' : 'Estatísticas da carreira'}</h2><p>${stats.journeys} jornada(s) concluída(s) no histórico da conta.</p></div></div>
        <p class="profile-career-status" role="status"></p>
        <div class="profile-metrics">${overview
          ? metric(stats.conquered, 'Jornadas conquistadas') + metric(stats.wins, 'Batalhas vencidas') + metric(`${stats.winRate}%`, 'Vitórias em batalha') + metric(stats.bestWins, 'Melhor jornada · vitórias')
          : metric(stats.battles, 'Batalhas disputadas') + metric(stats.wins, 'Vitórias') + metric(stats.losses, 'Derrotas') + metric(stats.draws, 'Empates') + metric(`${stats.winRate}%`, 'Vitórias em batalha') + metric(`${stats.conquered} / ${stats.journeys}`, 'Jornadas conquistadas') + metric(stats.bestRound, 'Máximo de rodadas') + metric(stats.bestWins, 'Máximo de vitórias por jornada')}
        </div>
        <div class="profile-summary">${overview ? '<h3>Última aventura</h3><p class="profile-latest"></p>'
          : `<h3>Classes utilizadas</h3>${stats.classes.map(entry => `<p>${escape(className(entry.classId))} · ${entry.journeys} jornada(s) · ${entry.conquered} jornada(s) conquistada(s)</p>`).join('') || '<p>Nenhuma jornada concluída.</p>'}<p>${stats.endless} jornada(s) com modo infinito, incluídas nos totais.</p>`}
          <button type="button" class="profile-link" data-go="history">Explorar histórico →</button></div>
        <p class="account-note">Os totais incluem apenas jornadas concluídas e enviadas ao banco. Jornadas em andamento, abandonadas ou anteriores ao registro do histórico não entram na contagem.</p>
        ${overview ? '<p class="account-note">As conquistas ainda estão em prévia demonstrativa.</p><button type="button" class="profile-link" data-go="achievements">Explorar prévia de conquistas →</button>' : ''}`;
      const status = root.querySelector('.profile-career-status');
      status.textContent = pending?.pending
        ? `${pending.pending} resultado(s) aguardando envio; os totais ainda não incluem esses resultados. ${pending.message}`
        : pending?.message || (stats.journeys ? 'Dados do histórico real da conta.' : 'Nenhuma jornada registrada ainda. Conclua uma jornada conectado à sua conta para começar.');
      if (overview) {
        const latest = stats.latestJourney;
        const date = latest?.completedAt ? new Date(latest.completedAt).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' }) : 'Data não registrada';
        root.querySelector('.profile-latest').textContent = latest
          ? `${className(latest.classId)} · ${latest.endless ? 'Infinito' : 'Jornada'} · ${latest.wins} vitórias, ${latest.losses} derrotas e ${latest.draws} empates. ${latest.conquered ? 'Meta de 10 vitórias alcançada.' : 'Vidas esgotadas.'} ${date}.`
          : 'Sua última aventura aparecerá aqui ao concluir uma jornada.';
      }
      root.querySelectorAll('[data-go]').forEach(button => button.addEventListener('click', () => onNavigate(button.dataset.go)));
    } catch {
      if (!root.isConnected) return;
      root.innerHTML = '<p role="alert">Não foi possível consultar sua trajetória. Confira sua conexão e se a conta continua conectada.</p><button type="button" class="account-secondary">Tentar novamente</button>';
      root.querySelector('button').addEventListener('click', load);
    }
  }
  void load();
}
