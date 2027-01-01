const test = require('node:test');
const assert = require('node:assert/strict');
const vm = require('node:vm');
const { parseVipResponse, querySiteMembership } = require('../app/membership');

test('recognizes explicit flags in response envelopes', () => {
  assert.deepEqual(parseVipResponse({ data: { vip: 1, login: 1 } }), { kind: 'ok', vip: 1, login: 1 });
  assert.deepEqual(parseVipResponse({ vip: '0', login: '1' }), { kind: 'ok', vip: 0, login: 1 });
  assert.deepEqual(parseVipResponse({ data: { data: { vip: true } } }), { kind: 'ok', vip: 1, login: null });
  assert.equal(parseVipResponse({ error: { code: 1007 } }).kind, 'site-error');
  assert.equal(parseVipResponse({ vip: null }).kind, 'unrecognized');
});

test('refreshes a rejected device and returns only membership flags', async () => {
  const requests = [];
  const storage = new Map([['ANIME_deviceid', 'old']]);
  const context = {
    URL, URLSearchParams, AbortSignal,
    location: { origin: 'https://ani.gamer.com.tw', href: 'https://ani.gamer.com.tw/animeVideo.php?sn=123' },
    window: {}, document: {},
    localStorage: { getItem: k => storage.get(k), setItem: (k, v) => storage.set(k, v) },
    fetch: async url => {
      requests.push(url);
      const data = url.startsWith('/ajax/getdeviceid') ? { deviceid: 'new' }
        : url.includes('device=old') ? { error: { code: 1007 } }
        : { data: { vip: 1, login: 1, src: 'private-stream' } };
      return { ok: true, json: async () => data };
    }
  };
  const result = await vm.runInNewContext(
    '(' + querySiteMembership.toString() + ')(' + parseVipResponse.toString() + ')', context);
  assert.equal(result.kind, 'ok');
  assert.equal(result.vip, 1);
  assert.equal(result.login, 1);
  assert.equal(Object.keys(result).length, 3);
  assert.equal(storage.get('ANIME_deviceid'), 'new');
  assert.equal(requests.length, 3);
});
