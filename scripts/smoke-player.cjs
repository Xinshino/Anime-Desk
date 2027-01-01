// Run with: electron scripts/smoke-player.cjs
const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { parseUserscript } = require('../app/core');
const { buildPlusBootstrap } = require('../app/plus-runtime');
const root = path.join(__dirname, '..');
const timeout = setTimeout(() => { console.error('Smoke test timed out'); app.exit(1); }, 60000);
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, webPreferences: {
    partition: 'smoke-player', sandbox: true, contextIsolation: true, nodeIntegration: false
  } });
  await win.loadURL('https://ani.gamer.com.tw/animeVideo.php?sn=53567');
  await win.webContents.insertCSS(fs.readFileSync(path.join(root, 'app/player-theme.css'), 'utf8'));
  await new Promise(resolve => setTimeout(resolve, 4000));
  const source = fs.readFileSync(path.join(root, 'assets/plus/plus.user.js'), 'utf8');
  const info = parseUserscript(source);
  const resultPlus = await win.webContents.executeJavaScript(buildPlusBootstrap(source, info));
  console.log('Plus execution:', JSON.stringify(resultPlus));
  if (!resultPlus.ok) throw new Error(resultPlus.error);
  const result = await win.webContents.executeJavaScript(
    '({jquery:typeof window.jQuery, plus:!!document.querySelector("#setting-aniplus"), ' +
    'siteHeader:getComputedStyle(document.querySelector(".top_sky")).display, ' +
    'player:!!document.querySelector("#video-container")})'
  );
  const colors = await win.webContents.executeJavaScript(`(() => {
    const fixture = document.createElement('div');
    fixture.innerHTML = '<div class="season"><ul><li><a>1</a></li></ul></div>' +
      '<div class="R18"><div class="ncc-choosebar"><p>分級</p><div class="ncc-choose-btn"><button>同意</button></div></div></div>';
    document.body.append(fixture);
    const style = selector => {
      const s = getComputedStyle(fixture.querySelector(selector));
      return [s.backgroundColor, s.color];
    };
    const out = { episode: style('.season li'), rating: style('.ncc-choose-btn button') };
    fixture.remove();
    return out;
  })()`);
  console.log('Theme colors:', JSON.stringify(colors));
  console.log(JSON.stringify(result));
  clearTimeout(timeout);
  app.exit(result.plus && result.siteHeader === 'none' && result.player &&
    colors.episode[0] === 'rgb(34, 50, 72)' && colors.rating[0] === 'rgb(34, 50, 72)' ? 0 : 1);
}).catch(error => { console.error(error.message); clearTimeout(timeout); app.exit(1); });
