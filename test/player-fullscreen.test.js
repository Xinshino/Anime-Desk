const test = require('node:test');
const assert = require('node:assert/strict');
const { EventEmitter } = require('node:events');
const { managePlayerFullscreen } = require('../app/player-fullscreen');

function setup(initial = false) {
  const win = new EventEmitter();
  let full = initial;
  const changes = [];
  win.isDestroyed = () => false;
  win.isFullScreen = () => full;
  win.setFullScreen = value => { full = value; };
  const contents = new EventEmitter();
  contents.isDestroyed = () => false;
  contents.executeJavaScript = async () => {};
  const player = managePlayerFullscreen(win, contents, () => changes.push(player.isActive()));
  return { win, contents, player, changes };
}

test('player fullscreen hides the header and restores the window', () => {
  const { win, contents, player, changes } = setup();
  contents.emit('enter-html-full-screen');
  assert.equal(player.isActive(), true);
  assert.equal(win.isFullScreen(), true);
  contents.emit('leave-html-full-screen');
  assert.equal(player.isActive(), false);
  assert.equal(win.isFullScreen(), false);
  assert.deepEqual(changes, [true, false]);
});

test('leaving the player preserves an already fullscreen window', () => {
  const { win, contents, player } = setup(true);
  contents.emit('enter-html-full-screen');
  player.exit();
  assert.equal(win.isFullScreen(), true);
  assert.equal(player.isActive(), false);
});

test('navigation and native exit clear player fullscreen', () => {
  const { win, contents, player } = setup();
  contents.emit('enter-html-full-screen');
  contents.emit('did-start-navigation', {}, 'https://example.com', false, true);
  assert.equal(player.isActive(), false);
  contents.emit('enter-html-full-screen');
  win.setFullScreen(false);
  win.emit('leave-full-screen');
  assert.equal(player.isActive(), false);
});
