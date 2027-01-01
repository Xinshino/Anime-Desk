const { app, BrowserWindow } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const timer = setTimeout(() => app.exit(1), 15000);
app.whenReady().then(async () => {
  const win = new BrowserWindow({ show: false });
  await win.loadURL('data:text/html,<div class="video-js"><video></video></div>');
  const script = fs.readFileSync(path.join(__dirname, '..', 'app', 'src', 'main', 'assets', 'player-gestures.js'), 'utf8');
  await win.webContents.executeJavaScript(script);
  const result = await win.webContents.executeJavaScript(`(() => {
    const video = document.querySelector('video'), player = video.parentElement;
    Object.defineProperty(video, 'duration', { value: 1400 });
    Object.defineProperty(video, 'currentTime', { value: 5, writable: true });
    player.getBoundingClientRect = () => ({ left: 0, width: 400 });
    function tap(x) {
      for (const type of ['touchstart','touchend']) {
        const event = new Event(type, { bubbles:true, cancelable:true });
        Object.defineProperty(event, 'changedTouches', { value: [{ clientX:x, clientY:20 }] });
        video.dispatchEvent(event);
      }
    }
    tap(30); tap(30);
    const back = video.currentTime;
    tap(370); tap(370);
    const forward = video.currentTime;
    player.classList.add('vjs-ad-playing');
    tap(370); tap(370);
    return { back, forward, ad:video.currentTime };
  })()`);
  assert.deepEqual(result, { back:0, forward:10, ad:10 });
  console.log('Mobile gesture test passed');
  clearTimeout(timer); app.exit(0);
}).catch(error => { console.error(error); clearTimeout(timer); app.exit(1); });
