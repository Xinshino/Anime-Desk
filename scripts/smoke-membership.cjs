const { app, BrowserWindow } = require('electron');
const { parseVipResponse, querySiteMembership } = require('../app/membership');
const timer = setTimeout(() => app.exit(1), 45000);
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false, webPreferences: {
    partition: 'membership-smoke', sandbox: true, contextIsolation: true
  } });
  await win.loadURL('https://ani.gamer.com.tw/');
  const result = await win.webContents.executeJavaScript(
    '(' + querySiteMembership.toString() + ')(' + parseVipResponse.toString() + ')'
  );
  console.log('Membership response flags:', JSON.stringify(result));
  clearTimeout(timer);
  app.exit(result.kind === 'ok' ? 0 : 1);
}).catch(e => { console.error(e.message); clearTimeout(timer); app.exit(1); });
