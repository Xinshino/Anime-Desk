const { app, BrowserWindow } = require('electron');
const path = require('node:path');
const assert = require('node:assert/strict');
const timer = setTimeout(() => app.exit(1), 15000);
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false });
  await win.loadFile(path.join(__dirname, '..', 'app', 'shell.html'));
  const result = await win.webContents.executeJavaScript(`(async () => {
    let requests = 0;
    window.desk = { action: async name => {
      if (name !== 'history-cover') return null;
      requests++;
      return { image: 'data:image/svg+xml,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" width="20" height="30"/>'), duration: 1400 };
    } };
    const panel = document.getElementById('catalog-panel');
    panel.hidden = false;
    const grid = document.getElementById('catalog-grid');
    grid.replaceChildren();
    renderHistory([{ title: '測試 [2]', url: 'https://ani.gamer.com.tw/animeVideo.php?sn=123', checkpoint: { position: 800 } }], grid);
    for (let i = 0; i < 60; i++) {
      if (requests && !grid.querySelector('img').hidden) break;
      await new Promise(resolve => setTimeout(resolve, 50));
    }
    return { requests, loaded: !grid.querySelector('img').hidden,
      remaining: grid.querySelector('.history-play small').textContent,
      zero: remainingLabel({ current: 1400, duration: 1400 }),
      complete: remainingLabel(null, { complete: true }) };
  })()`, true);
  assert.equal(result.requests, 1);
  assert.equal(result.loaded, true);
  assert.equal(result.remaining, '約剩餘 10:00');
  assert.equal(result.zero, '已看完');
  assert.equal(result.complete, '已看完');
  console.log('History cover visibility test passed');
  clearTimeout(timer);
  app.exit(0);
}).catch(error => { console.error(error); clearTimeout(timer); app.exit(1); });
