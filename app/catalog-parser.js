// This function is serialized into the local shell renderer. Parsed HTML stays inert.
function parseCatalogDocument(html, base, mode) {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const clean = value => String(value || '').replace(/\s+/g, ' ').trim();
  const text = (el, selector) => clean(el.querySelector(selector)?.textContent);
  const link = value => {
    if (!value) return '';
    try {
      const u = new URL(value, base);
      return u.origin === 'https://ani.gamer.com.tw' &&
        /^\/(animeVideo|animeRef)\.php$/.test(u.pathname) && /^\d+$/.test(u.searchParams.get('sn') || '')
        ? u.href : '';
    } catch { return ''; }
  };
  const image = value => {
    if (!value) return '';
    try {
      const u = new URL(value, base);
      return u.protocol === 'https:' && ['bahamut.com.tw', 'gamer.com.tw'].some(
        d => u.hostname === d || u.hostname.endsWith('.' + d)) ? u.href : '';
    } catch { return ''; }
  };
  if (mode === 'cover') {
    const img = doc.querySelector('.data-file img');
    return image(img?.getAttribute('data-src') || img?.getAttribute('src'));
  }
  if (mode === 'history-info') {
    const img = doc.querySelector('.data-file img');
    let duration = null;
    for (const script of doc.querySelectorAll('script[type="application/ld+json"]')) {
      try {
        const data = JSON.parse(script.textContent);
        for (const item of Array.isArray(data) ? data : [data]) {
          if (item?.['@type'] !== 'VideoObject') continue;
          const m = String(item.duration || '').match(/^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$/);
          if (m) duration = Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0);
        }
      } catch {}
    }
    return { image: image(img?.getAttribute('data-src') || img?.getAttribute('src')),
      duration: duration > 0 ? duration : null };
  }
  if (mode === 'detail') {
    const title = clean(doc.querySelector('.data-file img')?.alt ||
      doc.querySelector('.anime_name h1')?.textContent || doc.title).replace(/\s*\[\d+\].*$/, '');
    const episodes = [];
    for (const [label, key] of [['第一集', 'firstSn'], ['上一集', 'preSn'], ['下一集', 'nextSn']]) {
      const m = html.match(new RegExp('animefun\\.' + key + '\\s*=\\s*(\\d+)'));
      if (m && Number(m[1])) episodes.push({ label, url: 'https://ani.gamer.com.tw/animeVideo.php?sn=' + m[1] });
    }
    return {
      title, image: image(doc.querySelector('.data-file img')?.getAttribute('data-src') ||
        doc.querySelector('meta[property="og:image"]')?.content),
      description: text(doc, '.data-intro > p').slice(0, 4000),
      facts: [...doc.querySelectorAll('.type-list .type')].map(el => ({
        label: text(el, '.title'),
        value: text(el, '.content') || text(el, '.tag-list')
      })).filter(x => x.label && x.value).slice(0, 8),
      play: link(doc.querySelector('meta[property="og:url"]')?.content || base),
      episodes
    };
  }
  if (mode === 'history') {
    const cards = [];
    const seen = new Set();
    // History uses episode links, rather than the catalog's anime-card-block.
    // Read each title and date from its own link to avoid mixing records.
    for (const el of doc.querySelectorAll('a[data-gtm="觀看紀錄卡片"], a:has(.history-list-anime-title)')) {
      const url = link(el.getAttribute('href'));
      const title = text(el, '.history-list-anime-title');
      if (!url || !title || seen.has(url)) continue;
      seen.add(url);
      const img = el.querySelector('img[data-src], img[src]');
      const bg = (el.matches('[style*="background-image"]') ? el.getAttribute('style') :
        el.querySelector('[style*="background-image"]')?.getAttribute('style')) || '';
      const bgUrl = bg.match(/url\(\s*["']?([^"'\s)]+)["']?\s*\)/i)?.[1];
      const cover = image(img?.getAttribute('data-src') || img?.getAttribute('src') || bgUrl);
      cards.push({ url, title: title.slice(0, 160), image: cover,
        meta: '', date: text(el, '.date'), paid: false });
      if (cards.length >= 5000) break;
    }
    return cards;
  }
  const cards = [];
  const seen = new Set();
  for (const el of doc.querySelectorAll('a.anime-card-block, a.theme-list-main')) {
    const url = link(el.getAttribute('href'));
    const img = el.querySelector('img[data-src], img.theme-img, .anime-blocker img');
    const title = clean(text(el, '.anime-name') || text(el, '.theme-name') ||
      (img && !img.classList.contains('anime-clock-img') && img.alt !== 'clock_img' ? img.alt : ''));
    const cover = image(img?.getAttribute('data-src') || img?.getAttribute('src'));
    if (!url || !title || !cover || seen.has(url)) continue;
    seen.add(url);
    const meta = text(el, '.anime-episode p') || text(el, '.theme-number');
    const date = text(el, '.anime-hours') || text(el, '.theme-time');
    const labels = [...el.querySelectorAll('.anime-label-block .label-edition, .label-edition')];
    const markerText = [...el.querySelectorAll('[class*="age" i], [class*="rating" i], [data-age], [data-rating]')]
      .flatMap(node => [node.textContent, node.getAttribute('title'), node.getAttribute('alt'),
        node.getAttribute('data-age'), node.getAttribute('data-rating')]).join(' ');
    const ageRestricted = /限制級|輔導級|年齡限制|18\s*\+|R\s*18/i.test(markerText);
    const paid = !!el.querySelector('.color-paid') || labels.some(node => /付費會員/.test(clean(node.textContent)));
    const bilingual = !!el.querySelector('.color-bilingual') || labels.some(node => /雙語|bilingual/i.test(clean(node.textContent)));
    cards.push({ url, title: title.slice(0, 160), image: cover, meta, date, paid, bilingual, ageRestricted });
    if (cards.length >= 500) break;
  }
  return cards;
}
module.exports = { parseCatalogDocument };
