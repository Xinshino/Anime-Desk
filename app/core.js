const HOME = 'https://ani.gamer.com.tw/';
const PAGES = Object.freeze({
  home: HOME,
  list: HOME + 'animeList.php',
  collection: HOME + 'mygather.php',
  history: HOME + 'viewList.php',
  login: 'https://user.gamer.com.tw/login.php',
  payment: HOME + 'animePayed.php',
});

function isOfficial(value) {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && !u.username && !u.password &&
      ['gamer.com.tw', 'bahamut.com.tw'].some(d => u.hostname === d || u.hostname.endsWith('.' + d));
  } catch { return false; }
}

function safeAvatar(value) {
  try {
    const u = new URL(value);
    return u.protocol === 'https:' && u.hostname === 'avatar2.bahamut.com.tw' ? u.href : '';
  } catch { return ''; }
}

function parseProfile(raw) {
  if (!raw || raw.state !== 'ready') return { state: 'unknown' };
  if (!raw.loggedIn) return { state: 'guest' };
  if (!/^[a-z][a-z0-9]{1,11}$/i.test(raw.id || '')) return { state: 'unknown' };
  return {
    state: 'user', id: raw.id,
    name: String(raw.name || raw.id).slice(0, 80),
    avatar: safeAvatar(raw.avatar),
  };
}

// Only explicit account-specific statements count as evidence.
function classifyMembership(text) {
  const s = String(text || '').replace(/\s+/g, '');
  if (/(尚未|目前未|並未|未曾)(購買|訂閱|開通|持有)(任何)?(付費|會員|方案|服務)/.test(s) ||
      /(付費會員|付費方案|訂閱)(已到期|已失效|未開通)/.test(s)) return 'free';
  if (/(付費會員|付費方案|訂閱)(目前有效|有效至|有效期限至|到期日為)/.test(s) ||
      /(目前為|目前是|您是|您為)(付費會員)/.test(s)) return 'paid';
  return 'unknown';
}

function parseUserscript(source) {
  if (typeof source !== 'string' || source.length > 4 * 1024 * 1024) throw new Error('腳本大小不符限制');
  const block = source.match(/\/\/ ==UserScript==([\s\S]*?)\/\/ ==\/UserScript==/);
  if (!block) throw new Error('找不到 UserScript 標頭');
  const fields = {};
  for (const line of block[1].split(/\r?\n/)) {
    const m = line.match(/^\s*\/\/\s*@([\w-]+)\s+(.+?)\s*$/);
    if (m) (fields[m[1]] ||= []).push(m[2]);
  }
  if (!fields.name?.some(n => /動畫瘋.*Plus/i.test(n))) throw new Error('目前僅支援動畫瘋·Plus 使用者腳本');
  if (!fields.match?.some(m => /^\*:\/\/ani\.gamer\.com\.tw\/animeVideo\.php\?sn=\*$/.test(m) ||
      /^https:\/\/ani\.gamer\.com\.tw\/animeVideo\.php\?sn=\*$/.test(m))) {
    throw new Error('腳本必須限定動畫瘋播放頁');
  }
  if (fields.require || fields.resource || fields.connect) throw new Error('此版本不支援外部依賴或跨站請求');
  if ((fields.grant || []).some(g => !['GM_getValue', 'GM_setValue', 'GM_info', 'unsafeWindow', 'none'].includes(g))) {
    throw new Error('此腳本使用了尚未支援的權限');
  }
  return { name: fields.name[0], version: fields.version?.[0] || 'unknown' };
}

function isVideoPage(value) {
  try {
    const u = new URL(value);
    return u.origin === 'https://ani.gamer.com.tw' && u.pathname === '/animeVideo.php' && /^\d+$/.test(u.searchParams.get('sn') || '');
  } catch { return false; }
}

module.exports = { HOME, PAGES, isOfficial, safeAvatar, parseProfile, classifyMembership, parseUserscript, isVideoPage };
