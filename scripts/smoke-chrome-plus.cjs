const { app, BrowserWindow, session } = require('electron');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const timer = setTimeout(() => { console.error('Extension smoke test timed out'); app.exit(1); }, 60000);
app.whenReady().then(async () => {
  const dir = path.join(__dirname, '..', 'assets', 'plus-chrome');
  const ses = session.fromPartition('persist:plus-smoke-' + Date.now());
  console.log('Chromium:', process.versions.chrome, 'Electron:', process.versions.electron);
  let ext;
  try {
    ext = await ses.extensions.loadExtension(dir);
    console.log('Extension loaded:', ext.name, ext.version);
  } catch (e) {
    console.error('Extension load failed:', e.message);
    clearTimeout(timer); app.exit(1); return;
  }
  const win = new BrowserWindow({ show: false, webPreferences: {
    session: ses, sandbox: true, contextIsolation: true, nodeIntegration: false
  } });
  win.webContents.on('console-message', (_event, details) => {
    if (details.level === 'error' && /extension|chrome-extension|uncaught/i.test(details.message)) {
      console.log('Page extension error:', details.message.slice(0, 300));
    }
  });
  await win.loadURL('https://ani.gamer.com.tw/animeVideo.php?sn=53567');
  await new Promise(resolve => setTimeout(resolve, 5000));
  const result = await win.webContents.executeJavaScript(`(() => {
    const tab = [...document.querySelectorAll('.sub_top a, .sub_top button, .sub_top div')]
      .find(el => el.textContent.trim() === '動畫瘋·Plus');
    const target = [...(tab?.querySelectorAll('*') || [])].reverse()
      .find(el => el.textContent.trim() === '動畫瘋·Plus') || tab;
    if (target) target.click();
    return {
    plusElements: document.querySelectorAll('[id*="plus" i], [class*="plus" i]').length,
    plusText: document.body.innerText.includes('動畫瘋·Plus'),
    tabFound: !!tab,
    tabClass: tab?.className || '',
    tabMarkup: tab?.outerHTML.slice(0, 500),
    panelText: document.querySelector('.ani-tab-content')?.innerText.slice(0, 160),
    tabs: document.querySelector('.sub_top')?.textContent.trim().slice(0, 100),
    scriptMarkers: [...document.scripts].filter(s => s.src.includes('chrome-extension://')).length
  }})()`);
  console.log('Playback page markers:', JSON.stringify(result));
  await new Promise(resolve => setTimeout(resolve, 1000));
  const panel = await win.webContents.executeJavaScript(`({
    activeTab: document.querySelector('.sub_top .is-active')?.textContent.trim(),
    panelText: document.querySelector('.ani-tab-content')?.innerText.slice(0, 200)
  })`);
  console.log('After opening Plus tab:', JSON.stringify(panel));
  const popup = new BrowserWindow({ show: false, webPreferences: { session: ses, sandbox: true } });
  await popup.loadURL('chrome-extension://' + ext.id + '/pages/popup.html');
  await new Promise(resolve => setTimeout(resolve, 1000));
  const popupInfo = await popup.webContents.executeJavaScript(
    '({title:document.title, text:document.body.innerText.slice(0, 100)})'
  );
  console.log('Settings page:', JSON.stringify(popupInfo));
  clearTimeout(timer);
  app.exit(result.tabFound && result.plusText && panel.panelText?.includes('3.20.0') ? 0 : 1);
}).catch(e => { console.error(e.message); clearTimeout(timer); app.exit(1); });
