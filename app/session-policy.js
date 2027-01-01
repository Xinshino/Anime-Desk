const CONSENT_VERSION = 1;
const DISCLAIMER_TITLE = '使用前請閱讀免責聲明';
const DISCLAIMER = [
  'Anime Desk 是獨立開發的非官方客戶端，與巴哈姆特及動畫瘋無隸屬、合作或背書關係。動畫瘋的商標、影音及圖片權利屬各權利人。',
  '動畫瘋·Plus 為第三方插件，權利屬原作者。其功能與相容性不受本專案保證，請自行確認使用與散布授權。',
  '登入與播放由官方網站提供。使用時請遵守網站服務條款及所在地法律。軟體依現況提供，此聲明無法免除依法應負的責任。'
].join('\n\n');

// Only an explicit server response establishes that a session has expired.
function classifySessionResponse(body) {
  if (body?.error?.status === 'NO_LOGIN' || body?.error?.code === 401) return 'guest';
  if (!body?.error && Array.isArray(body?.data?.history)) return 'authenticated';
  return 'unknown';
}
module.exports = { CONSENT_VERSION, DISCLAIMER_TITLE, DISCLAIMER, classifySessionResponse };
