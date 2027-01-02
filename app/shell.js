let state = null;
let toastTimer;
const $ = id => document.getElementById(id);
DeskI18n.observe();
let localeSignature = '';
function toast(message) {
  $('toast').textContent = message;
  $('toast').hidden = false;
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { $('toast').hidden = true; }, 4500);
}
async function action(name, arg) {
  try {
    const next = await window.desk.action(name, arg);
    if (next) render(next);
  } catch (e) { toast(e.message.replace(/^Error invoking remote method.*?:\s*/, '')); }
}
function avatar(id, url) {
  const img = $(id);
  if (!url) { img.hidden = true; img.removeAttribute('src'); return; }
  if (img.getAttribute('src') !== url) {
    img.onload = () => { img.hidden = false; };
    img.onerror = () => { img.hidden = true; };
    img.src = url;
  }
}
function makeButton(label, className, fn) {
  const b = document.createElement('button');
  b.textContent = label;
  b.className = className;
  b.addEventListener('click', fn);
  return b;
}
function entry(container, name, enabled, error, toggle, remove, settings) {
  const row = document.createElement('div');
  row.className = 'entry entry-actions';
  const title = document.createElement('span');
  title.textContent = name + (enabled ? ' · 已啟用' : ' · 已停用');
  if (error) {
    const e = document.createElement('p');
    e.className = 'error';
    e.textContent = error;
    title.append(e);
  }
  const buttons = document.createElement('div');
  buttons.className = 'actions';
  buttons.append(makeButton(enabled ? '停用' : '啟用', 'secondary', toggle));
  if (settings) buttons.append(makeButton('設定', 'secondary', settings));
  if (remove) buttons.append(makeButton('移除', 'secondary danger', remove));
  row.append(title, buttons);
  container.append(row);
}
function render(s) {
  document.documentElement.dataset.theme = s.colorTheme;
  document.documentElement.dataset.glass = s.glass ? 'on' : 'off';
  if (s.accentColor) document.documentElement.style.setProperty('--accent', s.accentColor);
  else document.documentElement.style.removeProperty('--accent');
  $('accent-color').value = s.accentColor || ({ ocean: '#48d6c5', violet: '#c5a5ff', slate: '#b7c9df', heartbeat: '#e0787d', sky: '#1687b5' }[s.colorTheme] || '#48d6c5');
  $('color-theme').value = s.colorTheme;
  $('glass-enabled').checked = s.glass;
  document.documentElement.dataset.customBg = s.customBackground ? 'on' : 'off';
  if (s.customBackground) document.documentElement.style.setProperty('--custom-background', `url("${s.customBackground}")`);
  else document.documentElement.style.removeProperty('--custom-background');
  $('clear-background').hidden = !s.customBackground;
  const signature = [s.uiLanguage, s.languageChoice, s.titleChoice].join('|');
  if (signature !== localeSignature) {
    localeSignature = signature;
    DeskI18n.setLanguage(s.uiLanguage);
    DeskTitles.configure(DeskI18n.englishTitles(s.titleChoice, s.uiLanguage));
    DeskI18n.settings($('language-settings'), s, async (key, value) => {
      try {
        await window.desk.action('preferences', { key, value });
        location.reload();
      } catch (e) { toast(e.message); }
    });
  }
  const justAuthenticated = s.authenticated && !state?.authenticated;
  state = s;
  const user = s.profile.state === 'user';
  const member = s.membership === 'paid' ? '付費會員' : s.membership === 'free' ? '非付費會員' : '狀態未知';
  $('account-name').textContent = user ? s.profile.name : '登入帳號';
  $('account-status').textContent = user ? member : s.profile.state === 'guest' ? '尚未登入' : '等待網站回應';
  avatar('avatar-img', user ? s.profile.avatar : '');
  avatar('panel-avatar', user ? s.profile.avatar : '');
  $('panel-name').textContent = user ? s.profile.name : '尚未登入';
  $('panel-id').textContent = user ? '巴哈 ID · ' + s.profile.id : '登入後自動顯示帳號資訊。';
  $('member-badge').textContent = s.checking ? '偵測中' : user ? member : '尚未登入';
  $('membership-message').textContent = s.checking ? '正在查詢會員狀態…' : user ? s.membershipMessage || '等待會員查詢。' : '';
  $('check').disabled = !user || s.checking;
  $('back').disabled = s.panel === 'catalog' && catalogKind === 'home' && !s.back;
  $('forward').disabled = s.panel !== 'browse' || !s.forward;
  $('connection-text').textContent = s.busy ? '載入中' : '動畫瘋網站';
  $('welcome').hidden = true;
  $('catalog-panel').hidden = !s.authenticated || s.panel !== 'catalog';
  $('detail-panel').hidden = s.panel !== 'detail';
  $('plugins-panel').hidden = s.panel !== 'plugins';
  $('account-panel').hidden = s.panel !== 'account';
  $('cover-toggle').setAttribute('aria-checked', String(s.cover));
  $('theme-toggle').setAttribute('aria-checked', String(s.theme));
  $('cover-error').hidden = !s.coverError;
  $('cover-error').textContent = s.coverError || '';
  const plus = $('plus-entry');
  plus.replaceChildren();
  if (s.plus) entry(plus, s.plus.name + ' ' + s.plus.version +
    (s.plus.source === 'chrome' ? ' · Chrome 版' : s.plus.source === 'bundled' ? ' · 內建腳本' : '') +
    (s.plus.enabled && s.plus.runtime ? ' · ' + s.plus.runtime : ''),
    s.plus.enabled, s.plus.error, () => action('toggle-plus'),
    ['bundled', 'chrome'].includes(s.plus.source) ? null : () => action('remove-plus'));
  $('restore-plus').hidden = !!s.plus && s.plus.source === 'bundled';
  $('chrome-plus').hidden = s.plus?.source === 'chrome';
  $('plus-settings').hidden = !s.plus?.canOpenSettings;
  const list = $('plugin-list');
  list.replaceChildren();
  for (const p of s.plugins) entry(list, p.name, p.enabled, p.error,
    () => action('toggle-plugin', p.id), () => action('remove-plugin', p.id),
    p.canOpenSettings ? () => action('plugin-settings', p.id) : null);
  if (!s.plugins.length) {
    const empty = document.createElement('div');
    empty.className = 'empty';
    empty.textContent = '尚未匯入其他插件';
    list.append(empty);
  }
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('selected',
    b.dataset.panel ? s.panel === b.dataset.panel :
      ['catalog', 'detail'].includes(s.panel) && b.dataset.page === catalogKind));
  if (justAuthenticated) queueMicrotask(() => void loadCatalog('home'));
}
document.querySelectorAll('[data-page]').forEach(b => b.addEventListener('click', () => {
  if (['home', 'list', 'collection', 'history', 'schedule'].includes(b.dataset.page)) void loadCatalog(b.dataset.page);
  else void action('page', b.dataset.page);
}));
document.querySelectorAll('[data-panel]').forEach(b => b.addEventListener('click', () => action('panel', b.dataset.panel)));
document.querySelectorAll('[data-action]').forEach(b => b.addEventListener('click', () => action(b.dataset.action)));
document.querySelectorAll('[data-external]').forEach(b => b.addEventListener('click', () => action('external', b.dataset.external)));
$('account').addEventListener('click', () => action('panel', 'account'));
$('back').addEventListener('click', () => {
  if (state?.panel === 'detail') void action('panel', 'catalog');
  else if (state?.panel !== 'browse') void loadCatalog('home');
  else void action('back');
});
for (const name of ['forward', 'reload']) $(name).addEventListener('click', () => {
  if (name === 'reload' && state?.panel === 'catalog') void loadCatalog(catalogKind, keyword);
  else void action(name);
});
$('cover-toggle').addEventListener('click', () => action('cover', !state.cover));
$('theme-toggle').addEventListener('click', () => action('theme', !state.theme));
$('color-theme').addEventListener('change', e => action('preferences', { key: 'colorTheme', value: e.target.value }));
$('glass-enabled').addEventListener('change', e => action('preferences', { key: 'glass', value: e.target.checked }));
$('accent-color').addEventListener('change', e => action('preferences', { key: 'accentColor', value: e.target.value }));
$('reset-accent').addEventListener('click', () => action('preferences', { key: 'accentColor', value: '' }));
$('choose-background').addEventListener('click', () => action('set-background'));
$('clear-background').addEventListener('click', () => action('clear-background'));
$('restore-plus').addEventListener('click', () => action('restore-plus'));
$('chrome-plus').addEventListener('click', () => action('use-chrome-plus'));
$('plus-settings').addEventListener('click', () => action('plus-settings'));
$('check').addEventListener('click', () => action('check'));
$('search-form').addEventListener('submit', e => {
  e.preventDefault();
  if ($('search').value.trim()) { void loadCatalog('search', $('search').value.trim()); $('search').blur(); }
});
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'l') { e.preventDefault(); $('search').focus(); $('search').select(); }
  if (e.key === 'Escape' && state?.panel !== 'browse' && state?.panel !== 'catalog') void loadCatalog('home');
});
window.desk.onState(render);
window.desk.onFocusSearch(() => { $('search').focus(); $('search').select(); });
window.desk.onPipError(toast);
