function progressKey(account, url) {
  try {
    const u = new URL(url);
    const sn = u.searchParams.get('sn');
    return /^[a-z][a-z0-9]{1,11}$/i.test(account || '') &&
      u.origin === 'https://ani.gamer.com.tw' && u.pathname === '/animeVideo.php' && /^\d+$/.test(sn || '')
      ? account.toLowerCase() + ':' + sn : '';
  } catch { return ''; }
}

function validProgress(value) {
  if (!value || !Number.isFinite(value.current) || !Number.isFinite(value.duration) ||
      value.duration < 120 || value.duration > 86400 || value.current < 0 ||
      value.current > value.duration + 1) return null;
  return { current: Math.min(value.current, value.duration), duration: value.duration };
}

// The history API may attach a breakpoint to the latest video of a series.
// Only associate it with the video it identifies.
function historyCheckpoints(data) {
  const result = {};
  function add(value, fallbackSn) {
    if (!value || typeof value !== 'object') return;
    const sn = String(value.videoSn || fallbackSn || '');
    const point = value.breakPoint ?? value.breakpoint;
    if (!/^\d+$/.test(sn) || typeof point !== 'number' || !Number.isFinite(point)) return;
    if (point === -1 || point >= 0) result[sn] = { position: point, complete: point === -1 };
  }
  for (const item of Array.isArray(data?.history) ? data.history : []) {
    add(item.breakPoint ?? item.breakpoint, item.videoSn);
    for (const entry of Array.isArray(item.history) ? item.history : []) {
      add(entry.breakPoint ?? entry.breakpoint, entry.videoSn);
    }
  }
  return result;
}

module.exports = { progressKey, validProgress, historyCheckpoints };
