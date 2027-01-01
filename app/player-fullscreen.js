// Synchronize the embedded player's fullscreen with the desktop window.
function managePlayerFullscreen(win, contents, onChange) {
  let active = false;
  let restoreWindowed = false;

  function finish() {
    if (!active) return;
    active = false;
    const restore = restoreWindowed;
    restoreWindowed = false;
    onChange();
    if (restore && !win.isDestroyed()) win.setFullScreen(false);
  }
  function exit() {
    if (!active) return;
    if (!contents.isDestroyed()) {
      void contents.executeJavaScript('document.fullscreenElement && document.exitFullscreen()').catch(() => {});
    }
    finish();
  }
  contents.on('enter-html-full-screen', () => {
    if (active || win.isDestroyed()) return;
    active = true;
    restoreWindowed = !win.isFullScreen();
    onChange();
    if (restoreWindowed) win.setFullScreen(true);
  });
  contents.on('leave-html-full-screen', finish);
  contents.on('did-start-navigation', (_event, _url, inPlace, mainFrame) => {
    if (mainFrame && !inPlace) finish();
  });
  win.on('leave-full-screen', () => {
    if (active) exit();
  });
  return { isActive: () => active, exit };
}

module.exports = { managePlayerFullscreen };
