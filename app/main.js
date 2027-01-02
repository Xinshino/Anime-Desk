const { app, BrowserWindow, WebContentsView, ipcMain, session, dialog, shell } = require('electron');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { randomUUID } = require('node:crypto');
const yauzl = require('yauzl');
const { pipeline } = require('node:stream/promises');
const { HOME, PAGES, isOfficial, parseProfile, parseUserscript, isVideoPage } = require('./core');
const { parseVipResponse, querySiteMembership } = require('./membership');
const { parseCatalogDocument } = require('./catalog-parser');
const { progressKey, validProgress, historyCheckpoints } = require('./history-progress');
const { managePlayerFullscreen } = require('./player-fullscreen');
const { buildPlusBootstrap } = require('./plus-runtime');
const { CONSENT_VERSION, DISCLAIMER_TITLE, DISCLAIMER, classifySessionResponse } = require('./session-policy');
const i18n = require('./i18n');

app.setName('Anime Desk');
let win, view, siteSession, config, configFile, pluginDir;
let panel = 'catalog', profile = { state: 'unknown' }, membership = 'unknown';
let currentUrl = HOME, busy = false, checking = false, lastCheck = 0, generation = 0;
let pluginErrors = [], scriptSource = '', scriptInfo = null;
let playerTheme = '', plusRuntime = '';
let plusExtensionId = '';
const extensionRuntimeIds = new Map();
let membershipMessage = '';
let playerFullscreen;
let progressFile, progress = {}, progressWrite = Promise.resolve(), lastProgressWrite = 0;
let authReady = false, authChecking = false, loginFlow = false, authDialog = false;
const coverCache = new Map();
const shellFile = path.join(__dirname, 'shell.html');
const shellUrl = pathToFileURL(shellFile).href;
const HEADER = 112;

async function saveConfig() {
  const tmp = configFile + '.tmp';
  await fs.writeFile(tmp, JSON.stringify(config, null, 2));
  await fs.rename(tmp, configFile);
}
async function acceptDisclaimer() {
  if (config.consentVersion === CONSENT_VERSION) return true;
  const result = await dialog.showMessageBox({
    type: 'info', title: i18n.t(DISCLAIMER_TITLE), message: i18n.t(DISCLAIMER_TITLE),
    detail: DISCLAIMER.split('\n\n').map(s => i18n.t(s)).join('\n\n'),
    buttons: ['確定並繼續', '離開'].map(s => i18n.t(s)), defaultId: 0, cancelId: 1, noLink: true
  });
  if (result.response !== 0) return false;
  config.consentVersion = CONSENT_VERSION;
  await saveConfig();
  return true;
}
async function requireLogin() {
  if (!win || win.isDestroyed() || authDialog || loginFlow) return;
  authDialog = true;
  try {
    const result = await dialog.showMessageBox(win, {
      type: 'info', title: i18n.t('需要登入動畫瘋'),
      message: i18n.t(config.authenticatedBefore ? '登入已失效，請重新登入。' : '請先登入巴哈姆特動畫瘋帳號。'),
      detail: i18n.t('登入將透過官方頁面進行。'),
      buttons: ['前往官方登入', '離開程式'].map(s => i18n.t(s)), defaultId: 0, cancelId: 1, noLink: true
    });
    if (result.response !== 0) { app.quit(); return; }
    loginFlow = true;
    await navigate(PAGES.login);
  } finally { authDialog = false; }
}
async function checkAuth() {
  if (!siteSession || !win || authChecking || authDialog) return;
  authChecking = true;
  try {
    const cookies = await siteSession.cookies.get({ url: HOME, name: 'BAHAID' });
    let status = cookies.length ? 'unknown' : 'guest';
    if (cookies.length) {
      try {
        const response = await siteSession.fetch('https://api.gamer.com.tw/anime/v3/history.php?page=1', {
          credentials: 'include', signal: AbortSignal.timeout(10000)
        });
        if (response.status === 401) status = 'guest';
        else if (response.ok) status = classifySessionResponse(await response.json());
      } catch {}
    }
    if (status === 'authenticated') {
      const returning = loginFlow;
      authReady = true; loginFlow = false;
      if (!config.authenticatedBefore) { config.authenticatedBefore = true; await saveConfig(); }
      if (returning && view) {
        setPanel('catalog');
        void view.webContents.loadURL(HOME).catch(() => {});
      }
      publish();
      void refreshProfile();
    } else if (status === 'guest') {
      authReady = false;
      profile = { state: 'guest' }; membership = 'unknown'; membershipMessage = '';
      publish();
      await requireLogin();
    } else if (!authReady && !loginFlow && win && !win.isDestroyed()) {
      authDialog = true;
      try {
        const result = await dialog.showMessageBox(win, {
          type: 'warning', title: '無法確認登入狀態', message: '目前無法連線確認帳號。',
          buttons: ['重試', '離開程式'], defaultId: 0, cancelId: 1, noLink: true
        });
        if (result.response !== 0) app.quit();
        else setTimeout(() => void checkAuth(), 100);
      } finally { authDialog = false; }
    }
  } catch {} finally { authChecking = false; }
}
function snapshot() {
  const nav = view?.webContents.navigationHistory;
  return { panel, profile, membership, membershipMessage, authenticated: authReady, url: currentUrl, busy,
    languageChoice: config?.languageChoice || 'system', titleChoice: config?.titleChoice || 'system',
    uiLanguage: uiLanguage(),
    colorTheme: config?.colorTheme || 'ocean', glass: config?.glass !== false,
    accentColor: config?.accentColor || '',
    customBackground: config?.customBackground || '',
    canPip: isVideoPage(currentUrl),
    back: !!nav?.canGoBack(), forward: !!nav?.canGoForward(),
    plugins: config?.plugins.map(p => ({ ...p, canOpenSettings: !!extensionRuntimeIds.get(p.id),
      error: pluginErrors.find(e => e.id === p.id)?.message || '' })) || [],
    plus: config?.plus ? { ...config.plus, runtime: plusRuntime, canOpenSettings: !!plusExtensionId,
      error: pluginErrors.find(e => e.id === 'plus')?.message || '' } : null,
    cover: config?.cover !== false,
    theme: config?.theme !== false,
    coverError: pluginErrors.find(e => e.id === 'cover')?.message || '',
    checking };
}
function uiLanguage() {
  return i18n.resolve(config?.languageChoice, app.getPreferredSystemLanguages());
}
function publish() {
  if (win && !win.isDestroyed()) win.webContents.send('desk:state', snapshot());
}
async function extractExtensionArchive(archivePath, destination) {
  const maxEntries = 2000, maxBytes = 128 * 1024 * 1024;
  await fs.mkdir(destination, { recursive: false });
  try {
    await new Promise((resolve, reject) => {
      yauzl.open(archivePath, { lazyEntries: true, decodeStrings: true, validateFileName: true }, (openError, zip) => {
        if (openError) return reject(openError);
        let entries = 0, bytes = 0, settled = false;
        const fail = error => { if (!settled) { settled = true; zip.close(); reject(error); } };
        zip.on('error', fail);
        zip.on('end', () => { if (!settled) { settled = true; resolve(); } });
        zip.on('entry', entry => {
          entries++;
          bytes += entry.uncompressedSize;
          const name = entry.fileName.replace(/\\/g, '/');
          const pieces = name.split('/').filter(Boolean);
          const mode = (entry.externalFileAttributes >>> 16) & 0o170000;
          if (entries > maxEntries || bytes > maxBytes || !pieces.length || name.startsWith('/') ||
              pieces.some(part => part === '.' || part === '..' || part.includes(':')) || mode === 0o120000) {
            fail(new Error('ZIP 內容超出限制或包含不安全路徑。')); return;
          }
          const target = path.resolve(destination, ...pieces);
          if (!target.startsWith(path.resolve(destination) + path.sep) && target !== path.resolve(destination)) {
            fail(new Error('ZIP 含有不安全路徑。')); return;
          }
          const directory = name.endsWith('/');
          const next = () => zip.readEntry();
          if (directory) {
            fs.mkdir(target, { recursive: true }).then(next, fail); return;
          }
          fs.mkdir(path.dirname(target), { recursive: true }).then(() => {
            zip.openReadStream(entry, (streamError, input) => {
              if (streamError) return fail(streamError);
              pipeline(input, require('node:fs').createWriteStream(target, { flags: 'wx' })).then(next, fail);
            });
          }, fail);
        });
        zip.readEntry();
      });
    });
    return path.join(destination, 'manifest.json');
  } catch (error) {
    await fs.rm(destination, { recursive: true, force: true });
    throw error;
  }
}
function layout() {
  if (!win || !view) return;
  const [width, height] = win.getContentSize();
  const top = panel === 'browse' && (playerFullscreen?.isActive() || win.isFullScreen()) ? 0 : HEADER;
  view.setBounds({ x: 0, y: top, width, height: Math.max(0, height - top) });
  view.setVisible(panel === 'browse');
}
function setPanel(p) {
  if (p !== 'browse') playerFullscreen?.exit();
  panel = p;
  layout();
  publish();
}
function openExternal(url) {
  try {
    const u = new URL(url);
    if (u.protocol === 'https:' && !u.username && !u.password) return shell.openExternal(u.href);
  } catch {}
}
function navigate(url, options) {
  if (!isOfficial(url)) return;
  setPanel('browse');
  return view.webContents.loadURL(url, options).catch(() => {});
}

function catalogUrl(value) {
  try {
    const u = new URL(value);
    if (u.origin === 'https://ani.gamer.com.tw' &&
        /^\/(animeVideo|animeRef)\.php$/.test(u.pathname) && /^\d+$/.test(u.searchParams.get('sn') || '')) return u.href;
  } catch {}
  return '';
}
async function requestPictureInPicture() {
  if (!view || !isVideoPage(currentUrl)) throw new Error('請先開啟播放頁。');
  const frames = view.webContents.mainFrame.framesInSubtree
    .filter(f => !f.isDestroyed() && isOfficial(f.url));
  for (const frame of frames) {
    try {
      const result = await frame.executeJavaScript(`(async () => {
        if (document.pictureInPictureElement) return true;
        const video = [...document.querySelectorAll('video')]
          .filter(v => v.readyState >= 2 && v.videoWidth > 0)
          .sort((a,b) => b.duration - a.duration)[0];
        if (!video || !document.pictureInPictureEnabled || !video.requestPictureInPicture) return false;
        try { await video.requestPictureInPicture(); return true; } catch { return false; }
      })()`, true);
      if (result) return;
    } catch {}
  }
  throw new Error('目前播放器或平台不支援小窗播放。');
}
async function scrape(url, mode, options = {}) {
  const res = await siteSession.fetch(url, { credentials: 'include', ...options });
  // Electron's net-backed fetch may leave Response.url empty after redirects.
  const final = new URL(res.url || url);
  if (final.hostname === 'user.gamer.com.tw') throw new Error('請先登入巴哈帳號。');
  if (!res.ok || final.origin !== 'https://ani.gamer.com.tw') throw new Error('網站暫時無法提供資料，請確認網路或登入狀態。');
  const html = await res.text();
  if (html.length > (mode === 'history' ? 32 : 6) * 1024 * 1024) throw new Error('網站回應過大');
  if (html.includes('id="loginFormDiv"') && !html.includes('class="anime-title"')) {
    throw new Error('請先登入巴哈帳號。');
  }
  if (mode === 'schedule') {
    return win.webContents.executeJavaScript(
      'DeskSchedule.parse(' + JSON.stringify(html) + ')');
  }
  return win.webContents.executeJavaScript(
    '(' + parseCatalogDocument.toString() + ')(' + JSON.stringify(html) + ',' +
    JSON.stringify(final.href) + ',' + JSON.stringify(mode) + ')'
  );
}

// Let the official page use the same browser session as playback and login.
// This also includes records inserted by the site's own scripts.
async function loadViewingHistory() {
  const account = profile.id;
  const checkpoints = fetchHistoryCheckpoints().catch(() => ({}));
  const historyWindow = new BrowserWindow({
    show: false,
    webPreferences: { session: siteSession, sandbox: true, contextIsolation: true,
      nodeIntegration: false, backgroundThrottling: false }
  });
  const wc = historyWindow.webContents;
  wc.setWindowOpenHandler(() => ({ action: 'deny' }));
  let timer;
  try {
    await Promise.race([
      historyWindow.loadURL(PAGES.history),
      new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('觀看紀錄載入逾時')), 30000); })
    ]);
    clearTimeout(timer);
    const url = new URL(wc.getURL());
    if (url.hostname === 'user.gamer.com.tw') throw new Error('請先登入巴哈帳號。');
    if (url.origin !== 'https://ani.gamer.com.tw' || url.pathname !== '/viewList.php') {
      throw new Error('無法開啟觀看紀錄頁。');
    }
    const read = () => wc.executeJavaScript(
      '(' + parseCatalogDocument.toString() + ')(document.documentElement.outerHTML,' +
      JSON.stringify(PAGES.history) + ',"history")'
    );
    let cards = await read();
    // Some page versions populate the list after the initial load event.
    for (let i = 0; !cards.length && i < 8; i++) {
      await new Promise(resolve => setTimeout(resolve, 250));
      cards = await read();
    }
    const remote = await checkpoints;
    if (account !== profile.id) throw new Error('帳號已變更，請重新載入。');
    return cards.map(card => ({ ...card,
      checkpoint: remote[new URL(card.url).searchParams.get('sn')] || null,
      progress: progress[progressKey(account, card.url)] || null }));
  } finally {
    clearTimeout(timer);
    if (!historyWindow.isDestroyed()) historyWindow.destroy();
  }
}

async function fetchHistoryCheckpoints() {
  const result = {};
  const deadline = Date.now() + 10000;
  for (let page = 1; page <= 50 && Date.now() < deadline; page++) {
    let body;
    try {
      const response = await siteSession.fetch('https://api.gamer.com.tw/anime/v3/history.php?page=' + page, {
        credentials: 'include', signal: AbortSignal.timeout(Math.max(1, deadline - Date.now()))
      });
      if (!response.ok) break;
      body = await response.json();
    } catch { break; }
    const data = body?.data;
    if (!Array.isArray(data?.history) || !data.history.length) break;
    Object.assign(result, historyCheckpoints(data));
    if (!Number.isFinite(Number(data.totalPage)) || page >= Number(data.totalPage)) break;
    await new Promise(resolve => setTimeout(resolve, 100));
  }
  return result;
}

async function historyCover(value) {
  const url = catalogUrl(value);
  if (!url || !isVideoPage(url)) return '';
  if (!coverCache.has(url)) {
    if (coverCache.size >= 1000) coverCache.delete(coverCache.keys().next().value);
    const pending = scrape(url, 'history-info').catch(() => {
      coverCache.delete(url);
      return { image: '', duration: null };
    });
    coverCache.set(url, pending);
  }
  return await coverCache.get(url);
}

// Keep only playback times observed in this client, separated by account.
async function samplePlayback() {
  if (!view || profile.state !== 'user') return;
  const wc = view.webContents;
  const url = wc.getURL();
  const key = progressKey(profile.id, url);
  if (!key || wc.isDestroyed()) return;
  try {
    const frames = wc.mainFrame.framesInSubtree.filter(f => !f.isDestroyed() && isOfficial(f.url));
    const samples = await Promise.all(frames.map(f => f.executeJavaScript(`
      [...document.querySelectorAll('video')].filter(v => Number.isFinite(v.duration) && v.duration >= 120)
        .map(v => ({ current: v.currentTime, duration: v.duration, playing: !v.paused }))
    `).catch(() => [])));
    if (wc.getURL() !== url || key !== progressKey(profile.id, url)) return;
    const candidates = samples.flat().map(v => ({ ...validProgress(v), playing: v.playing }))
      .filter(v => Number.isFinite(v.duration));
    candidates.sort((a, b) => Number(b.playing) - Number(a.playing) || b.duration - a.duration);
    const sample = validProgress(candidates[0]);
    if (!sample) return;
    progress[key] = sample;
    if (Date.now() - lastProgressWrite > 15000) {
      lastProgressWrite = Date.now();
      const data = JSON.stringify(progress);
      progressWrite = progressWrite.then(() => fs.writeFile(progressFile, data)).catch(() => {});
    }
  } catch {}
}

// Read only public profile fields exposed by the site's own login helper.
function readSiteProfile() {
  try {
    const login = window.User?.Login;
    if (!login || typeof login.isLogin !== 'function') return null;
    if (!login.isLogin()) return { state: 'ready', loggedIn: false };
    const user = login.getUser();
    return { state: 'ready', loggedIn: true, id: login.getUserid(),
      name: user.nickname, avatar: login.getAvatarUrl() };
  } catch { return null; }
}
async function refreshProfile() {
  if (!view || view.webContents.isDestroyed()) return;
  const wc = view.webContents;
  if (new URL(wc.getURL() || HOME).origin !== 'https://ani.gamer.com.tw') return;
  try {
    const raw = await wc.executeJavaScript('(' + readSiteProfile.toString() + ')()');
    const next = parseProfile(raw);
    if (next.state === 'unknown') return;
    if (next.state !== profile.state || next.id !== profile.id || next.name !== profile.name || next.avatar !== profile.avatar) {
      profile = next;
      membership = 'unknown';
      membershipMessage = '';
      lastCheck = 0;
      publish();
    }
    if (profile.state === 'user' && Date.now() - lastCheck > 300000 && !checking) void checkMembership();
  } catch {}
}
async function checkMembership() {
  if (checking || profile.state !== 'user') return;
  const id = profile.id;
  const gen = generation;
  checking = true;
  publish();
  try {
    const result = await view.webContents.executeJavaScript(
      '(' + querySiteMembership.toString() + ')(' + parseVipResponse.toString() + ')'
    );
    if (profile.id === id && gen === generation) {
      membership = result.kind === 'ok' && result.login !== 0
        ? (result.vip === 1 ? 'paid' : 'free') : 'unknown';
      membershipMessage = result.kind === 'ok'
        ? (result.login === 0 ? '網站播放登入狀態尚未同步，請重新登入後再試。' : '已由動畫瘋播放服務確認會員狀態。')
        : ({
          'wrong-page': '請先回到動畫瘋首頁，再重新偵測。',
          'device-error': '網站裝置驗證失敗，請重新整理後再試。',
          'no-episode': '目前找不到可供查詢的集數，請回首頁或開啟一集動畫。',
          'site-error': '網站暫時無法回傳會員資訊。',
          'network-error': '會員查詢連線失敗，請檢查網路後重試。',
          'unrecognized': '網站回傳格式無法辨識。'
        }[result.kind] || '網站回傳格式無法辨識。');
    }
  } catch {
    if (profile.id === id) { membership = 'unknown'; membershipMessage = '會員查詢失敗，請重新偵測。'; }
  }
  finally {
    checking = false;
    if (profile.id === id) lastCheck = gen === generation ? Date.now() : 0;
    publish();
  }
}

async function loadExtension(id, dir) {
  try {
    return await siteSession.extensions.loadExtension(dir);
  } catch (e) {
    pluginErrors.push({ id, message: String(e.message || e).slice(0, 180) });
    return null;
  }
}
async function installEnabled() {
  pluginErrors = [];
  plusExtensionId = '';
  extensionRuntimeIds.clear();
  if (config.cover) await loadExtension('cover', path.join(__dirname, '..', 'assets', 'bm-cover'));
  for (const p of config.plugins) if (p.enabled) {
    const ext = await loadExtension(p.id, path.join(pluginDir, p.id));
    if (ext) extensionRuntimeIds.set(p.id, ext.id);
  }
  if (config.plus?.enabled) {
    if (config.plus.source === 'chrome') {
      const ext = await loadExtension('plus', path.join(__dirname, '..', 'assets', 'plus-chrome'));
      plusExtensionId = ext?.id || '';
      plusRuntime = ext ? 'Chrome 版已載入' : '載入失敗';
      return;
    }
    try {
      const scriptPath = config.plus.source === 'bundled'
        ? path.join(__dirname, '..', 'assets', 'plus', 'plus.user.js')
        : path.join(pluginDir, 'plus.user.js');
      scriptSource = await fs.readFile(scriptPath, 'utf8');
      scriptInfo = parseUserscript(scriptSource);
      plusRuntime = '等待播放頁';
    } catch (e) { scriptSource = ''; scriptInfo = null; pluginErrors.push({ id: 'plus', message: e.message }); }
  }
}
async function unloadExtensions() {
  for (const ext of siteSession.extensions.getAllExtensions()) {
    siteSession.extensions.removeExtension(ext.id);
  }
}
async function reloadPlugins() {
  await unloadExtensions();
  scriptSource = ''; scriptInfo = null; plusRuntime = '';
  await installEnabled();
  publish();
  if (isOfficial(currentUrl)) view.webContents.reload();
}
async function runPlus() {
  if (!scriptSource || !scriptInfo || !isVideoPage(view.webContents.getURL())) return;
  // The imported script runs in the page's JS world for access to the site's jQuery.
  // Its limited GM storage is namespaced in the site's localStorage.
  const bootstrap = buildPlusBootstrap(scriptSource, scriptInfo);
  try {
    const result = await view.webContents.executeJavaScript(bootstrap);
    if (!result?.ok) throw new Error(result?.error || '腳本執行失敗');
    plusRuntime = '已載入播放頁';
    pluginErrors = pluginErrors.filter(e => e.id !== 'plus');
  } catch (e) {
    plusRuntime = '載入失敗';
    pluginErrors = [...pluginErrors.filter(x => x.id !== 'plus'),
      { id: 'plus', message: String(e.message || e).slice(0, 180) }];
  }
  publish();
}
function childWindow(details) {
  if (isOfficial(details.url) || /^https:\/\/accounts\.google\.com(?:\/|$)/.test(details.url) ||
      /^https:\/\/access\.line\.me(?:\/|$)/.test(details.url)) {
    return { action: 'allow', overrideBrowserWindowOptions: {
      width: 600, height: 760, autoHideMenuBar: true,
      webPreferences: { session: siteSession, nodeIntegration: false, contextIsolation: true, sandbox: true }
    } };
  }
  void openExternal(details.url);
  return { action: 'deny' };
}
async function createWindow() {
  win = new BrowserWindow({
    width: 1360, height: 900, minWidth: 820, minHeight: 560,
    title: 'Anime Desk', backgroundColor: '#101827', autoHideMenuBar: true,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), nodeIntegration: false,
      contextIsolation: true, sandbox: true }
  });
  win.setMenu(null);
  view = new WebContentsView({ webPreferences: {
    session: siteSession,
    nodeIntegration: false, contextIsolation: true, sandbox: true
  } });
  win.contentView.addChildView(view);
  const wc = view.webContents;
  playerFullscreen = managePlayerFullscreen(win, wc, layout);
  wc.setWindowOpenHandler(childWindow);
  wc.on('did-create-window', child => {
    child.webContents.setWindowOpenHandler(childWindow);
  });
  wc.on('will-navigate', (event, url) => {
    if (!isOfficial(url) && !/^https:\/\/(accounts\.google\.com|access\.line\.me)(?:\/|$)/.test(url)) {
      event.preventDefault();
    }
  });
  wc.on('did-start-loading', () => { busy = true; publish(); });
  wc.on('did-stop-loading', () => { busy = false; publish(); });
  const updateUrl = (_event, url) => {
    if (!isOfficial(url)) return;
    currentUrl = url;
    generation++;
    publish();
  };
  wc.on('did-navigate', updateUrl);
  wc.on('did-navigate-in-page', updateUrl);
  wc.on('did-finish-load', () => { void refreshProfile(); void runPlus(); });
  wc.on('dom-ready', () => {
    if (config.theme !== false && new URL(wc.getURL()).origin === 'https://ani.gamer.com.tw') {
      void wc.insertCSS(playerTheme).catch(() => {});
    }
  });
  wc.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if (input.control && input.shift && input.key.toLowerCase() === 'p' && isVideoPage(wc.getURL())) {
      event.preventDefault();
      void requestPictureInPicture().catch(error => {
        if (win && !win.isDestroyed()) win.webContents.send('desk:pip-error', error.message);
      });
      return;
    }
    if ((input.control || input.meta) && input.key.toLowerCase() === 'l') {
      event.preventDefault(); setPanel('browse'); win.webContents.send('desk:focus-search');
    } else if ((input.control || input.meta) && input.key.toLowerCase() === 'r') {
      event.preventDefault(); wc.reload();
    }
  });
  win.on('resize', layout);
  win.on('enter-full-screen', layout);
  win.on('leave-full-screen', layout);
  win.on('closed', () => { if (!wc.isDestroyed()) wc.close(); win = null; view = null; });
  layout();
  await win.loadFile(shellFile);
  publish();
  // Keep the official page alive for the shared login session while the catalog is shown.
  void wc.loadURL(HOME).catch(() => {});
  void checkAuth();
}

function trusted(event) {
  return win && event.sender === win.webContents && event.senderFrame?.url === shellUrl;
}
ipcMain.handle('desk:action', async (event, action, arg) => {
  if (!trusted(event)) throw new Error('Untrusted sender');
  if (!authReady && action !== 'state' && !(action === 'page' && arg === 'login')) {
    throw new Error('請先完成動畫瘋帳號登入。');
  }
  switch (action) {
    case 'state': break;
    case 'preferences': {
      if (arg?.key === 'languageChoice' && ['system', 'zh-Hant', 'en'].includes(arg.value))
        config.languageChoice = arg.value;
      else if (arg?.key === 'titleChoice' && ['system', 'original', 'en'].includes(arg.value))
        config.titleChoice = arg.value;
      else if (arg?.key === 'colorTheme' && ['ocean', 'violet', 'slate', 'heartbeat', 'sky'].includes(arg.value))
        config.colorTheme = arg.value;
      else if (arg?.key === 'glass' && typeof arg.value === 'boolean')
        config.glass = arg.value;
      else if (arg?.key === 'accentColor' && /^(#[0-9a-f]{6})?$/i.test(arg.value))
        config.accentColor = arg.value;
      else throw new Error('Invalid preference');
      i18n.setLanguage(uiLanguage());
      await saveConfig(); publish(); break;
    }
    case 'set-background': {
      const result = await dialog.showOpenDialog(win, { title: '選擇背景圖片', properties: ['openFile'],
        filters: [{ name: '圖片', extensions: ['jpg', 'jpeg', 'png', 'webp'] }] });
      if (result.canceled || !result.filePaths[0]) break;
      const file = result.filePaths[0], ext = path.extname(file).toLowerCase();
      const mime = ({ '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp' })[ext];
      const stat = await fs.stat(file);
      if (!mime || stat.size > 8 * 1024 * 1024) throw new Error('背景圖片請使用 JPG、PNG 或 WebP，且檔案需小於 8 MB。');
      config.customBackground = `data:${mime};base64,${(await fs.readFile(file)).toString('base64')}`;
      await saveConfig(); publish(); break;
    }
    case 'clear-background':
      config.customBackground = ''; await saveConfig(); publish(); break;
    case 'title-search': {
      const title = String(arg || '').trim().slice(0, 160);
      if (!title) return '';
      const response = await fetch('https://api.bgm.tv/v0/search/subjects', {
        method: 'POST', credentials: 'omit', signal: AbortSignal.timeout(12000),
        headers: { 'Content-Type': 'application/json', 'User-Agent': 'AnimeDesk/0.3 (https://github.com/Xinshino/Anime-Desk)' },
        body: JSON.stringify({ keyword: title, filter: { type: [2] }, limit: 8 })
      });
      if (!response.ok) throw new Error('Title lookup unavailable');
      const data = await response.json();
      return JSON.stringify({ data: (data.data || []).map(({ name, name_cn, infobox }) => ({ name, name_cn, infobox })) });
    }
    case 'panel': if (['browse', 'catalog', 'detail', 'plugins', 'account'].includes(arg)) setPanel(arg); break;
    case 'page':
      if (['home', 'list', 'collection', 'history'].includes(arg)) setPanel('catalog');
      else if (Object.hasOwn(PAGES, arg)) void navigate(PAGES[arg]);
      break;
    case 'catalog': {
      if (arg?.kind === 'home') return await scrape(HOME, 'cards');
      if (arg?.kind === 'schedule') return await scrape(HOME, 'schedule');
      if (arg?.kind === 'list') return await scrape(HOME + 'animeList.php', 'cards');
      if (arg?.kind === 'collection') return await scrape(PAGES.collection, 'cards');
      if (arg?.kind === 'history') return await loadViewingHistory();
      if (arg?.kind === 'search') {
        const keyword = String(arg.keyword || '').trim().slice(0, 150);
        return await scrape(HOME + 'search.php?keyword=' + encodeURIComponent(keyword), 'cards');
      }
      throw new Error('未知的動畫清單');
    }
    case 'history-cover': return await historyCover(arg);
    case 'detail': {
      const url = catalogUrl(arg);
      if (!url) throw new Error('無效的動畫網址');
      const detail = await scrape(url, 'detail');
      setPanel('detail');
      return detail;
    }
    case 'play': {
      const url = catalogUrl(arg);
      if (!url || !isVideoPage(url)) throw new Error('無效的播放網址');
      void navigate(url); break;
    }
    case 'pip': {
      await requestPictureInPicture(); break;
    }
    case 'official-page':
      if (['collection', 'history'].includes(arg)) void navigate(PAGES[arg]);
      break;
    case 'back': if (view.webContents.navigationHistory.canGoBack()) view.webContents.navigationHistory.goBack(); break;
    case 'forward': if (view.webContents.navigationHistory.canGoForward()) view.webContents.navigationHistory.goForward(); break;
    case 'reload': view.webContents.reload(); break;
    case 'search': break;
    case 'check': await checkMembership(); break;
    case 'external': {
      const links = { home: HOME, plus: 'https://xu3u04u48.github.io/Anime_Crazy_Dot_Plus/',
        cover: 'https://github.com/BoringMan314/bm-ani-gamer-cover-image-fix',
        'timeline-preview': 'https://chromewebstore.google.com/detail/動畫瘋時間軸預覽/ocncnajfommnnakblkfopdiegajjnnhn',
        login: PAGES.login };
      if (Object.hasOwn(links, arg)) await openExternal(links[arg]);
      break;
    }
    case 'cover':
      config.cover = !!arg; await saveConfig(); await reloadPlugins(); break;
    case 'theme':
      config.theme = !!arg; await saveConfig();
      if (view && isOfficial(currentUrl)) view.webContents.reload();
      break;
    case 'import-extension': {
      const result = await dialog.showOpenDialog(win, { title: '選擇已解壓縮的 Chrome 插件資料夾', properties: ['openDirectory'] });
      if (result.canceled) break;
      const src = result.filePaths[0];
      const manifest = JSON.parse(await fs.readFile(path.join(src, 'manifest.json'), 'utf8'));
      if (![2, 3].includes(manifest.manifest_version) || !manifest.name) throw new Error('無效的 Chrome 插件');
      const id = randomUUID();
      await fs.cp(src, path.join(pluginDir, id), { recursive: true, dereference: false });
      config.plugins.push({ id, name: String(manifest.name).slice(0, 100), enabled: true });
      await saveConfig(); await reloadPlugins(); break;
    }
    case 'import-extension-zip': {
      const result = await dialog.showOpenDialog(win, { title: '選擇 Chrome 插件 ZIP', properties: ['openFile'],
        filters: [{ name: 'ZIP', extensions: ['zip'] }] });
      if (result.canceled) break;
      const id = randomUUID();
      const destination = path.join(pluginDir, id);
      try {
        const manifestPath = await extractExtensionArchive(result.filePaths[0], destination);
        const manifest = JSON.parse(await fs.readFile(manifestPath, 'utf8'));
        if (![2, 3].includes(manifest.manifest_version) || !manifest.name) throw new Error('無效的 Chrome 插件');
        config.plugins.push({ id, name: String(manifest.name).slice(0, 100), enabled: true });
        await saveConfig(); await reloadPlugins();
      } catch (error) {
        await fs.rm(destination, { recursive: true, force: true });
        throw error;
      }
      break;
    }
    case 'import-plus': {
      const result = await dialog.showOpenDialog(win, { title: '選擇動畫瘋·Plus 使用者腳本', properties: ['openFile'],
        filters: [{ name: 'JavaScript', extensions: ['js'] }] });
      if (result.canceled) break;
      const source = await fs.readFile(result.filePaths[0], 'utf8');
      const info = parseUserscript(source);
      await fs.writeFile(path.join(pluginDir, 'plus.user.js'), source);
      config.plus = { ...info, enabled: true, source: 'imported' };
      await saveConfig(); await reloadPlugins(); break;
    }
    case 'toggle-plugin': {
      const p = config.plugins.find(p => p.id === arg);
      if (p) { p.enabled = !p.enabled; await saveConfig(); await reloadPlugins(); }
      break;
    }
    case 'toggle-plus':
      if (config.plus) { config.plus.enabled = !config.plus.enabled; await saveConfig(); await reloadPlugins(); }
      break;
    case 'restore-plus': {
      const source = await fs.readFile(path.join(__dirname, '..', 'assets', 'plus', 'plus.user.js'), 'utf8');
      config.plus = { ...parseUserscript(source), enabled: true, source: 'bundled' };
      await saveConfig(); await reloadPlugins(); break;
    }
    case 'use-chrome-plus':
      config.plus = { name: '動畫瘋·Plus', version: '3.20.0', enabled: true, source: 'chrome' };
      await saveConfig(); await reloadPlugins(); break;
    case 'plus-settings': {
      if (!plusExtensionId) throw new Error('Chrome 版尚未載入');
      const settings = new BrowserWindow({ width: 470, height: 720, title: '動畫瘋·Plus 設定',
        autoHideMenuBar: true, parent: win, webPreferences: {
          session: siteSession, sandbox: true, contextIsolation: true, nodeIntegration: false
        } });
      await settings.loadURL('chrome-extension://' + plusExtensionId + '/pages/popup.html');
      break;
    }
    case 'plugin-settings': {
      const p = config.plugins.find(item => item.id === arg);
      const extensionId = extensionRuntimeIds.get(arg);
      if (!p || !extensionId) throw new Error('請先啟用插件，再開啟設定。');
      const manifest = JSON.parse(await fs.readFile(path.join(pluginDir, p.id, 'manifest.json'), 'utf8'));
      const popup = manifest.action?.default_popup || manifest.browser_action?.default_popup;
      if (!popup || path.isAbsolute(popup) || popup.split(/[\\/]/).includes('..')) throw new Error('此插件沒有可開啟的設定頁。');
      const settings = new BrowserWindow({ width: 470, height: 720, title: p.name + ' 設定',
        autoHideMenuBar: true, parent: win, webPreferences: {
          session: siteSession, sandbox: true, contextIsolation: true, nodeIntegration: false
        } });
      await settings.loadURL('chrome-extension://' + extensionId + '/' + popup.replace(/\\/g, '/'));
      break;
    }
    case 'remove-plugin': {
      const p = config.plugins.find(p => p.id === arg);
      if (p) {
        config.plugins = config.plugins.filter(x => x.id !== arg);
        await saveConfig(); await reloadPlugins();
        await fs.rm(path.join(pluginDir, p.id), { recursive: true, force: true });
      }
      break;
    }
    case 'remove-plus':
      config.plus = null; await saveConfig(); await reloadPlugins();
      await fs.rm(path.join(pluginDir, 'plus.user.js'), { force: true }); break;
    default: throw new Error('Unknown action');
  }
  return snapshot();
});

app.whenReady().then(async () => {
  const data = app.getPath('userData');
  pluginDir = path.join(data, 'plugins');
  configFile = path.join(data, 'settings.json');
  progressFile = path.join(data, 'history-progress.json');
  try {
    const saved = JSON.parse(await fs.readFile(progressFile, 'utf8'));
    for (const [key, value] of Object.entries(saved)) {
      if (/^[a-z][a-z0-9]{1,11}:\d+$/i.test(key) && validProgress(value)) progress[key] = validProgress(value);
    }
  } catch {}
  await fs.mkdir(pluginDir, { recursive: true });
  try { config = JSON.parse(await fs.readFile(configFile, 'utf8')); }
  catch { config = { cover: true, plugins: [], plus: null }; }
  i18n.setLanguage(uiLanguage());
  if (!Array.isArray(config.plugins)) config.plugins = [];
  if (!await acceptDisclaimer()) { app.quit(); return; }
  // Add the supplied script to existing installations once, preserving later choices.
  if (!config.plusInitialized) {
    const source = await fs.readFile(path.join(__dirname, '..', 'assets', 'plus', 'plus.user.js'), 'utf8');
    config.plus = { ...parseUserscript(source), enabled: config.plus?.enabled !== false, source: 'bundled' };
    config.plusInitialized = true;
    await saveConfig();
  }
  // Prefer the supplied Chrome package on the first upgrade. Keep the user's
  // existing enabled/disabled choice and retain the old script as a fallback.
  if (!config.plusChromeInitialized) {
    config.plus = { name: '動畫瘋·Plus', version: '3.20.0',
      enabled: config.plus?.enabled !== false, source: 'chrome' };
    config.plusChromeInitialized = true;
    await saveConfig();
  }
  playerTheme = await fs.readFile(path.join(__dirname, 'player-theme.css'), 'utf8');
  siteSession = session.fromPartition('persist:bahamut');
  siteSession.setPermissionRequestHandler((wc, permission, callback, details) => {
    const origin = details.requestingUrl || wc.getURL();
    callback(isOfficial(origin) && permission === 'fullscreen');
  });
  siteSession.setPermissionCheckHandler((_wc, permission, origin) => isOfficial(origin) && permission === 'fullscreen');
  await installEnabled();
  await createWindow();
  const timer = setInterval(() => void refreshProfile(), 5000);
  timer.unref();
  const authTimer = setInterval(() => void checkAuth(), 30000);
  authTimer.unref();
  const playbackTimer = setInterval(() => void samplePlayback(), 5000);
  playbackTimer.unref();
  siteSession.cookies.on('changed', (_event, cookie, _cause, removed) => {
    if (cookie.name !== 'BAHAID' || !cookie.domain.endsWith('gamer.com.tw')) return;
    setTimeout(() => void checkAuth(), 1000);
    if (removed) { profile = { state: 'guest' }; membership = 'unknown'; membershipMessage = ''; publish(); }
    if (!removed && view && !view.webContents.getURL().startsWith(HOME)) {
      setTimeout(() => { if (view) void navigate(HOME); }, 1000);
    }
  });
}).catch(e => { dialog.showErrorBox('啟動失敗', e.message); app.quit(); });
app.on('window-all-closed', () => app.quit());
