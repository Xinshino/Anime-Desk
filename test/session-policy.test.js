const test = require('node:test');
const assert = require('node:assert/strict');
const { CONSENT_VERSION, DISCLAIMER, classifySessionResponse } = require('../app/session-policy');

test('disclaimer covers the official service and Plus', () => {
  assert.ok(CONSENT_VERSION > 0);
  assert.match(DISCLAIMER, /動畫瘋/);
  assert.match(DISCLAIMER, /Plus/);
});

test('only explicit unauthenticated responses require login', () => {
  assert.equal(classifySessionResponse({ error: { code: 401, status: 'NO_LOGIN' } }), 'guest');
  assert.equal(classifySessionResponse({ data: { history: [] } }), 'authenticated');
  assert.equal(classifySessionResponse({ error: { code: 500 } }), 'unknown');
  assert.equal(classifySessionResponse(null), 'unknown');
  assert.equal(classifySessionResponse({}), 'unknown');
});
