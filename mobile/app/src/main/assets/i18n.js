(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.DeskI18n = api;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  const en = {
    "動畫瘋桌面客戶端": "Anime streaming desktop client",
    "動畫收藏室": "Anime library",
    "上一頁": "Back", "下一頁": "Forward", "重新整理": "Reload",
    "搜尋動畫名稱": "Search anime titles", "登入帳號": "Sign in",
    "正在連線": "Connecting", "主要導覽": "Main navigation",
    "首頁": "Home", "探索": "Discover", "日曆": "Calendar", "收藏": "Collection", "紀錄": "History", "帳號": "Account", "探索動畫": "Discover", "我的動畫": "My anime",
    "觀看紀錄": "Watch history", "插件管理": "Extensions",
    "動畫瘋網站": "Bahamut Anime", "查看作品": "View series",
    "新番日曆": "Broadcast calendar", "小窗播放": "Picture in picture",
    "年齡限制": "Age restricted", "付費會員": "Paid member", "雙語": "Bilingual",
    "檢查更新": "Check for updates", "重新檢查": "Check again", "正在檢查更新…": "Checking for updates…",
    "底部導覽": "Bottom navigation", "取消勾選即可隱藏；至少保留一個分頁。": "Uncheck tabs to hide them. Keep at least one tab visible.",
    "Anime Desk 雙擊跳轉 10 秒（取代官方 5 秒）": "Anime Desk double-tap seek 10 seconds (replaces native 5 seconds)",
    "關閉時保留動畫瘋原生雙擊跳 5 秒；開啟時左側倒退 10 秒、右側快轉 10 秒。設定會在下次開啟播放頁時套用。": "When off, Bahamut's native double-tap seeks 5 seconds. When on, tap left to rewind 10 seconds or right to seek forward 10 seconds. Applies next time the player opens.",
    "尚未檢查更新": "Not checked yet", "目前已是最新版本。": "You are up to date.",
    "發現新版": "Update available", "更新檢查失敗": "Update check failed",
    "此 F-Droid 版本請透過 F-Droid 更新。": "Update this F-Droid edition through F-Droid.",
    "簽章前的舊版無法直接覆蓋安裝，請先解除安裝舊版再安裝新版；解除安裝會清除 App 登入資料。": "This older build has a different signing key. Uninstall it before installing the update; uninstalling clears app sign-in data.",
    "新版 APK 尚未附在 GitHub Release。": "The latest GitHub Release does not include an APK yet.",
    "下載新版 APK": "Download APK", "已開始下載；完成後點通知安裝。": "Download started. Tap its notification to install when complete.",
    "允許安裝未知應用程式後，回到帳號頁再按下載。": "Allow installs from this source, then return and tap Download again.",
    "GitHub Release": "GitHub Releases", "無法開啟 GitHub Release。": "Could not open GitHub Releases.",
    "年齡限制": "Age restricted", "付費會員": "Paid member", "雙語": "Bilingual",
    "全部日期": "All dates", "今天": "Today", "· 今天": "· Today", "外觀": "Appearance", "配色主題": "Color theme",
    "海洋": "Ocean", "紫羅蘭": "Violet", "石墨": "Slate", "像素心跳": "Pixel Heartbeat", "晴空": "Open Sky", "正式版": "Stable", "正式版＋Beta": "Stable + beta", "更新通道": "Update channel", "選擇背景圖片": "Choose background image", "清除自訂背景": "Clear custom background", "支援常見圖片格式，會縮放後儲存在本機。": "Common image formats are supported. The image is resized and stored on this device.", "液態玻璃效果": "Liquid glass",
    "自訂強調色": "Custom accent", "重設強調色": "Reset accent",
    "本季動畫": "This season", "所有動畫": "All anime",
    "前往官方頁面": "Open official page", "← 返回動畫清單": "← Back to catalog",
    "▶ 播放動畫": "▶ Play episode", "作品介紹": "About this series",
    "正在開啟動畫瘋": "Opening Bahamut Anime", "連線至巴哈姆特動畫瘋網站中。": "Connecting to Bahamut Anime.",
    "管理動畫瘋播放頁的擴充功能。變更後會重新整理網站。": "Manage extensions for the player page. Changes reload the site.",
    "桌面播放頁樣式": "Desktop player styling",
    "隱藏網站重複導覽，套用桌面配色與彈幕面板樣式。": "Hide duplicate navigation and style the player and danmaku panel.",
    "啟用桌面播放頁樣式": "Enable desktop player styling",
    "[B.M] 動畫瘋 封面圖修正": "[B.M] Bahamut Anime cover fix",
    "內建": "Built in", "在播放前顯示封面圖。來源為作者公開的 MIT 授權插件。": "Show a cover before playback. This extension is MIT licensed.",
    "查看作者專案": "View author project", "啟用封面圖修正": "Enable cover fix",
    "已整合 Chrome 版 3.20.0。播放頁可開啟 Plus 分頁，部分 Chrome 專用功能可能受限。": "Includes Chrome version 3.20.0. Some Chrome-only features may be limited.",
    "使用 Chrome 版": "Use Chrome version", "開啟插件設定": "Extension settings",
    "使用舊版腳本": "Use legacy script", "匯入其他腳本": "Import script",
    "作者網站": "Author website", "其他 Chrome 插件": "Other Chrome extensions",
    "＋ 匯入資料夾": "+ Import folder", "僅匯入你信任的插件。Electron 支援部分 Chrome 插件 API，部分功能可能無法使用。Plus 腳本模式支援 GM_getValue、GM_setValue 與 GM_info。": "Import only trusted extensions. Some Chrome APIs are unsupported. Plus script mode supports GM_getValue, GM_setValue and GM_info.",
    "帳號與會員": "Account and membership", "透過巴哈姆特官方登入頁管理帳號。": "Manage your account on the official Bahamut sign-in page.",
    "尚未登入": "Not signed in", "登入後自動顯示帳號資訊。": "Account information appears after sign-in.",
    "登入後同步觀看紀錄。": "Sign in to sync watch history.",
    "狀態未知": "Status unknown", "付費會員": "Paid member", "非付費會員": "Free member",
    "前往官方登入": "Official sign-in", "查看官方會員頁": "Membership page",
    "重新偵測": "Check again", "偵測中": "Checking", "正在查詢會員狀態…": "Checking membership…",
    "等待會員查詢。": "Waiting for membership status.",
    "透過動畫瘋播放服務查詢會員狀態。Google 或 LINE 登入可能受嵌入式瀏覽器限制。": "Membership is checked through Bahamut Anime. Google or LINE sign-in may be limited in embedded browsers.",
    "使用系統瀏覽器開啟登入頁": "Open sign-in in system browser",
    "等待網站回應": "Waiting for website", "載入中": "Loading", "尚未匯入其他插件": "No other extensions imported",
    "已啟用": "Enabled", "已停用": "Disabled", "啟用": "Enable", "停用": "Disable", "移除": "Remove",
    "Chrome 版": "Chrome version", "動畫瘋·Plus 使用者腳本": "Anime Plus userscript",
    "使用內建 2.2.4 腳本，部分功能可能受手機版網頁限制。": "Uses the built-in 2.2.4 script. Mobile site limitations may affect some features.",
    "播放頁使用桌面瀏覽模式": "Use desktop playback page",
    "巴哈手機網頁可能只顯示下載 App 提示。變更後重新開啟播放頁。": "The mobile website may show only an app download prompt. Reopen the player after changing this setting.",
    "觀看體驗": "Playback experience", "播放時保持螢幕亮起": "Keep screen on during playback",
    "左右雙擊快轉／倒退 10 秒": "Double-tap to seek 10 seconds",
    "手勢設定會在下次開啟播放頁時套用。": "Gesture settings apply the next time you open the player.",
    "探索新番": "Discover anime", "收藏": "Collection", "紀錄": "History", "帳號": "Account",
    "搜尋": "Search", "搜尋結果": "Search results", "你的動畫，隨時接著看。": "Pick up your anime anytime.",
    "從最近觀看的地方繼續。": "Continue where you left off.",
    "正在載入…": "Loading…", "目前沒有資料。": "No data available.",
    "封面載入中": "Loading cover", "封面無法載入": "Cover unavailable", "暫無封面": "No cover available",
    "已看完": "Completed", "剩餘時間未知": "Time remaining unknown", "播放紀錄": "Playback history",
    "載入更多": "Load more", "載入較早紀錄": "Load older history", "載入失敗，重試": "Failed to load. Retry",
    "載入失敗": "Failed to load", "重試": "Retry", "查看官方帳號": "View official account",
    "正在取得動畫資料…": "Loading anime…", "登入巴哈帳號後即可查看。": "Sign in to view this page.",
    "前往登入": "Sign in", "無法取得觀看紀錄，請確認巴哈登入狀態與網路後重試。": "Could not load history. Check your sign-in and connection, then retry.",
    "無法取得動畫資料。": "Could not load anime data.", "正在取得作品資料…": "Loading series…",
    "網站尚未提供作品介紹。": "No description provided by the website.", "無法取得作品資料，請稍後重試。": "Could not load series details. Please retry.",
    "付費": "Paid", "付費會員限定": "Paid members only",
    "使用前請閱讀免責聲明": "Please read the disclaimer",
    "確定並繼續": "Accept and continue", "離開": "Exit", "離開程式": "Exit app",
    "需要登入動畫瘋": "Bahamut Anime sign-in required", "前往官方登入": "Open official sign-in",
    "登入已失效，請重新登入。": "Your session expired. Please sign in again.",
    "請先登入巴哈姆特動畫瘋帳號。": "Please sign in to Bahamut Anime first.",
    "登入將透過官方頁面進行。": "Sign-in takes place on the official website.",
    "無法確認登入狀態": "Unable to verify sign-in", "目前無法連線確認帳號。": "Unable to connect to verify your account.",
    "請先登入動畫瘋帳號": "Please sign in to Bahamut Anime first",
    "第一集": "First episode", "上一集": "Previous episode", "下一集": "Next episode",
    "語言與名稱": "Language and titles", "介面語言": "Interface language",
    "系統預設": "System default", "繁體中文": "Traditional Chinese", "英文": "English",
    "動畫名稱": "Anime titles", "跟隨介面語言": "Follow interface language",
    "網站原名": "Original website title",
    "英文名稱會查詢 Bangumi 公開資料；找不到時顯示網站原名。": "English titles are looked up on the public Bangumi database. Original titles appear when no match is found.",
    "Anime Desk 是獨立開發的非官方客戶端，與巴哈姆特及動畫瘋無隸屬、合作或背書關係。動畫瘋的商標、影音及圖片權利屬各權利人。": "Anime Desk is an independent, unofficial client and is not affiliated with or endorsed by Bahamut Anime. Trademarks, video and images belong to their respective owners.",
    "動畫瘋·Plus 為第三方插件，權利屬原作者。其功能與相容性不受本專案保證，請自行確認使用與散布授權。": "Anime Plus is a third-party extension owned by its authors. Compatibility is not guaranteed. Please check its license before use or redistribution.",
    "登入與播放由官方網站提供。使用時請遵守網站服務條款及所在地法律。軟體依現況提供，此聲明無法免除依法應負的責任。": "Sign-in and playback are provided by the official website. Follow its terms and applicable laws. The software is provided as is; this notice does not exclude legal liability."
  };
  function resolve(choice, locales) {
    if (choice === 'en' || choice === 'zh-Hant') return choice;
    const first = (Array.isArray(locales) ? locales : [locales]).find(Boolean) || 'en';
    return /^(?:zh|cmn|yue|wuu|hak|nan|gan|hsn)(?:-|_|$)/i.test(first) ? 'zh-Hant' : 'en';
  }
  let language = 'zh-Hant';
  function t(value, lang = language) {
    if (typeof value !== 'string' || lang !== 'en') return value;
    const s = value.trim();
    let result = en[s];
    if (!result) {
      let m;
      if ((m = s.match(/^第 (.+) 集$/))) result = 'Episode ' + m[1];
      else if ((m = s.match(/^其他集數（(\d+)）$/))) result = 'Other episodes (' + m[1] + ')';
      else if ((m = s.match(/^觀看於 (.+)$/))) result = 'Watched ' + m[1];
      else if ((m = s.match(/^約剩餘 (.+)$/))) result = 'Approx. ' + m[1] + ' left';
      else if ((m = s.match(/^剩餘 (.+)$/))) result = m[1] + ' left';
    }
    return result ? value.replace(s, result) : value;
  }
  const textSources = new WeakMap(), attrSources = new WeakMap();
  function translateNode(node) {
    if (node.nodeType === 3) {
      const old = textSources.get(node);
      const source = old && node.nodeValue === old.rendered ? old.source : node.nodeValue;
      const rendered = t(source);
      textSources.set(node, { source, rendered });
      if (node.nodeValue !== rendered) node.nodeValue = rendered;
    } else if (node.nodeType === 1) {
      if (['SCRIPT', 'STYLE'].includes(node.tagName)) return;
      let attrs = attrSources.get(node);
      if (!attrs) { attrs = {}; attrSources.set(node, attrs); }
      for (const key of ['placeholder', 'title', 'aria-label']) {
        if (!node.hasAttribute(key)) continue;
        const current = node.getAttribute(key), old = attrs[key];
        const source = old && current === old.rendered ? old.source : current;
        const rendered = t(source);
        attrs[key] = { source, rendered };
        if (current !== rendered) node.setAttribute(key, rendered);
      }
      for (const child of [...node.childNodes]) translateNode(child);
    }
  }
  let observer;
  function setLanguage(lang) {
    language = lang === 'en' ? 'en' : 'zh-Hant';
    if (typeof document === 'undefined') return;
    document.documentElement.lang = language;
    if (document.body) translateNode(document.body);
  }
  function observe() {
    if (typeof document === 'undefined' || !document.body || observer) return;
    translateNode(document.body);
    observer = new MutationObserver(records => {
      for (const r of records) {
        if (r.type === 'childList') for (const n of r.addedNodes) translateNode(n);
        else translateNode(r.target);
      }
    });
    observer.observe(document.body, { subtree: true, childList: true, characterData: true,
      attributes: true, attributeFilter: ['placeholder', 'title', 'aria-label'] });
  }
  function settings(container, prefs, onChange) {
    container.replaceChildren();
    const heading = document.createElement('h2'); heading.textContent = t('語言與名稱');
    container.append(heading);
    for (const [key, label, options] of [
      ['languageChoice', '介面語言', [['system','系統預設'],['zh-Hant','繁體中文'],['en','英文']]],
      ['titleChoice', '動畫名稱', [['system','跟隨介面語言'],['original','網站原名'],['en','英文']]]
    ]) {
      const row = document.createElement('label');
      row.append(document.createTextNode(t(label) + ' '));
      const select = document.createElement('select');
      for (const [value, name] of options) {
        const option = document.createElement('option'); option.value = value; option.textContent = t(name);
        select.append(option);
      }
      select.value = prefs[key] || 'system';
      select.addEventListener('change', () => onChange(key, select.value));
      row.append(select); container.append(row);
    }
    const note = document.createElement('p');
    note.textContent = t('英文名稱會查詢 Bangumi 公開資料；找不到時顯示網站原名。');
    container.append(note);
  }
  const englishTitles = (choice, lang) => choice === 'en' || (choice !== 'original' && lang === 'en');
  return { resolve, t, setLanguage, observe, settings, englishTitles, getLanguage: () => language };
});
