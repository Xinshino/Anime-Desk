// Keep only membership flags from the site's response. Never return stream data.
function parseVipResponse(payload) {
  if (!payload || typeof payload !== 'object') return { kind: 'unrecognized' };
  const bit = value => value === 0 || value === '0' || value === false ? 0
    : value === 1 || value === '1' || value === true ? 1 : null;
  for (const data of [payload.data?.data, payload.data, payload]) {
    if (!data || typeof data !== 'object') continue;
    const vip = bit(data.vip);
    const login = bit(data.login ?? payload.login);
    if (vip !== null) return { kind: 'ok', vip, login };
  }
  return { kind: payload.error ? 'site-error' : 'unrecognized' };
}

// Run in the official page's session. Use the site's device ID and a real
// episode link. Only the VIP/login flags leave the page.
async function querySiteMembership(parse) {
  if (location.origin !== 'https://ani.gamer.com.tw') return { kind: 'wrong-page' };
  try {
    async function refreshDevice(previous) {
      const params = new URLSearchParams({ id: previous || '' });
      const response = await fetch('/ajax/getdeviceid.php?' + params, {
        credentials: 'same-origin', signal: AbortSignal.timeout(12000)
      });
      if (!response.ok) return '';
      const data = await response.json();
      if (typeof data.deviceid !== 'string' || !data.deviceid) return '';
      if (window.animefun?.setStorageItem) window.animefun.setStorageItem('ANIME_deviceid', data.deviceid);
      else localStorage.setItem('ANIME_deviceid', data.deviceid);
      return data.deviceid;
    }
    let device = window.animefun?.getdeviceid?.() || localStorage.getItem('ANIME_deviceid');
    if (!device) {
      device = await refreshDevice('');
      if (!device) return { kind: 'device-error' };
    }
    const page = new URL(location.href);
    let sn = page.pathname === '/animeVideo.php' ? page.searchParams.get('sn') : '';
    if (!/^\d+$/.test(sn || '')) {
      for (const a of document.querySelectorAll('a[href*="animeVideo.php"]')) {
        const u = new URL(a.getAttribute('href'), location.href);
        if (u.origin === location.origin && u.pathname === '/animeVideo.php' && /^\d+$/.test(u.searchParams.get('sn') || '')) {
          sn = u.searchParams.get('sn'); break;
        }
      }
    }
    if (!/^\d+$/.test(sn || '')) return { kind: 'no-episode' };
    async function requestToken(id) {
      const params = new URLSearchParams({ sn, device: id });
      const response = await fetch('/ajax/token.php?' + params, {
        credentials: 'same-origin', cache: 'no-store', signal: AbortSignal.timeout(12000)
      });
      return response.ok ? await response.json() : { error: true };
    }
    let payload = await requestToken(device);
    if (Number(payload?.error?.code) === 1007) {
      device = await refreshDevice(device);
      if (!device) return { kind: 'device-error' };
      payload = await requestToken(device);
      if (Number(payload?.error?.code) === 1007) return { kind: 'device-error' };
    }
    return parse(payload);
  } catch { return { kind: 'network-error' }; }
}
module.exports = { parseVipResponse, querySiteMembership };
