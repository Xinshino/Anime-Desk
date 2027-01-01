// Read the broadcast dates displayed on the official homepage.
(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DeskSchedule = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const base = 'https://ani.gamer.com.tw/';
  function dateKey(month, day, now = new Date()) {
    const parts = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Taipei', year: 'numeric', month: 'numeric', day: 'numeric'
    }).formatToParts(now).map(p => [p.type, p.value]));
    const today = Date.UTC(+parts.year, +parts.month - 1, +parts.day);
    const dates = [+parts.year - 1, +parts.year, +parts.year + 1]
      .map(y => new Date(Date.UTC(y, month - 1, day)))
      .filter(d => d.getUTCMonth() === month - 1 && d.getUTCDate() === day);
    dates.sort((a, b) => Math.abs(+a - today) - Math.abs(+b - today));
    return dates[0]?.toISOString().slice(0, 10) || '';
  }
  function todayKey(now = new Date()) {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Taipei', year: 'numeric', month: '2-digit', day: '2-digit'
    }).formatToParts(now).map(x => [x.type, x.value]));
    return p.year + '-' + p.month + '-' + p.day;
  }
  function parse(html, now = new Date()) {
    const doc = new DOMParser().parseFromString(html, 'text/html');
    const cards = [], seen = new Set();
    for (const area of doc.querySelectorAll('.newanime-date-area')) {
      // The site renders each date label as a sibling after the day's cards,
      // rather than inside .newanime-date-area.
      let label = area.querySelector('.anime-date-info');
      for (let sibling = area.nextElementSibling; !label && sibling; sibling = sibling.nextElementSibling) {
        if (sibling.matches('.anime-date-info')) label = sibling;
        if (sibling.matches('.newanime-wrap, .newanime-block')) break;
      }
      const match = label?.textContent.match(/(\d{1,2})\/(\d{1,2})\s*\(/);
      const date = match && dateKey(+match[1], +match[2], now);
      if (!date) continue;
      for (const el of area.querySelectorAll('a.anime-card-block')) {
        let url, image = '';
        try {
          url = new URL(el.getAttribute('href'), base);
          if (url.origin !== new URL(base).origin || url.pathname !== '/animeVideo.php' ||
              !/^\d+$/.test(url.searchParams.get('sn') || '')) continue;
          const src = el.querySelector('.anime-blocker img');
          const imageUrl = src?.getAttribute('data-src') || src?.getAttribute('src');
          if (imageUrl) {
            const u = new URL(imageUrl, base);
            if (u.protocol === 'https:' && /(^|\.)(bahamut|gamer)\.com\.tw$/.test(u.hostname)) image = u.href;
          }
        } catch { continue; }
        const title = el.querySelector('.anime-name')?.textContent.trim() || '';
        const time = el.querySelector('.anime-hours')?.textContent.trim() || '';
        const episode = el.querySelector('.anime-episode p')?.textContent.trim() || '';
        const labels = [...el.querySelectorAll('.label-edition')];
        const markerText = [...el.querySelectorAll('[class*="age" i], [class*="rating" i], [data-age], [data-rating]')]
          .flatMap(node => [node.textContent, node.getAttribute('title'), node.getAttribute('alt'), node.getAttribute('data-age'), node.getAttribute('data-rating')]).join(' ');
        const key = date + ':' + url.href;
        if (!title || seen.has(key)) continue;
        seen.add(key);
        cards.push({ title, url: url.href, image, date, time, episode,
          paid: !!el.querySelector('.color-paid') || labels.some(node => /付費會員/.test(node.textContent)),
          bilingual: !!el.querySelector('.color-bilingual') || labels.some(node => /雙語|bilingual/i.test(node.textContent)),
          ageRestricted: /限制級|輔導級|年齡限制|18\s*\+|R\s*18/i.test(markerText) });
      }
    }
    return cards.sort((a, b) => b.date.localeCompare(a.date) || a.time.localeCompare(b.time));
  }
  function render(container, cards, open, attach) {
    const dates = [...new Set(cards.map(c => c.date))];
    const today = todayKey();
    const filters = document.createElement('div');
    filters.className = 'schedule-filters';
    const list = document.createElement('div');
    list.className = 'schedule-list';
    let selected = 'all';
    function draw() {
      filters.replaceChildren();
      for (const date of ['all', ...dates]) {
        const button = document.createElement('button');
        button.textContent = date === 'all' ? '全部日期' : date === today ? '今天' : date.slice(5).replace('-', '/');
        button.setAttribute('aria-pressed', String(selected === date));
        button.onclick = () => { selected = date; draw(); };
        filters.append(button);
      }
      list.replaceChildren();
      for (const date of dates.filter(d => selected === 'all' || d === selected)) {
        const section = document.createElement('section');
        const heading = document.createElement('h2');
        heading.textContent = date + (date === today ? ' · 今天' : '');
        section.append(heading);
        const grid = document.createElement('div');
        grid.className = 'schedule-grid';
        for (const card of cards.filter(c => c.date === date)) {
          const button = document.createElement('button');
          button.className = 'schedule-card';
          if (card.image) {
            const img = document.createElement('img');
            img.src = card.image; img.alt = ''; img.loading = 'lazy';
            img.onerror = () => img.remove();
            button.append(img);
          }
          if (card.paid || card.bilingual || card.ageRestricted) {
            const badges = document.createElement('span'); badges.className = 'card-badges';
            for (const [enabled, className, label] of [[card.ageRestricted, 'age', '年齡限制'], [card.paid, 'paid', '付費會員'], [card.bilingual, 'bilingual', '雙語']]) {
              if (!enabled) continue;
              const badge = document.createElement('span'); badge.className = 'card-badge ' + className; badge.textContent = label; badges.append(badge);
            }
            button.append(badges);
          }
          const copy = document.createElement('span');
          const title = document.createElement('strong');
          title.textContent = card.title;
          const meta = document.createElement('small');
          meta.textContent = [card.time, card.episode].filter(Boolean).join(' · ');
          copy.append(title, meta); button.append(copy);
          button.onclick = () => open(card);
          grid.append(button);
          if (attach) attach(title, card.title);
        }
        section.append(grid); list.append(section);
      }
    }
    container.append(filters, list); draw();
  }
  return { dateKey, todayKey, parse, render };
});
