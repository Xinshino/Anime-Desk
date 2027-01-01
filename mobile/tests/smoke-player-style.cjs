const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const timer = setTimeout(() => app.exit(1), 15000);
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, width: 360, height: 700 });
  const html = `<style>
    .player .sub_top,.player .ani-setting-section{background:white;color:#222}
    .player .sub_top .ani-tabs-link{background:white;color:#ddd}
    .ncc-choose-btn button{width:40px;height:20px}
    .R18{width:100%;height:220px;background:black}
  </style><section class="player">
    <div class="R18"><div class="video-cover-ncc"><div class="ncc-choosearea">
      <img width="80" height="80"><div class="ncc-choosebar">
      <p>未滿 6 歲之兒童不宜觀賞，6 歲以上未滿 12 歲之兒童需陪伴觀賞。</p>
      <div class="ncc-choose-btn"><button class="choose-btn-agree">同意</button><button>不同意</button></div>
      </div></div></div></div>
    <div class="sub_top"><div class="ani-tabs__item"><div class="ani-tabs-link">彈幕列表</div></div>
      <div class="ani-tabs__item"><div class="plus_ani-tabs-link">動畫瘋·Plus</div></div></div>
    <div class="ani-tab-content"><div id="ani-tab-content"><div class="ani-setting-section">
      <span class="ani-setting-label__mian">自動切換至下一集</span></div></div></div>
    </section>`;
  await win.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(html));
  const css = fs.readFileSync(path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'player-mobile.css'), 'utf8');
  await win.webContents.insertCSS(css);
  const result = await win.webContents.executeJavaScript(`({
    tab: getComputedStyle(document.querySelector('.sub_top')).backgroundColor,
    text: getComputedStyle(document.querySelector('.ani-setting-label__mian')).color,
    buttons: [...document.querySelectorAll('.ncc-choose-btn button')].map(b => ({
      width: b.clientWidth, scroll: b.scrollWidth, whiteSpace: getComputedStyle(b).whiteSpace
    }))
  })`);
  assert.equal(result.tab, 'rgb(24, 36, 56)');
  assert.equal(result.text, 'rgb(232, 239, 251)');
  for (const button of result.buttons) {
    assert.ok(button.width >= 60 && button.scroll <= button.width);
    assert.equal(button.whiteSpace, 'nowrap');
  }
  console.log('Mobile player style test passed');
  clearTimeout(timer); app.exit(0);
}).catch(error => { console.error(error); clearTimeout(timer); app.exit(1); });
