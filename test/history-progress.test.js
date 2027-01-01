const test = require('node:test');
const assert = require('node:assert/strict');
const { progressKey, validProgress, historyCheckpoints } = require('../app/history-progress');

test('progress is scoped to the account and episode', () => {
  const url = 'https://ani.gamer.com.tw/animeVideo.php?sn=123';
  assert.equal(progressKey('WhatTw', url), 'whattw:123');
  assert.notEqual(progressKey('OtherUser', url), progressKey('WhatTw', url));
  assert.equal(progressKey('WhatTw', 'https://example.com/animeVideo.php?sn=123'), '');
  assert.equal(progressKey('', url), '');
});

test('only finite video times are retained', () => {
  assert.deepEqual(validProgress({ current: 42, duration: 1400 }), { current: 42, duration: 1400 });
  assert.equal(validProgress({ current: 10, duration: Infinity }), null);
  assert.equal(validProgress({ current: 1500, duration: 1400 }), null);
  assert.equal(validProgress({ current: -1, duration: 1400 }), null);
  assert.deepEqual(validProgress({ current: 1400.5, duration: 1400 }), { current: 1400, duration: 1400 });
});

test('history checkpoints stay attached to the identified video', () => {
  const points = historyCheckpoints({ history: [
    { videoSn: 123, breakPoint: { breakPoint: 800 }, history: [
      { videoSn: 122 }, { videoSn: 121, breakPoint: { breakPoint: -1 } }
    ] },
    { videoSn: 124, breakPoint: {} }
  ] });
  assert.deepEqual(points[123], { position: 800, complete: false });
  assert.deepEqual(points[121], { position: -1, complete: true });
  assert.equal(points[122], undefined);
  assert.equal(points[124], undefined);
});
