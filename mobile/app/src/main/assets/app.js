const $ = id => document.getElementById(id);
let preferences = JSON.parse(Desk.getPreferences());
DeskI18n.setLanguage(preferences.uiLanguage);
DeskI18n.observe();
DeskTitles.configure(DeskI18n.englishTitles(preferences.titleChoice, preferences.uiLanguage));
const titleRequest = title => request('title-search', title);
const pending = new Map();
let sequence = 0, page = 'home', account = {}, generation = 0, searchTerm = '';
window.receive = (id, body, error) => {
  const job = pending.get(id);
  if (!job) return;
  pending.delete(id);
  if (error) job.reject(new Error(error)); else job.resolve(body);
};
const chunks = new Map();
window.receiveChunk = (id, body, done, error) => {
  if (!chunks.has(id)) chunks.set(id, []);
  chunks.get(id).push(body);
  if (done) {
    const text = chunks.get(id).join('');
    chunks.delete(id);
    window.receive(id, text, error);
  }
};
function request(kind, arg = '') {
  return new Promise((resolve, reject) => {
    const id = ++sequence;
    pending.set(id, { resolve, reject });
    Desk.request(id, kind, String(arg));
  });
}
const icons = {
  home: '<path d="m3 10 9-7 9 7v10h-6v-6H9v6H3z"/>',
  list: '<rect x="3" y="3" width="7" height="7" rx="2"/><rect x="14" y="3" width="7" height="7" rx="2"/><rect x="3" y="14" width="7" height="7" rx="2"/><rect x="14" y="14" width="7" height="7" rx="2"/>',
  collection: '<path d="M5 3h14v18l-7-4-7 4z"/>',
  history: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l4 3"/>',
  account: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>'
};
const tabs = [['home','首頁'],['list','探索'],['collection','收藏'],['history','紀錄'],['account','帳號']];
function icon(name) { return '<svg viewBox="0 0 24 24" aria-hidden="true">' + icons[name] + '</svg>'; }
function node(tag, cls, text) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (text != null) el.textContent = text;
  return el;
}
for (const [key, label] of tabs) {
  const button = node('button');
  button.innerHTML = icon(key);
  button.append(node('span', '', label));
  button.dataset.page = key;
  button.addEventListener('click', () => show(key));
  $('nav').append(button);
}
function safeImage(value) {
  if (!value) return '';
  try {
    const u = new URL(value, 'https://ani.gamer.com.tw/');
    return u.protocol === 'https:' && /(^|\.)(bahamut|gamer)\.com\.tw$/.test(u.hostname) ? u.href : '';
  } catch { return ''; }
}
function safeVideo(value) {
  if (!value) return '';
  try {
    const u = new URL(value, 'https://ani.gamer.com.tw/');
    return u.origin === 'https://ani.gamer.com.tw' && /^\/anime(Video|Ref)\.php$/.test(u.pathname)
      && /^\d+$/.test(u.searchParams.get('sn') || '') ? u.href : '';
  } catch { return ''; }
}
function clean(el, selector) { return (el.querySelector(selector)?.textContent || '').trim().replace(/\s+/g, ' '); }
function parseCards(html, kind) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const history = kind === 'history';
  const elements = history
    ? new Set([...doc.querySelectorAll('a[data-gtm="觀看紀錄卡片"], .history-list-anime-title')]
        .map(el => el.closest('a') || el.closest('.history-list-anime-block, .history-list-block')?.querySelector('a[href]'))
        .filter(Boolean))
    : doc.querySelectorAll('a.anime-card-block,a.theme-list-main');
  const cards = [], seen = new Set();
  for (const el of elements) {
    const url = safeVideo(el.getAttribute('href'));
    const img = el.querySelector('.anime-blocker img') || el.querySelector('img.theme-img')
      || el.querySelector('.theme-img-block img') || el.querySelector('img[data-src]:not(.anime-clock-img)');
    const alt = (img?.alt || '').trim();
    const title = history ? clean(el,'.history-list-anime-title')
      : clean(el,'.anime-name') || clean(el,'.theme-name') || (alt !== 'clock_img' ? alt : '');
    if (!url || !title || seen.has(url)) continue;
    seen.add(url);
    cards.push({ url, title, image: safeImage(img?.getAttribute('data-src') || img?.getAttribute('src') || ''),
      date: clean(el,history ? '.date' : '.anime-hours,.theme-time') });
  }
  return cards;
}
function infoFromPage(html) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const img = doc.querySelector('.data-file img');
  let duration = null;
  for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
    try {
      const json = JSON.parse(script.textContent);
      for (const item of Array.isArray(json) ? json : [json]) {
        if (item?.['@type'] !== 'VideoObject') continue;
        const m = String(item.duration || '').match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
        if (m) duration = Number(m[1] || 0)*3600 + Number(m[2] || 0)*60 + Number(m[3] || 0);
      }
    } catch {}
  }
  return { title: clean(doc, '.anime_name h1, .anime-name h1') || (img?.alt || '').trim(),
    image: safeImage(img?.getAttribute('data-src') || img?.getAttribute('src') || ''), duration };
}
function addPoints(data, result) {
  const add = (point, fallback) => {
    if (!point || typeof point !== 'object') return;
    const sn = String(point.videoSn || fallback || ''), pos = point.breakPoint ?? point.breakpoint;
    if (/^\d+$/.test(sn) && Number.isFinite(pos) && (pos >= 0 || pos === -1)) result.set(sn, pos);
  };
  for (const item of data.history || []) {
    add(item.breakPoint ?? item.breakpoint, item.videoSn);
    for (const ep of Array.isArray(item.history) ? item.history : []) add(ep.breakPoint ?? ep.breakpoint, ep.videoSn);
  }
}
async function historyPage(p) {
  const json = JSON.parse(await request('checkpoints', p));
  if (json.error || !json.data) throw new Error(json.error?.message || '請先登入巴哈帳號');
  return json.data;
}
function historyFromApi(data) {
  const cards = [], seen = new Set();
  for (const item of data.history || []) {
    const entries = [item, ...(Array.isArray(item.history) ? item.history : [])];
    for (const ep of entries) {
      const sn = String(ep.videoSn || '');
      if (!/^\d+$/.test(sn) || seen.has(sn)) continue;
      seen.add(sn);
      const title = item.animeTitle || item.animeName || item.title || item.name || '';
      const episode = ep.episode ?? (ep === item ? item.episode : null);
      cards.push({ url: 'https://ani.gamer.com.tw/animeVideo.php?sn=' + sn,
        title: title || ('作品 #' + (item.animeSn || sn)),
        groupKey: String(item.animeSn || title || sn), apiTitle: !title,
        episode: episode != null ? '第 ' + episode + ' 集' : '',
        image: '', date: ep.watchTime || ep.breakPoint?.watchTime || item.breakPoint?.watchTime || '' });
    }
  }
  return cards;
}
function applyPoints(points) {
  for (const poster of document.querySelectorAll('.poster')) {
    const data = poster.cardData;
    if (!data) continue;
    data.pos = points.get(new URL(data.card.url).searchParams.get('sn'));
    if (data.label) data.label.textContent = remaining(data.pos, data.duration);
  }
}
async function checkpoints(id, points, firstPage) {
  for (let p = 1; p <= 50 && id === generation; p++) {
    try {
      const data = p === 1 && firstPage ? firstPage : await historyPage(p);
      if (id !== generation) break;
      if (!Array.isArray(data?.history) || !data.history.length) break;
      addPoints(data, points); applyPoints(points);
      if (p >= Number(data.totalPage || p)) break;
    } catch { break; }
  }
}
function remaining(pos, duration) {
  if (pos === -1) return '已看完';
  if (!Number.isFinite(pos) || !Number.isFinite(duration) || duration <= 0) return '剩餘時間未知';
  const s = Math.max(0, Math.ceil(duration - pos));
  return s === 0 ? '已看完' : '約剩餘 ' + Math.floor(s/60) + ':' + String(s%60).padStart(2,'0');
}
function episodeTitle(title) {
  const m = title.match(/^(.*?)\s*\[([^\]]+)\]\s*$/);
  return { name: (m?.[1] || title).trim(), episode: m ? '第 ' + m[2] + ' 集' : '播放紀錄' };
}
let observer, active = 0;
let plusEnabled = false;
let plusAvailable = false;
let desktopEnabled = true;
let keepScreen = true, gestures = true;
const jobs = [], infoCache = new Map();
function getInfo(url) {
  if (!infoCache.has(url)) {
    const promise = request('info', url).then(infoFromPage).catch(() => {
      infoCache.delete(url); return {};
    });
    infoCache.set(url, promise);
  }
  return infoCache.get(url);
}
function enqueue(el, card, label, pos) {
  jobs.push({ el, card, label, pos });
  pump();
}
function pump() {
  while (active < 4 && jobs.length) {
    const { el, card, label, pos } = jobs.shift();
    if (!el.isConnected) continue;
    active++;
    getInfo(card.url).then(info => {
      if (!el.isConnected) return;
      const src = info.image || card.image;
      if (src) {
        const img = node('img'); img.alt = ''; img.onload = () => {
          el.classList.remove('loading'); el.replaceChildren(img);
        };
        img.onerror = () => { el.classList.remove('loading'); el.firstChild.textContent = '封面無法載入'; };
        img.src = src;
      } else { el.classList.remove('loading'); el.firstChild.textContent = '暫無封面'; }
      const data = el.cardData;
      if (data) data.duration = info.duration;
      if (label) label.textContent = remaining(data?.pos, info.duration);
      if (card.apiTitle && info.title && data?.nameElement) {
        const title = episodeTitle(info.title).name;
        data.nameElement.textContent = title;
        DeskTitles.attach(data.nameElement, title, titleRequest);
      }
      if (card.apiTitle && info.title && data?.episodeElement && !card.episode) {
        data.episodeElement.textContent = episodeTitle(info.title).episode;
      }
    }).finally(() => { active--; pump(); });
  }
}
function renderCards(cards, kind, points, existingGrid) {
  const container = $('content');
  const grid = existingGrid || node('div','grid');
  if (!existingGrid) container.append(grid);
  const groups = new Map();
  for (const card of cards) {
    const parsed = kind === 'history' ? { ...episodeTitle(card.title), ...(card.episode ? { episode: card.episode } : {}) } : { name: card.title, episode: '' };
    const key = card.groupKey || parsed.name;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ ...card, ...parsed });
  }
  if (!existingGrid) {
    const currentObserver = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        currentObserver.unobserve(entry.target);
        const data = entry.target.cardData;
        enqueue(entry.target, data.card, data.label, data.pos);
      }
    }, { rootMargin: '200px' });
    observer = currentObserver;
  }
  const entries = [...groups.entries()];
  let offset = 0;
  const more = node('button','action','載入更多');
  function append() {
    for (const [, episodes] of entries.slice(offset, offset + 80)) {
      const card = episodes[0], article = node('article','card'), play = node('button','play');
      const poster = node('div','poster loading'); poster.append(node('span','','封面載入中'));
      const pos = points.get(new URL(card.url).searchParams.get('sn'));
      const label = kind === 'history' ? node('small','',remaining(pos, null)) : null;
      const nameElement = node('b','',card.name);
      play.append(poster, nameElement);
      const episodeElement = card.episode || card.apiTitle ? node('small','episode',card.episode || '') : null;
      if (episodeElement) play.append(episodeElement);
      if (label) play.append(label);
      if (card.date) play.append(node('small','',kind === 'history' ? '觀看於 ' + card.date : card.date));
      play.onclick = () => Desk.open(card.url);
      article.append(play);
      if (kind === 'history' && episodes.length > 1) {
        const details = node('details'), summary = node('summary','','其他集數（' + (episodes.length-1) + '）');
        details.append(summary);
        for (const ep of episodes.slice(1)) {
          const p = points.get(new URL(ep.url).searchParams.get('sn'));
          const b = node('button','other',[ep.episode,ep.date,p === -1 ? '已看完' : ''].filter(Boolean).join(' · '));
          b.onclick = () => Desk.open(ep.url); details.append(b);
        }
        article.append(details);
      }
      grid.append(article);
      DeskTitles.attach(nameElement, card.name, titleRequest);
      poster.cardData = { card, label, pos, nameElement, episodeElement }; observer.observe(poster);
    }
    offset += 80;
    more.hidden = offset >= entries.length;
  }
  more.onclick = append; append(); container.append(more);
  return grid;
}
function historyMore(firstPage, grid, points, id) {
  let next = 2;
  const button = node('button','action','載入較早紀錄');
  $('content').append(button);
  if (next > Number(firstPage.totalPage || 1)) { button.remove(); return; }
  button.onclick = async () => {
    button.disabled = true;
    try {
      const data = await historyPage(next);
      if (id !== generation) return;
      addPoints(data, points);
      const cards = historyFromApi(data);
      if (cards.length) renderCards(cards, 'history', points, grid);
      next++;
      if (next > Number(data.totalPage || firstPage.totalPage || 1) || !cards.length) button.remove();
    } catch (e) {
      button.textContent = '載入失敗，重試';
    } finally { button.disabled = false; }
  };
}
async function show(kind, query = '') {
  const id = ++generation; page = kind; searchTerm = query;
  const main = document.querySelector('main');
  main.classList.remove('page-enter');
  void main.offsetWidth;
  main.classList.add('page-enter');
  observer?.disconnect();
  $('content').replaceChildren(); $('message').replaceChildren();
  const labels = { home:'探索新番',list:'所有動畫',collection:'我的動畫',history:'觀看紀錄',account:'帳號',search:'搜尋結果' };
  $('title').textContent = labels[kind];
  $('kicker').textContent = kind === 'history' ? 'WATCH HISTORY' : 'ANIME DESK';
  $('subtitle').textContent = kind === 'history' ? '從最近觀看的地方繼續。' : '你的動畫，隨時接著看。';
  $('search-form').hidden = kind === 'account';
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('active', b.dataset.page === kind));
  const tabIndex = tabs.findIndex(([key]) => key === kind);
  $('nav').dataset.active = tabIndex < 0 ? 'none' : String(tabIndex);
  window.scrollTo(0,0);
  if (kind === 'account') { renderAccount(); return; }
  $('message').textContent = '正在載入…';
  $('message').classList.add('busy');
  const points = new Map();
  try {
    let cards = [], firstPage;
    try {
      const html = await request(kind, query);
      cards = parseCards(html, kind);
    } catch (e) {
      if (kind !== 'history') throw e;
    }
    if (kind === 'history' && !cards.length) {
      firstPage = await historyPage(1);
      cards = historyFromApi(firstPage);
    }
    if (id !== generation) return;
    if (firstPage) addPoints(firstPage, points);
    $('message').classList.remove('busy');
    $('message').textContent = cards.length ? '' : '目前沒有資料。';
    if (cards.length) {
      const grid = renderCards(cards, kind, points);
      if (kind === 'history') {
        if (firstPage) historyMore(firstPage, grid, points, id);
        else checkpoints(id, points);
      }
    }
  } catch (e) {
    if (id !== generation) return;
    $('message').classList.remove('busy');
    $('message').textContent = e.message || '載入失敗';
    const retry = node('button','action','重試'); retry.onclick = () => show(kind, query); $('message').append(retry);
    if (kind === 'history') {
      const login = node('button','action','前往官方登入');
      login.onclick = () => Desk.open('login'); $('message').append(login);
    }
  }
}
function renderAccount() {
  const card = node('div','glass account-card');
  card.append(node('h2','',account.name || '尚未登入'), node('p','',account.id ? '巴哈 ID · ' + account.id : '登入後同步觀看紀錄。'));
  const b = node('button','action',account.id ? '查看官方帳號' : '前往官方登入');
  b.onclick = () => Desk.open(account.id ? 'account' : 'login');
  card.append(b); $('content').append(card);
  if (plusAvailable) {
  const settings = node('div','glass account-card');
  const label = node('label','plus-toggle');
  const toggle = node('input'); toggle.type = 'checkbox'; toggle.checked = plusEnabled;
  toggle.onchange = () => { plusEnabled = toggle.checked; Desk.setPlus(plusEnabled); };
  label.append(toggle, node('span','','動畫瘋·Plus 使用者腳本'));
  settings.append(label, node('p','','使用內建 2.2.4 腳本，部分功能可能受手機版網頁限制。'));
  $('content').append(settings);
  }
  const playback = node('div','glass account-card');
  const playbackLabel = node('label','plus-toggle');
  const desktop = node('input'); desktop.type = 'checkbox'; desktop.checked = desktopEnabled;
  desktop.onchange = () => { desktopEnabled = desktop.checked; Desk.setDesktop(desktopEnabled); };
  playbackLabel.append(desktop, node('span','','播放頁使用桌面瀏覽模式'));
  playback.append(playbackLabel, node('p','','巴哈手機網頁可能只顯示下載 App 提示。變更後重新開啟播放頁。'));
  $('content').append(playback);
  const aids = node('div','glass account-card');
  aids.append(node('h2','','觀看體驗'));
  for (const [key, text, checked] of [
    ['keepScreen','播放時保持螢幕亮起',keepScreen],
    ['gestures','左右雙擊快轉／倒退 10 秒',gestures]
  ]) {
    const label = node('label','plus-toggle');
    const input = node('input'); input.type = 'checkbox'; input.checked = checked;
    input.onchange = () => {
      if (key === 'keepScreen') keepScreen = input.checked; else gestures = input.checked;
      Desk.setViewingAid(key, input.checked);
    };
    label.append(input, node('span','',text)); aids.append(label);
  }
  aids.append(node('p','','手勢設定會在下次開啟播放頁時套用。'));
  $('content').append(aids);
  const language = node('div','glass account-card language-settings');
  DeskI18n.settings(language, preferences, (key, value) => {
    Desk.setPreference(key, value);
    preferences = JSON.parse(Desk.getPreferences());
    DeskI18n.setLanguage(preferences.uiLanguage);
    DeskTitles.configure(DeskI18n.englishTitles(preferences.titleChoice, preferences.uiLanguage));
    void show('account');
  });
  $('content').append(language);
}
window.setPlus = enabled => {
  plusEnabled = !!enabled;
  if (page === 'account') { $('content').replaceChildren(); renderAccount(); }
};
window.setPlusAvailable = available => {
  plusAvailable = !!available;
  if (page === 'account') { $('content').replaceChildren(); renderAccount(); }
};
window.setDesktop = enabled => {
  desktopEnabled = !!enabled;
  if (page === 'account') { $('content').replaceChildren(); renderAccount(); }
};
window.setViewingAids = (screen, touch) => {
  keepScreen = !!screen; gestures = !!touch;
  if (page === 'account') { $('content').replaceChildren(); renderAccount(); }
};
window.setAccount = value => {
  account = value || {};
  const short = $('account-short'); short.replaceChildren();
  const src = safeImage(account.avatar || '');
  if (src) { const img = node('img'); img.src = src; img.alt = ''; short.append(img); }
  else short.textContent = '人';
  if (page === 'account') { $('content').replaceChildren(); renderAccount(); }
};
$('account-short').onclick = () => show('account');
$('search-form').onsubmit = e => {
  e.preventDefault(); const q = $('search').value.trim();
  if (q) { $('search').blur(); show('search', q); }
};
window.handleBack = () => {
  if (page !== 'home') { show('home'); return true; }
  return false;
};
Desk.getAccount();
show('home');
document.addEventListener('visibilitychange', () => {
  document.documentElement.classList.toggle('motion-paused', document.hidden);
});
