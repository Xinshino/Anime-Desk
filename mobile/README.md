# Anime Desk Android

獨立 Android 客戶端，支援 Android 8.0 以上。首頁、搜尋、收藏與觀看紀錄使用自訂介面，播放及登入開啟巴哈官方頁面。底部導覽使用半透明漸層與背景模糊。

首次開啟需確認動畫瘋與 Plus 免責聲明，接著透過官方頁面登入。登入失效時會要求重新登入。連線失敗時會保留既有登入狀態。

## 自動打包

安裝 JDK 17 以上、Android SDK Platform 36.1 和 Build Tools。Windows PowerShell 執行

    .\mobile\build-apk.ps1

輸出位於 `mobile/artifacts/AnimeDesk-0.2.5-debug.apk`，使用 Android debug 簽章，可側載測試。首次建置需要網路下載 Gradle 與 Android 建置依賴。Android Studio 也可直接開啟 `mobile`。

## 功能與限制

- 觀看紀錄按作品分組，其他集數可展開，封面取自官方播放頁。
- 剩餘時間依帳號斷點與頁面時長估算，資訊不足時顯示未知。完成斷點或剩餘零秒顯示已看完。
- 登入使用 Android WebView 的官方頁面及其 Cookie。部分第三方登入服務可能限制 WebView，系統瀏覽器的登入狀態不會自動匯入。
- 播放器全螢幕會隱藏客戶端介面。實際播放與帳號權限由官方頁面決定。
- 全螢幕自動轉橫向，退出恢復原方向。播放時保持亮屏與左右雙擊跳轉可在帳號頁關閉。
- 播放頁預設使用桌面瀏覽模式，可在帳號頁關閉。網站仍可能限制 WebView 播放。
- 桌面 Chrome 擴充套件無法直接載入 Android WebView。帳號頁可啟用內建動畫瘋·Plus 2.2.4 使用者腳本，部分功能可能受手機網頁限制。封面由客戶端直接讀取官方直式圖片。
- 此 APK 為測試簽章版本。正式發布需要自行管理 release 簽章。

