const { contextBridge, webFrame } = require('electron');
const history = `<a data-gtm="觀看紀錄卡片" href="/animeVideo.php?sn=123"><div class="history-list-anime-title">測試動畫 [2]</div><div class="date">昨天</div></a>
  <a data-gtm="觀看紀錄卡片" href="/animeVideo.php?sn=122"><div class="history-list-anime-title">測試動畫 [1]</div><div class="date">前天</div></a>`;
contextBridge.exposeInMainWorld('Desk', {
  request(id, kind) {
    const body = kind === 'history' ? history : kind === 'checkpoints'
      ? JSON.stringify({ data: { totalPage: 1, history: [{ videoSn: 123, breakPoint: { breakPoint: 800 } }] } })
      : kind === 'info' ? '<script type="application/ld+json">{"@type":"VideoObject","duration":"PT23M"}</script>'
      : '';
    setTimeout(() => webFrame.executeJavaScript('window.receiveChunk(' + id + ',' + JSON.stringify(body) + ',true,"")'), kind === 'checkpoints' ? 250 : 0);
  },
  getAccount() {
    setTimeout(() => webFrame.executeJavaScript('window.setAccount({id:"testuser",name:"測試"});window.setPlus(false);window.setDesktop(true);window.setViewingAids(true,true)'), 0);
  },
  open() {}, setPlus() {}, setDesktop() {}, setViewingAid() {}
});
