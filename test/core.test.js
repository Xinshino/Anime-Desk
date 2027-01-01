const test = require('node:test');
const assert = require('node:assert/strict');
const { isOfficial, safeAvatar, parseProfile, classifyMembership, parseUserscript, isVideoPage } = require('../app/core');

test('official URLs require HTTPS and a genuine domain', () => {
  assert.equal(isOfficial('https://ani.gamer.com.tw/'), true);
  assert.equal(isOfficial('https://gamer.com.tw.evil.test/'), false);
  assert.equal(isOfficial('http://ani.gamer.com.tw/'), false);
  assert.equal(isOfficial('https://user@ani.gamer.com.tw/'), false);
});
test('profile validation and avatar filtering', () => {
  assert.equal(parseProfile(null).state, 'unknown');
  assert.equal(parseProfile({ state: 'ready', loggedIn: false }).state, 'guest');
  assert.equal(parseProfile({ state: 'ready', loggedIn: true, id: 'abc', name: '勇者', avatar: 'https://evil.test/a' }).avatar, '');
  assert.equal(safeAvatar('https://avatar2.bahamut.com.tw/a'), 'https://avatar2.bahamut.com.tw/a');
});
test('membership avoids interpreting promotional text as a subscription', () => {
  assert.equal(classifyMembership('付費會員享有 1080p'), 'unknown');
  assert.equal(classifyMembership('目前為付費會員'), 'paid');
  assert.equal(classifyMembership('付費方案已到期'), 'free');
});
test('Plus script metadata and page restrictions', () => {
  const source = [
    '// ==UserScript==', '// @name 動畫瘋·Plus',
    '// @match *://ani.gamer.com.tw/animeVideo.php?sn=*',
    '// @grant GM_getValue', '// @grant GM_setValue', '// ==/UserScript=='
  ].join('\n');
  assert.equal(parseUserscript(source).name, '動畫瘋·Plus');
  assert.throws(() => parseUserscript(source.replace('GM_getValue', 'GM_xmlhttpRequest')));
  assert.equal(isVideoPage('https://ani.gamer.com.tw/animeVideo.php?sn=123'), true);
  assert.equal(isVideoPage('https://ani.gamer.com.tw.evil.test/animeVideo.php?sn=123'), false);
});
