# Anime Desk Android

獨立 Android 客戶端，支援 Android 8.0 以上。首頁、搜尋、收藏與觀看紀錄使用自訂介面，播放及登入開啟巴哈官方頁面。底部導覽使用半透明漸層與背景模糊。

首次開啟需確認動畫瘋與 Plus 免責聲明，接著透過官方頁面登入。登入失效時會要求重新登入。連線失敗時會保留既有登入狀態。

## 自動打包

安裝 JDK 17 以上、Android SDK Platform 36.1 和 Build Tools。Windows PowerShell 執行

    .\mobile\build-apk.ps1

輸出位於 `mobile/artifacts/AnimeDesk-0.3.0-Standard-debug.apk`，使用 Android debug 簽章，僅供測試。首次建置需要網路下載 Gradle 與 Android 建置依賴。Android Studio 也可直接開啟 `mobile`。

## 發布與簽章

Windows 本機執行

    .\mobile\build-release.ps1 -SignFdroid

Standard 使用 `tw.anime.desk`，含選用的 Plus 腳本。F-Droid 使用 `tw.anime.desk.fdroid`，不包含 Plus 腳本及其注入實作。兩版可並存，登入資料各自保存。

輸出包含 Standard 正式簽章 APK 與 F-Droid unsigned APK。加上 `-SignFdroid` 會另外產生開發者簽章的 F-Droid 測試 APK。官方 F-Droid 通常自行建置並簽章，應避免以開發者簽章測試版覆蓋官方版。兩者簽章不同時無法直接互相更新。

本機金鑰位於 `%LOCALAPPDATA%\AnimeDeskSigning\anime-desk-release.p12`。密碼以 Windows DPAPI 儲存在同目錄，僅該 Windows 使用者可解密。請勿提交金鑰或密碼。請立即建立可攜加密備份，並將備份與密碼分開安全保存。

目前開發者簽章憑證 SHA-256 為 `1c10a51aba0286aba2bc9606efcaeaafa27f692f3eebb3b297aa2e6b905745f9`。

    .\mobile\backup-signing.ps1 -Destination "D:\SecureBackup\anime-desk-backup.p12"

換機後可使用以下命令還原，腳本會要求輸入備份密碼。備份目錄需先自行建立。

    .\mobile\restore-signing.ps1 -Backup "D:\SecureBackup\anime-desk-backup.p12"

失去正式簽章金鑰將影響同一套件的後續更新。舊版 debug APK 與正式版簽章不同，通常須先移除 debug 版。

F-Droid 送審草稿位於 `fdroid/metadata`，商店描述位於 `fastlane/metadata`。官方收錄仍需審查與建置驗證。詳見 [F-Droid 說明](../fdroid/README.md)。

## 功能與限制

- 觀看紀錄按作品分組，其他集數可展開，封面取自官方播放頁。
- 剩餘時間依帳號斷點與頁面時長估算，資訊不足時顯示未知。完成斷點或剩餘零秒顯示已看完。
- 登入使用 Android WebView 的官方頁面及其 Cookie。部分第三方登入服務可能限制 WebView，系統瀏覽器的登入狀態不會自動匯入。
- 播放器全螢幕會隱藏客戶端介面。實際播放與帳號權限由官方頁面決定。
- 全螢幕自動轉橫向，退出恢復原方向。播放時保持亮屏與左右雙擊跳轉可在帳號頁關閉。
- 播放頁預設使用桌面瀏覽模式，可在帳號頁關閉。網站仍可能限制 WebView 播放。
- 桌面 Chrome 擴充套件無法直接載入 Android WebView。帳號頁可啟用內建動畫瘋·Plus 2.2.4 使用者腳本，部分功能可能受手機網頁限制。封面由客戶端直接讀取官方直式圖片。
- Plus 的第三方授權狀態詳見根目錄的 THIRD_PARTY_NOTICES.md。

