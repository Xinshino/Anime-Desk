(function (root, factory) {
  const api = factory(typeof module === 'object' && module.exports
    ? require('opencc-js/t2cn') : root.OpenCC);
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DeskTitles = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (opencc) {
  const simplify = opencc?.Converter({ from: 'tw', to: 'cn' }) || (s => s);
  const normalize = s => simplify(String(s || '')).normalize('NFKC').toLowerCase().replace(/[\s\p{P}\p{S}]/gu, '');
  function selectTitle(title, results) {
    const key = normalize(title);
    if (!key || !Array.isArray(results)) return '';
    for (const item of results) {
      const box = Array.isArray(item.infobox) ? item.infobox : [];
      const aliases = box.filter(x => ['别名', '別名'].includes(x.key))
        .flatMap(x => Array.isArray(x.value) ? x.value.map(v => v.v) : [x.value]);
      const names = [item.name, item.name_cn, ...aliases];
      if (!names.some(n => normalize(n) === key)) continue;
      const english = aliases.find(n => typeof n === 'string' && /[A-Za-z]{3}/.test(n) &&
        /^[\x20-\x7e]+$/.test(n) && !/^https?:/i.test(n));
      if (english) return english;
    }
    return '';
  }
  let enabled = false, generation = 0, running = false;
  const cache = new Map(), queue = [];
  let observer;
  function configure(useEnglish) {
    enabled = !!useEnglish;
    generation++;
    observer?.disconnect();
  }
  async function pump() {
    if (running) return;
    running = true;
    try {
      while (queue.length) {
        const job = queue.shift();
        if (!enabled || job.generation !== generation || !job.el.isConnected) continue;
        let translated = cache.get(job.title);
        if (translated === undefined) {
          try {
            const raw = await job.request(job.title);
            translated = selectTitle(job.title, JSON.parse(raw).data);
            cache.set(job.title, translated);
          } catch { translated = ''; }
          await new Promise(resolve => setTimeout(resolve, 1100));
        }
        if (translated && enabled && job.generation === generation && job.el.isConnected &&
            job.el.textContent === job.title) job.el.textContent = translated;
      }
    } finally { running = false; }
  }
  function attach(el, title, request) {
    if (!enabled || !el || !/[\u3400-\u9fff]/.test(title || '')) return;
    const job = { el, title, request, generation };
    if (typeof IntersectionObserver === 'undefined') { queue.push(job); void pump(); return; }
    if (!observer) observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        observer.unobserve(entry.target);
        queue.push(entry.target.deskTitleJob);
        void pump();
      }
    });
    el.deskTitleJob = job;
    observer.observe(el);
  }
  return { selectTitle, configure, attach };
});
