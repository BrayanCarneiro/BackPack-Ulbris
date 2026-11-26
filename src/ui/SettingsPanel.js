import { getThemeMode, setThemeMode, subscribeTheme } from '../config/theme.js';
import { getQuality, setQuality, subscribeQuality } from '../config/quality.js';

export default function createSettingsPanel(root, getScene) {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'settings-button';
  button.setAttribute('aria-label', 'Abrir configurações');
  button.setAttribute('aria-haspopup', 'dialog');
  button.title = 'Configurações';
  button.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="m9.5 3-.6 2.3-1.6.9L5 5.6 2.5 9.9l1.7 1.7v1.8l-1.7 1.7L5 19.4l2.3-.6 1.6.9.6 2.3h5l.6-2.3 1.6-.9 2.3.6 2.5-4.3-1.7-1.7v-1.8l1.7-1.7L19 5.6l-2.3.6-1.6-.9L14.5 3z"/>
    <circle cx="12" cy="12.5" r="3.2"/>
  </svg>`;
  root.append(button);

  const dialog = document.createElement('dialog');
  dialog.className = 'account-dialog settings-dialog';
  dialog.setAttribute('aria-labelledby', 'settings-title');
  dialog.innerHTML = `<button type="button" class="account-close" aria-label="Fechar configurações">×</button>
    <header class="account-heading"><span class="account-eyebrow">ULBRIS</span>
      <h1 id="settings-title">Configurações</h1>
    </header>
    <nav class="settings-tabs" role="tablist" aria-label="Categorias de configurações">
      <button type="button" id="settings-tab-sound" role="tab" aria-controls="settings-panel-sound" aria-selected="true">Som</button>
      <button type="button" id="settings-tab-graphics" role="tab" aria-controls="settings-panel-graphics" aria-selected="false" tabindex="-1">Gráficos</button>
      <button type="button" id="settings-tab-gameplay" role="tab" aria-controls="settings-panel-gameplay" aria-selected="false" tabindex="-1">Jogabilidade</button>
    </nav>
    <section class="settings-content" id="settings-panel-sound" role="tabpanel" aria-labelledby="settings-tab-sound" tabindex="0">
      <p>Em breve, ajuste o volume e os sons do jogo.</p>
    </section>
    <section class="settings-content" id="settings-panel-graphics" role="tabpanel" aria-labelledby="settings-tab-graphics" tabindex="0" hidden>
      <fieldset class="settings-appearance"><legend>Aparência</legend>
        <label><input type="radio" name="color-theme" value="dark"> Modo escuro</label>
        <label><input type="radio" name="color-theme" value="light"> Modo claro</label>
      </fieldset>
      <p class="settings-hint">Sua preferência fica salva neste navegador.</p>
      <fieldset class="settings-appearance settings-quality"><legend>Qualidade</legend>
        <div class="settings-quality-options">
          <label><input type="radio" name="graphics-quality" value="low"> Baixa</label>
          <label><input type="radio" name="graphics-quality" value="normal"> Normal</label>
        </div>
      </fieldset>
      <p class="settings-hint">Baixa: blocos coloridos, visuais simples e até 30 FPS. Normal: artes e animações completas.</p>
    </section>
    <section class="settings-content" id="settings-panel-gameplay" role="tabpanel" aria-labelledby="settings-tab-gameplay" tabindex="0" hidden>
      <p>Em breve, ajuste suas preferências de jogabilidade.</p>
    </section>
    <button type="button" class="account-primary">Voltar ao jogo</button>`;
  document.body.append(dialog);
  const syncTheme = () => {
    for (const input of dialog.querySelectorAll('[name="color-theme"]')) input.checked = input.value === getThemeMode();
  };
  syncTheme();
  const unsubscribeTheme = subscribeTheme(syncTheme);
  for (const input of dialog.querySelectorAll('[name="color-theme"]')) {
    input.addEventListener('change', () => { if (input.checked) setThemeMode(input.value); });
  }
  const syncQuality = () => {
    for (const input of dialog.querySelectorAll('[name="graphics-quality"]')) input.checked = input.value === getQuality();
  };
  syncQuality();
  const unsubscribeQuality = subscribeQuality(syncQuality);
  for (const input of dialog.querySelectorAll('[name="graphics-quality"]')) {
    input.addEventListener('change', () => { if (input.checked) setQuality(input.value); });
  }

  const tabs = [...dialog.querySelectorAll('[role="tab"]')];
  function selectTab(selected) {
    for (const tab of tabs) {
      const active = tab === selected;
      tab.setAttribute('aria-selected', String(active));
      tab.tabIndex = active ? 0 : -1;
      dialog.querySelector(`#${tab.getAttribute('aria-controls')}`).hidden = !active;
    }
  }
  for (const [index, tab] of tabs.entries()) {
    tab.addEventListener('click', () => selectTab(tab));
    tab.addEventListener('keydown', event => {
      const target = { ArrowRight: (index + 1) % tabs.length, ArrowLeft: (index + tabs.length - 1) % tabs.length,
        Home: 0, End: tabs.length - 1 }[event.key];
      if (target === undefined) return;
      event.preventDefault();
      selectTab(tabs[target]);
      tabs[target].focus();
    });
  }

  let source = null, inputWasEnabled = true;
  const restoreInput = () => {
    if (source?.input) source.input.enabled = inputWasEnabled;
    source = null;
  };
  const close = () => {
    if (!dialog.open) return;
    restoreInput();
    dialog.close();
  };
  button.addEventListener('click', () => {
    if (dialog.open) return;
    source = getScene();
    if (!source) return;
    inputWasEnabled = source.input.enabled;
    source.input.enabled = false;
    selectTab(tabs[0]);
    dialog.showModal();
  });
  dialog.querySelector('.account-close').addEventListener('click', close);
  dialog.querySelector('.account-primary').addEventListener('click', close);
  dialog.addEventListener('cancel', event => { event.preventDefault(); close(); });
  dialog.addEventListener('close', restoreInput);

  return { close, destroy() { unsubscribeTheme(); unsubscribeQuality(); close(); button.remove(); dialog.remove(); } };
}
