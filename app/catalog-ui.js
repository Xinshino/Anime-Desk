let catalogKind = 'home', keyword = '', catalogRequest = 0, detailRequest = 0, heroCard = null;
let historyObserver;
const coverJobs = [];
let activeCovers = 0;
const titleRequest = title => window.desk.action('title-search', title);

function queueHistoryCover(img, card) {
  coverJobs.push({ img, card });
  pumpHistoryCovers();
}
function pumpHistoryCovers() {
  while (activeCovers < 4 && coverJobs.length) {
    const { img, card } = coverJobs.shift();
    if (!img.isConnected) continue;
    activeCovers++;
    void window.desk.action('history-cover', card.url).then(info => {
      let url = info?.image || '';
      if (img.historyRemaining) img.historyRemaining.textContent =
        remainingLabel(card.progress, card.checkpoint, info?.duration);
      const src = url || card.image;
      if (src && img.isConnected) {
        img.onload = () => { img.hidden = false; };
        img.onerror = () => {
          img.hidden = true;
          if (url && card.image && url !== card.image) { url = ''; img.src = card.image; }
          else img.previousElementSibling.textContent = '封面無法載入';
        };
        img.src = src;
      } else if (img.isConnected) img.previousElementSibling.textContent = '暫無封面';
    }).catch(() => {
      if (img.isConnected) img.previousElementSibling.textContent = '封面無法載入';
    }).finally(() => { activeCovers--; pumpHistoryCovers(); });
  }
}
function historyTitle(title) {
  const match = title.match(/^(.*?)\s*\[([^\]]+)\]\s*$/);
  return { title: (match?.[1] || title).trim(), episode: match ? '第 ' + match[2] + ' 集' : '播放紀錄' };
}
function remainingLabel(progress, checkpoint, duration) {
  if (checkpoint?.complete) return '已看完';
  const total = Number.isFinite(progress?.duration) ? progress.duration : duration;
  const current = Number.isFinite(checkpoint?.position) ? checkpoint.position : progress?.current;
  if (!Number.isFinite(total) || !Number.isFinite(current)) return '剩餘時間未知';
  const seconds = Math.max(0, Math.ceil(total - current));
  if (!seconds) return '已看完';
  return (Number.isFinite(progress?.duration) ? '剩餘 ' : '約剩餘 ') +
    Math.floor(seconds / 60) + ':' + String(seconds % 60).padStart(2, '0');
}
function renderHistory(cards, grid) {
  const groups = new Map();
  for (const card of cards) {
    const parsed = historyTitle(card.title);
    if (!groups.has(parsed.title)) groups.set(parsed.title, []);
    groups.get(parsed.title).push({ ...card, ...parsed });
  }
  grid.classList.add('history-grid');
  historyObserver = new IntersectionObserver(entries => {
    for (const entry of entries) if (entry.isIntersecting) {
      historyObserver.unobserve(entry.target);
      const img = entry.target.querySelector('img');
      queueHistoryCover(img, img.historyCard);
    }
  }, { rootMargin: '250px' });
  for (const [title, episodes] of groups) {
    const latest = episodes[0];
    const group = document.createElement('article');
    group.className = 'history-card';
    const play = document.createElement('button');
    play.className = 'history-play';
    play.addEventListener('click', () => void action('play', latest.url));
    const poster = document.createElement('div');
    poster.className = 'history-poster';
    const placeholder = document.createElement('span');
    placeholder.textContent = '封面載入中';
    const img = document.createElement('img');
    img.alt = ''; img.hidden = true; img.historyCard = latest;
    poster.append(placeholder, img);
    const name = document.createElement('strong'); name.textContent = title;
    const episode = document.createElement('span'); episode.className = 'history-episode'; episode.textContent = latest.episode;
    const remaining = document.createElement('small');
    remaining.textContent = remainingLabel(latest.progress, latest.checkpoint);
    img.historyRemaining = remaining;
    const date = document.createElement('small'); date.textContent = latest.date ? '觀看於 ' + latest.date : '';
    play.append(poster, name, episode, remaining, date);
    group.append(play);
    if (episodes.length > 1) {
      const details = document.createElement('details');
      details.className = 'history-others';
      const summary = document.createElement('summary');
      summary.textContent = '其他集數（' + (episodes.length - 1) + '）';
      details.append(summary);
      for (const ep of episodes.slice(1)) {
        const button = document.createElement('button');
        button.className = 'history-episode-link';
        const label = () => [ep.episode, ep.date, remainingLabel(ep.progress, ep.checkpoint, button.dataset.duration ? Number(button.dataset.duration) : null)].filter(Boolean).join(' · ');
        button.textContent = label();
        button.updateDuration = duration => {
          if (Number.isFinite(duration)) { button.dataset.duration = duration; button.textContent = label(); }
        };
        button.addEventListener('click', () => void action('play', ep.url));
        details.append(button);
      }
      let loaded = false;
      details.addEventListener('toggle', () => {
        if (!details.open || loaded) return;
        loaded = true;
        let index = 1;
        const buttons = [...details.querySelectorAll('button')];
        const worker = async () => {
          while (index < episodes.length) {
            const i = index++;
            try {
              const info = await window.desk.action('history-cover', episodes[i].url);
              buttons[i - 1].updateDuration(info?.duration);
            } catch {}
          }
        };
        for (let i = 0; i < 3; i++) void worker();
      });
      group.append(details);
    }
    grid.append(group);
    DeskTitles.attach(name, title, titleRequest);
    // Observe the visible poster. A hidden image has no layout rectangle.
    historyObserver.observe(poster);
  }
}

async function loadCatalog(kind, query = '') {
  catalogKind = kind; keyword = query;
  const request = ++catalogRequest;
  await action('panel', 'catalog');
  if (request !== catalogRequest) return;
  const labels = { home: '本季動畫', list: '探索動畫', collection: '我的動畫', history: '觀看紀錄', schedule: '新番日曆', search: '搜尋結果' };
  $('catalog-title').textContent = kind === 'search' ? '搜尋結果 · ' + query : labels[kind];
  $('catalog-kicker').textContent = kind === 'home' ? 'DISCOVER' : 'ANIME LIBRARY';
  $('hero').hidden = true;
  $('more-list').hidden = kind !== 'home';
  $('official-list').hidden = !['collection', 'history'].includes(kind);
  $('catalog-grid').replaceChildren();
  historyObserver?.disconnect();
  $('catalog-grid').classList.remove('history-grid', 'schedule-container');
  $('catalog-message').textContent = '正在取得動畫資料…';
  if (['collection', 'history'].includes(kind) && state?.profile.state !== 'user') {
    $('catalog-message').textContent = '登入巴哈帳號後即可查看。';
    $('catalog-message').append(makeButton('前往登入', 'primary', () => action('page', 'login')));
    return;
  }
  try {
    const cards = await window.desk.action('catalog', { kind, keyword: query });
    if (request !== catalogRequest) return;
    $('catalog-message').textContent = cards.length ? '' : '目前沒有可顯示的動畫資料。';
    if (kind === 'home' && cards.length) {
      heroCard = cards[0];
      $('hero-image').src = heroCard.image;
      $('hero-title').textContent = heroCard.title;
      DeskTitles.attach($('hero-title'), heroCard.title, titleRequest);
      $('hero-meta').textContent = [heroCard.meta, heroCard.date, heroCard.paid ? '付費會員限定' : ''].filter(Boolean).join(' · ');
      $('hero').hidden = false;
    }
    const grid = $('catalog-grid');
    if (kind === 'schedule') {
      grid.classList.add('schedule-container');
      DeskSchedule.render(grid, cards, card => void openDetail(card), (el, title) => DeskTitles.attach(el, title, titleRequest));
      return;
    }
    if (kind === 'history') { renderHistory(cards, grid); return; }
    for (const card of cards) {
      const b = document.createElement('button');
      b.className = 'anime-card';
      const picture = document.createElement('div');
      picture.className = 'card-picture';
      const img = document.createElement('img');
      img.loading = 'lazy'; img.alt = '';
      if (card.image) {
        img.src = card.image;
        img.addEventListener('error', () => img.remove(), { once: true });
        picture.append(img);
      }
      if (card.paid || card.ageRestricted || card.bilingual) {
        const badges = document.createElement('span'); badges.className = 'card-badges';
        if (card.ageRestricted) { const badge = document.createElement('span'); badge.className = 'card-badge age'; badge.textContent = '年齡限制'; badges.append(badge); }
        if (card.paid) { const badge = document.createElement('span'); badge.className = 'card-badge paid'; badge.textContent = '付費會員'; badges.append(badge); }
        if (card.bilingual) { const badge = document.createElement('span'); badge.className = 'card-badge bilingual'; badge.textContent = '雙語'; badges.append(badge); }
        picture.append(badges);
      }
      const title = document.createElement('strong'); title.textContent = card.title;
      const meta = document.createElement('small'); meta.textContent = [card.meta, card.date].filter(Boolean).join(' · ');
      b.append(picture, title, meta);
      b.addEventListener('click', () => void openDetail(card));
      grid.append(b);
      DeskTitles.attach(title, card.title, titleRequest);
    }
  } catch (error) {
    if (request !== catalogRequest) return;
    $('catalog-message').textContent = kind === 'history'
      ? '無法取得觀看紀錄，請確認巴哈登入狀態與網路後重試。' : '無法取得動畫資料。';
    if (kind === 'schedule' && error?.message) $('catalog-message').textContent += ' (' + error.message + ')';
    $('catalog-message').append(makeButton('重試', 'secondary', () => loadCatalog(kind, query)));
  }
}
async function openDetail(card) {
  const request = ++detailRequest;
  await action('panel', 'detail');
  if (request !== detailRequest) return;
  toast('正在取得作品資料…');
  try {
    const d = await window.desk.action('detail', card.url);
    if (request !== detailRequest) return;
    $('toast').hidden = true;
    $('detail-title').textContent = d.title || card.title;
    DeskTitles.attach($('detail-title'), d.title || card.title, titleRequest);
    $('detail-image').src = d.image || card.image;
    $('detail-description').textContent = d.description || '網站尚未提供作品介紹。';
    $('detail-facts').replaceChildren();
    for (const f of d.facts) {
      const item = document.createElement('span'); item.textContent = f.label + ' · ' + f.value;
      $('detail-facts').append(item);
    }
    $('detail-play').disabled = !d.play;
    $('detail-play').onclick = () => action('play', d.play);
    $('episode-buttons').replaceChildren();
    for (const ep of d.episodes) $('episode-buttons').append(makeButton(ep.label, 'secondary', () => action('play', ep.url)));
  } catch { toast('無法取得作品資料，請稍後重試。'); }
}
$('hero-open').addEventListener('click', () => { if (heroCard) void openDetail(heroCard); });
$('more-list').addEventListener('click', () => void loadCatalog('list'));
$('detail-back').addEventListener('click', () => void action('panel', 'catalog'));
$('official-list').addEventListener('click', () => action('official-page', catalogKind));
void action('state');
