const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const i18n = require('../app/i18n');
const titles = require('../app/titles');

test('system language and overrides', () => {
  assert.equal(i18n.resolve('system', ['zh-TW']), 'zh-Hant');
  assert.equal(i18n.resolve('system', ['zh-Hans-CN']), 'zh-Hant');
  assert.equal(i18n.resolve('system', ['ja-JP']), 'en');
  assert.equal(i18n.resolve('system', ['yue-Hant-HK']), 'zh-Hant');
  assert.equal(i18n.resolve('en', ['zh-TW']), 'en');
  assert.equal(i18n.resolve('zh-Hant', ['en-US']), 'zh-Hant');
  assert.equal(i18n.englishTitles('system', 'en'), true);
  assert.equal(i18n.englishTitles('original', 'en'), false);
});
test('English labels and dynamic history labels', () => {
  assert.equal(i18n.t('首頁', 'en'), 'Home');
  assert.equal(i18n.t('第 2 集', 'en'), 'Episode 2');
  assert.equal(i18n.t('其他集數（3）', 'en'), 'Other episodes (3)');
  assert.equal(i18n.t('鏈鋸人', 'en'), '鏈鋸人');
});
test('only exact title matches are translated', () => {
  const data = [{name:'チェンソーマン', name_cn:'链锯人',
    infobox:[{key:'别名', value:[{v:'Chainsaw Man'}, {v:'鏈鋸人'}]}]}];
  assert.equal(titles.selectTitle('鏈鋸人', data), 'Chainsaw Man');
  assert.equal(titles.selectTitle('鏈鋸人 第二季', data), '');
});
test('Android uses the same localization code', () => {
  for (const file of ['i18n.js', 'titles.js']) {
    assert.equal(fs.readFileSync('app/' + file, 'utf8'),
      fs.readFileSync('mobile/app/src/main/assets/' + file, 'utf8'));
  }
});
