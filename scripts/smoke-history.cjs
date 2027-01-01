const { app, BrowserWindow } = require('electron');
const assert = require('node:assert/strict');
const { parseCatalogDocument } = require('../app/catalog-parser');

const timer = setTimeout(() => app.exit(1), 15000);
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true } });
  await win.loadURL('data:text/html,<title>History parser test</title>');
  const html = `<a class="history-anime-title" href="/animeRef.php?sn=3">作品</a>
    <a data-gtm="觀看紀錄卡片" href="/animeVideo.php?sn=123">
      <div class="history-list-anime-title">測試動畫 [2]</div><div class="date">2026/01/01</div>
      <div style="background-image: url(https://i2.bahamut.com.tw/test.jpg)"></div>
    </a>
    <a href="/animeVideo.php?sn=124"><div class="history-list-anime-title">測試動畫 [3]</div></a>
    <a href="/animeVideo.php?sn=123"><div class="history-list-anime-title">重複</div></a>
    <a href="https://example.com/animeVideo.php?sn=5"><div class="history-list-anime-title">外站</div></a>`;
  const cards = await win.webContents.executeJavaScript(
    '(' + parseCatalogDocument.toString() + ')(' + JSON.stringify(html) +
    ',"https://ani.gamer.com.tw/viewList.php","history")'
  );
  assert.equal(cards.length, 2);
  assert.equal(cards[0].title, '測試動畫 [2]');
  assert.equal(cards[0].date, '2026/01/01');
  assert.equal(cards[0].image, 'https://i2.bahamut.com.tw/test.jpg');
  assert.equal(cards[1].image, '');
  assert.equal(cards[1].url, 'https://ani.gamer.com.tw/animeVideo.php?sn=124');
  const cover = await win.webContents.executeJavaScript(
    '(' + parseCatalogDocument.toString() + ')(' +
    JSON.stringify('<div class="data-file"><img data-src="https://p2.bahamut.com.tw/B/ACG/c/22/0000152722.JPG"></div>') +
    ',"https://ani.gamer.com.tw/animeVideo.php?sn=123","cover")'
  );
  assert.equal(cover, 'https://p2.bahamut.com.tw/B/ACG/c/22/0000152722.JPG');
  console.log('History parser smoke test passed');
  clearTimeout(timer);
  app.exit(0);
}).catch(error => {
  console.error(error);
  clearTimeout(timer);
  app.exit(1);
});
