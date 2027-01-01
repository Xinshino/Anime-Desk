# F-Droid 收錄準備

此目錄的 metadata 是供 fdroiddata 提交合併請求使用的草稿。尚未向官方提交或取得收錄核准。

F-Droid 版使用 `fdroid` flavor，套件名稱為 `tw.anime.desk.fdroid`。Plus 的 Java 注入實作與腳本僅存在於 Standard flavor。建置時會移除不使用的桌面資產及 Gradle wrapper JAR，供 F-Droid 的 Gradle 環境建置。

在已設定 Android SDK 與 Gradle 的環境，可執行 `gradle -p mobile :app:assembleFdroidRelease`。未設定 Standard 簽章環境變數時，輸出為 unsigned APK。

此客戶端依賴巴哈姆特動畫瘋服務，metadata 暫列 NonFreeNet，最終分類由 F-Droid 維護者審核。送審前應在 F-Droid 建置環境確認 SDK 與 Gradle 版本可用，並執行實際建置及掃描。

官方簽章與收錄流程參見 https://f-droid.org/docs/Signing_Process/ 和 https://f-droid.org/docs/Submitting_to_F-Droid_Quick_Start_Guide/。
