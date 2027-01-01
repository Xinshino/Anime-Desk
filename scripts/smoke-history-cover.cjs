const { app, BrowserWindow, session } = require('electron');
const path = require('node:path');
const assert = require('node:assert/strict');
const { parseCatalogDocument } = require('../app/catalog-parser');
const timer = setTimeout(() => app.exit(1), 30000);
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false });
  await win.loadFile(path.join(__dirname, '..', 'app', 'shell.html'));
  const url = 'https://ani.gamer.com.tw/animeVideo.php?sn=53567';
  const response = await session.defaultSession.fetch(url);
  assert.equal(response.ok, true);
  const html = await response.text();
  const cover = await win.webContents.executeJavaScript(
    '(' + parseCatalogDocument.toString() + ')(' + JSON.stringify(html) + ',' + JSON.stringify(url) + ',"cover")'
  );
  assert.match(cover, /^https:\/\/.*\.bahamut\.com\.tw\//);
  const size = await win.webContents.executeJavaScript(`new Promise(resolve => {
    const image = new Image();
    image.onload = () => resolve([image.naturalWidth, image.naturalHeight]);
    image.onerror = () => resolve([0, 0]);
    image.src = ${JSON.stringify(cover)};
  })`);
  assert.ok(size[0] > 0 && size[1] > 0, 'Cover failed to load');
  console.log('Official cover loaded:', size.join('x'));
  clearTimeout(timer);
  app.exit(0);
}).catch(error => { console.error(error); clearTimeout(timer); app.exit(1); });
