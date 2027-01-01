# Anime Desk

本專案採用 **Vibe Coding** 開發方式，透過 **OpenAI Codex** 輔助撰寫、測試與迭代程式碼。

非官方開源客戶端，提供桌面與 Android 版本。桌面版目前為 0.3.3，Android 版為 0.3.3。

Android 提供保留 Plus 的 Standard 版與排除 Plus 的 F-Droid 版。建置與簽章方式見 [Android 說明](mobile/README.md)。

## 語言與動畫名稱

桌面與 Android 預設跟隨系統語言。中文系統使用繁體中文介面，其餘使用英文。可在帳號頁的「語言與名稱」手動切換。

動畫名稱預設跟隨介面語言，也可選擇網站原名或英文。英文名稱透過 Bangumi 公開資料查詢，僅傳送動畫名稱。無法精確比對或連線失敗時保留網站原名。登入與播放頁由巴哈官方網站提供，網站語言由其自行決定。

非官方巴哈姆特動畫瘋桌面客戶端，使用 Electron。首頁、探索、搜尋與作品介紹以官方網頁資料繪製成桌面介面。播放與登入使用官方頁面。

## 啟動

首次啟動會顯示涵蓋動畫瘋與動畫瘋·Plus 的免責聲明。確認後需透過官方頁面登入。程式會定期確認登入狀態，收到明確的未登入回應時會要求重新登入。連線失敗不會直接判定登入失效。

需要 Node.js 22.12 以上。

~~~powershell
npm install
npm start
~~~

更新程式後請關閉舊視窗，再重新執行。

## 插件

* **動畫瘋·Plus**：預設使用提供的 Chrome ZIP 版 3.20.0。插件管理可切換至 2.2.4 使用者腳本或匯入其他腳本。
* Chrome 版已加入 Electron 相容啟動層。播放頁的 Plus 分頁可使用，Chrome 通知、右鍵選單、背景排程及離屏錄影功能可能無法使用。設定頁提供插件設定入口。
* **[B.M] 動畫瘋 封面圖修正**：內建作者的 MIT 授權版本，授權文件位於 **assets/bm-cover/LICENSE**。
* **動畫瘋時間軸預覽**：桌面版可從插件管理匯入 Chrome Web Store 提供的 ZIP，並於播放器時間軸懸停預覽畫面。插件由 KuanHsun 發布；因原套件未附公開再散布授權，專案不包含或重新散布其程式碼，需由使用者自行取得 ZIP。Android 與 F-Droid 版不支援 Chrome 插件。
* 可匯入已解壓縮的 Chrome 插件。Electron 的 Chrome API 支援範圍有限，部分插件功能可能無法使用。
* Plus 腳本使用本機網站儲存空間保存設定，支援 GM_getValue、GM_setValue、GM_info、unsafeWindow。僅匯入信任的腳本。

## 播放頁樣式

**app/player-theme.css** 會在動畫瘋網站頁面載入時注入，統一背景、導覽與彈幕面板配色。可在插件管理關閉。播放器、彈幕及網站登入仍由官方頁面提供。

## 驗證

~~~powershell
npm test
node_modules/.bin/electron scripts/smoke-player.cjs
node_modules/.bin/electron scripts/smoke-chrome-plus.cjs
~~~

播放測試會連線至官方公開播放頁，檢查 CSS 與 Plus 初始化。付費會員查詢使用網站裝置識別與播放服務回傳的 VIP 欄位，登入狀態未同步或查詢失敗時會顯示原因。Google、LINE 登入可能受嵌入式瀏覽器限制。

Plus 2.2.4 使用較早期的網站介面，網站更新可能影響個別功能。腳本來源與作者資訊保留於 **assets/plus/plus.user.js**。

Chrome 版原始資訊保留於 **assets/plus-chrome/manifest.chrome.json**。相容層位於 **assets/plus-chrome/js/desk-worker.js**，可用 **node scripts/prepare-chrome-plus.cjs** 重新產生相容 manifest。

## 下載與建置

請至 GitHub Releases 下載 Windows 可攜版 ZIP 或 Android APK。Android 建置請參閱 mobile/README.md，執行 .\mobile\build-apk.ps1。Windows 可在 npm install 後執行 npm run package:windows。

## 授權與第三方元件

自有程式碼採 MIT 授權，詳見 LICENSE。B.M 封面修正依其 assets/bm-cover/LICENSE 授權。動畫瘋·Plus 2.2.4 與 Chrome 版 3.20.0 保留原作者資訊，原始散布授權尚未確認，均不包含於本專案的 MIT 授權。時間軸預覽插件亦由原作者保留權利，發行檔不含該插件本體。若權利人要求移除或更正，請透過 GitHub Issues 聯絡維護者。使用及再散布第三方元件前，請確認取得所需授權。

## 免責聲明

Anime Desk 為獨立開發的非官方客戶端，與巴哈姆特及動畫瘋無隸屬、合作或背書關係。網站名稱、商標、影音、圖片與其他內容之權利屬各權利人。客戶端僅透過使用者自行登入的官方頁面提供播放與帳號功能，使用者須遵守服務條款及所在地法律。軟體依現況提供，不保證服務可用性、相容性或資料正確性。此聲明不授予第三方權利，也無法保證免除法律責任。

## 歷史版本

舊版 Release 的 Android APK 為保存的歷史測試版。舊標籤提供從 APK 擷取的網頁介面與資產，完整 Android Java 原始碼未保存；目前版本的完整客戶端原始碼位於 main。歷史 APK 使用測試簽章。
