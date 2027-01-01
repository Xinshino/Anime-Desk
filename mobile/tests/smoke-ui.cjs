const { app, BrowserWindow } = require('electron');
const path = require('node:path');
const assert = require('node:assert/strict');
const timer = setTimeout(() => app.exit(1), 15000);
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 390, height: 800, webPreferences: {
    preload: path.join(__dirname, 'mock-preload.cjs'), sandbox: true, contextIsolation: true
  } });
  await win.loadFile(path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'index.html'));
  const result = await win.webContents.executeJavaScript(`(async () => {
    const parsed = parseCards("<a class='anime-card-block' href='/animeVideo.php?sn=42'><img class='anime-clock-img' alt='clock_img' src='https://i2.bahamut.com.tw/clock.svg'><div class='anime-blocker'><img data-src='https://p2.bahamut.com.tw/cover.JPG' alt='正確名稱'></div><p class='anime-name'>正確名稱</p></a>", 'home');
    if (parsed[0]?.title !== '正確名稱' || !parsed[0]?.image.endsWith('/cover.JPG')) throw Error('首頁標題解析失敗');
    const fallback = historyFromApi({history:[{animeSn:10,videoSn:123,episode:2,history:[{videoSn:122}]}]});
    if (fallback.length !== 2 || fallback[0].episode !== '第 2 集') throw Error('紀錄 API 解析失敗');
    window.IntersectionObserver = class {
      constructor(callback) { this.callback = callback; }
      observe(target) { setTimeout(() => this.callback([{ target, isIntersecting: true }]), 0); }
      unobserve() {}
      disconnect() {}
    };
    await show('history');
    if (!document.querySelector('.card')) throw Error('紀錄未立即顯示');
    for (let i = 0; i < 60; i++) {
      if (document.querySelector('.card small:nth-of-type(2)')?.textContent.includes('約剩餘')) break;
      await new Promise(r => setTimeout(r, 50));
    }
    const card = document.querySelector('.card');
    return { tabs: document.querySelectorAll('nav button').length,
      cards: document.querySelectorAll('.card').length,
      text: card?.textContent || '', others: card?.querySelectorAll('details button').length };
  })()`);
  assert.equal(result.tabs, 5);
  assert.equal(result.cards, 1);
  assert.equal(result.others, 1);
  assert.match(result.text, /約剩餘 9:40/);
  console.log('Mobile UI smoke test passed');
  clearTimeout(timer); app.exit(0);
}).catch(error => { console.error(error); clearTimeout(timer); app.exit(1); });
