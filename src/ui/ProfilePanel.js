import { profileJourneys, profileAchievements, getProfileStats } from '../data/profilePreview.js';
import './profile.css';
import mountProfileHistory from './ProfileHistory.js';
import mountProfileCareer from './ProfileCareer.js';

const tabs = [['overview', 'Resumo'], ['achievements', 'Conquistas'], ['history', 'Histórico'], ['stats', 'Estatísticas'], ['account', 'Conta']];
const stats = getProfileStats();
const unlocked = profileAchievements.filter(item => item.current >= item.target);
const metric = (value, label) => `<div class="profile-metric"><strong>${value}</strong><span>${label}</span></div>`;
const achievementCard = item => {
  const complete = item.current >= item.target;
  return `<article class="profile-achievement ${complete ? 'is-unlocked' : ''}">
    <span class="profile-emblem" aria-hidden="true">${item.icon}</span><div><small>${item.category} · ${complete ? 'Desbloqueada' : 'Em progresso'}</small>
    <h3>${item.name}</h3><p>${item.description}</p>
    <progress value="${Math.min(item.current, item.target)}" max="${item.target}" aria-label="${item.name}"></progress>
    <small>${complete ? `Conquistada em ${item.date} · exemplo` : `${item.current} / ${item.target}`}</small></div></article>`;
};

export default function mountProfile(container, { user, onClose, onLogout, onAccess }) {
  container.innerHTML = `<div class="profile-notice"><strong>${user ? 'Perfil do aventureiro' : 'Prévia do perfil'}</strong><span>${user ? 'Resumo, Estatísticas e Histórico usam suas jornadas reais. Conquistas ainda são exemplos.' : 'Estatísticas, conquistas e jornadas são exemplos. Seu progresso real ainda não aparece aqui.'}</span></div>
    <nav class="profile-tabs" role="tablist" aria-label="Seções do perfil">${tabs.map(([id, label]) =>
      `<button type="button" role="tab" id="profile-tab-${id}" data-tab="${id}" aria-controls="profile-panel" aria-selected="false" tabindex="-1">${label}</button>`).join('')}</nav>
    <section id="profile-panel" class="profile-content" role="tabpanel" tabindex="0"></section>
    <footer class="profile-footer"><button type="button" class="account-primary account-play">Continuar jogando</button></footer>`;
  const content = container.querySelector('.profile-content');
  container.querySelector('.account-play').addEventListener('click', onClose);

  function renderTab(id, focus = false) {
    for (const button of container.querySelectorAll('[data-tab]')) {
      const selected = button.dataset.tab === id;
      button.setAttribute('aria-selected', String(selected));
      button.tabIndex = selected ? 0 : -1;
      if (selected && focus) button.focus();
    }
    content.setAttribute('aria-labelledby', `profile-tab-${id}`);
    if (user && (id === 'overview' || id === 'stats')) {
      mountProfileCareer(content, { tab: id, onNavigate: next => renderTab(next, true) });
      return;
    }
    if (id === 'overview') {
      content.innerHTML = `<div class="profile-section-heading"><div><small>SEU CAMINHO NA ARENA</small><h2>Diário do aventureiro</h2></div><span class="profile-tag">Arthur · exemplo</span></div>
        <div class="profile-metrics">${metric(stats.conquered, 'Jornadas conquistadas')}${metric(stats.wins, 'Batalhas vencidas')}${metric(`${stats.winRate}%`, 'Vitórias em batalha')}${metric(stats.bestWins, 'Melhor jornada · vitórias')}</div>
        <div class="profile-summary"><h3>Última aventura</h3><p>Arthur chegou a <strong>16 vitórias</strong> no modo infinito, empunhando Excalibur.</p><button type="button" class="profile-link" data-go="history">Explorar histórico →</button></div>
        <div class="profile-section-heading"><h3>Conquistas em destaque</h3><button type="button" class="profile-link" data-go="achievements">Ver todas →</button></div>
        <div class="profile-achievements">${unlocked.slice(-2).map(achievementCard).join('')}</div>`;
      content.querySelectorAll('[data-go]').forEach(button => button.addEventListener('click', () => renderTab(button.dataset.go, true)));
    } else if (id === 'achievements') {
      content.innerHTML = `<div class="profile-section-heading"><div><h2>Sala de troféus</h2><p>${unlocked.length} de ${profileAchievements.length} conquistas desbloqueadas · exemplo</p></div></div>
        <progress class="profile-total-progress" value="${unlocked.length}" max="${profileAchievements.length}" aria-label="Total de conquistas desbloqueadas"></progress>
        <div class="profile-filters"><label>Estado<select data-filter="state"><option value="all">Todas</option><option value="unlocked">Desbloqueadas</option><option value="pending">Em progresso</option></select></label>
        <label>Categoria<select data-filter="category"><option value="all">Todas as categorias</option><option>Combate</option><option>Jornadas</option><option>Coleção</option></select></label></div>
        <p class="profile-result-count" role="status"></p><div class="profile-achievements"></div>`;
      const filter = () => {
        const state = content.querySelector('[data-filter="state"]').value;
        const category = content.querySelector('[data-filter="category"]').value;
        const visible = profileAchievements.filter(item => (category === 'all' || item.category === category) &&
          (state === 'all' || (item.current >= item.target) === (state === 'unlocked')));
        content.querySelector('.profile-result-count').textContent = `${visible.length} conquista(s)`;
        content.querySelector('.profile-achievements').innerHTML = visible.length ? visible.map(achievementCard).join('') : '<p class="profile-empty">Nenhuma conquista com esses filtros. Experimente outra categoria.</p>';
      };
      content.querySelectorAll('select').forEach(select => select.addEventListener('change', filter)); filter();
    } else if (id === 'history') {
      if (user) { mountProfileHistory(content); return; }
      content.innerHTML = `<div class="profile-section-heading"><div><h2>Histórico de jornadas</h2><p>6 aventuras de exemplo · abra uma para ver os detalhes.</p></div></div>
        <div class="profile-history">${profileJourneys.map(journey => `<details class="profile-journey"><summary>
          <span class="profile-emblem" aria-hidden="true">${journey.wins >= 10 ? '⚑' : '⚔'}</span>
          <span><strong>${journey.result}</strong><small>${journey.date} · Arthur · ${journey.mode}</small></span>
          <span class="profile-score">${journey.wins} V · ${journey.losses} D<span aria-hidden="true"> ＋</span></span></summary>
          <div class="profile-journey-detail"><p>${journey.wins >= 10 ? 'Meta de 10 vitórias alcançada.' : 'Jornada encerrada ao perder as 5 vidas.'} ${journey.mode === 'Infinito' ? 'Continuou no infinito até perder as vidas restantes.' : ''}</p>
          <dl><div><dt>Rodadas disputadas</dt><dd>${journey.rounds}</dd></div><div><dt>Ouro ao encerrar</dt><dd>${journey.gold}</dd></div><div><dt>Arma principal</dt><dd>${journey.weapon}</dd></div></dl>
          <h3>Itens em destaque</h3><div class="profile-item-list">${journey.items.map(item => `<span class="profile-tag">${item}</span>`).join('')}</div><small>Formação ilustrativa; a mochila completa será ligada ao histórico real.</small></div></details>`).join('')}</div>`;
    } else if (id === 'stats') {
      content.innerHTML = `<div class="profile-section-heading"><div><h2>Estatísticas da carreira</h2><p>Valores calculados sobre as 6 jornadas de exemplo.</p></div></div>
        <div class="profile-metrics">${metric(stats.battles, 'Batalhas disputadas')}${metric(stats.wins, 'Vitórias')}${metric(stats.losses, 'Derrotas')}${metric('0', 'Empates')}${metric(`${stats.winRate}%`, 'Vitórias em batalha')}${metric(`${stats.conquered} / ${stats.journeys}`, 'Jornadas conquistadas')}${metric(stats.bestRound, 'Máximo de rodadas')}${metric(stats.bestWins, 'Máximo de vitórias por jornada')}</div>
        <div class="profile-summary"><h3>Classe utilizada</h3><p>Arthur · ${stats.journeys} jornadas · ${stats.conquered} conquistas de jornada</p><p>O modo infinito está incluído nos totais. As estatísticas reais serão registradas ao concluir cada jornada.</p></div>`;
    } else {
      content.innerHTML = `<h2>Minha conta</h2><dl class="account-facts"><div><dt>Usuário</dt><dd class="account-username"></dd></div><div><dt>Membro desde</dt><dd class="account-created"></dd></div><div><dt>Personagem</dt><dd>Arthur · Cavaleiro</dd></div><div><dt>Origem dos dados</dt><dd>${user ? 'Conta local · histórico real' : 'Visitante · perfil demonstrativo'}</dd></div></dl>
        <p class="account-note">${user ? 'Nome, data de criação, Resumo, Estatísticas e Histórico são reais. Conquistas ainda usam exemplos.' : 'Esta prévia permite explorar o perfil sem criar uma conta.'}</p>
        <p class="account-note">Edição de perfil, avatar e recuperação de acesso serão disponibilizados em uma próxima etapa.</p>
        <button type="button" class="account-secondary ${user ? 'account-logout' : 'profile-access'}">${user ? 'Sair da conta' : 'Entrar / Criar conta'}</button>`;
      content.querySelector('.account-username').textContent = user?.username ?? 'Viajante de exemplo';
      content.querySelector('.account-created').textContent = user ? new Date(user.createdAt).toLocaleDateString('pt-BR', { day: '2-digit', month: 'long', year: 'numeric' }) : 'Disponível ao criar conta';
      content.querySelector('button').addEventListener('click', user ? onLogout : onAccess);
    }
  }
  for (const button of container.querySelectorAll('[data-tab]')) {
    button.addEventListener('click', () => renderTab(button.dataset.tab));
    button.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const index = tabs.findIndex(([id]) => id === button.dataset.tab);
      const next = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : (index + (event.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length;
      renderTab(tabs[next][0], true);
    });
  }
  renderTab('overview');
}
