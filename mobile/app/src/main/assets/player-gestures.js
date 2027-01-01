(function () {
  if (window.__animeDeskGestures) return;
  window.__animeDeskGestures = true;
  let start = null, last = null, toastTimer;
  function playerVideo(target) {
    if (!(target instanceof Element) || !target.matches('video')) return null;
    const player = target.closest('.video-js');
    if (!player || player.matches('.vjs-ad-playing,.vjs-ad-loading,.vjs-ima3-ad-playing')
      || player.querySelector('.R18,.video-cover-ncc') || !Number.isFinite(target.duration)
      || target.duration < 120) return null;
    return { player, video: target };
  }
  function feedback(player, direction) {
    let el = player.querySelector('.desk-seek-feedback');
    if (!el) {
      el = document.createElement('div');
      el.className = 'desk-seek-feedback';
      el.setAttribute('aria-hidden', 'true');
      Object.assign(el.style, { position:'absolute', top:'35%', zIndex:'20', pointerEvents:'none',
        background:'#142338dc', color:'#e6fff8', padding:'10px 15px', borderRadius:'18px',
        font:'600 16px sans-serif', border:'1px solid #78eadb80' });
      player.append(el);
    }
    el.style.left = direction < 0 ? '12%' : 'auto';
    el.style.right = direction > 0 ? '12%' : 'auto';
    el.textContent = direction < 0 ? '−10 秒' : '+10 秒';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.remove(), 650);
  }
  document.addEventListener('touchstart', e => {
    const t = e.changedTouches[0];
    start = t ? { x:t.clientX, y:t.clientY } : null;
  }, { capture:true, passive:true });
  document.addEventListener('touchend', e => {
    const t = e.changedTouches[0], item = playerVideo(e.target);
    if (!t || !start || !item || Math.hypot(t.clientX-start.x, t.clientY-start.y) > 24) {
      last = null; start = null; return;
    }
    start = null;
    const rect = item.player.getBoundingClientRect(), x = (t.clientX-rect.left)/rect.width;
    const direction = x < .4 ? -1 : x > .6 ? 1 : 0;
    if (!direction) { last = null; return; }
    const now = Date.now();
    if (last && last.player === item.player && last.direction === direction && now-last.time < 320) {
      e.preventDefault(); e.stopImmediatePropagation();
      item.video.currentTime = Math.max(0, Math.min(item.video.duration, item.video.currentTime + direction*10));
      feedback(item.player, direction);
      last = null;
    } else last = { player:item.player, direction, time:now };
  }, { capture:true, passive:false });
})();
