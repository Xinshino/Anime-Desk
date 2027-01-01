param([switch]$SignFdroid)
$ErrorActionPreference = 'Stop'
$project = $PSScriptRoot
$signing = Join-Path $env:LOCALAPPDATA 'AnimeDeskSigning'
$key = Join-Path $signing 'anime-desk-release.p12'
$passwordFile = Join-Path $signing 'store-password.dpapi'
if (-not (Test-Path $key) -or -not (Test-Path $passwordFile)) {
    throw '找不到本機簽章金鑰或 DPAPI 密碼檔。'
}
$studioJdk = 'C:\Program Files\Android\Android Studio\jbr'
if (-not $env:JAVA_HOME -and (Test-Path "$studioJdk\bin\java.exe")) { $env:JAVA_HOME = $studioJdk }
if (-not $env:ANDROID_HOME) { $env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android\Sdk' }
$tools = Get-ChildItem (Join-Path $env:ANDROID_HOME 'build-tools') -Directory |
    Where-Object Name -Match '^\d+\.\d+\.\d+$' |
    Sort-Object { [version]$_.Name } -Descending | Select-Object -First 1
if (-not $tools) { throw '找不到 Android Build Tools。' }
$secure = Get-Content -Raw $passwordFile | ConvertTo-SecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
    $env:ANIMEDESK_KEYSTORE = $key
    $env:ANIMEDESK_KEY_ALIAS = 'anime-desk'
    $env:ANIMEDESK_STORE_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
    Push-Location $project
    try {
        & .\gradlew.bat :app:assembleStandardRelease :app:assembleFdroidRelease --no-daemon --console=plain
        if ($LASTEXITCODE -ne 0) { throw 'Gradle release 建置失敗。' }
        $out = Join-Path $project 'artifacts'
        New-Item -ItemType Directory -Force $out | Out-Null
        $version = [regex]::Match((Get-Content -Raw '.\app\build.gradle'), "versionName\s+'([^']+)'").Groups[1].Value
        if (-not $version) { throw '找不到 Android 版本。' }
        $standard = Join-Path $out "AnimeDesk-$version-Standard-release.apk"
        $unsigned = Join-Path $out "AnimeDesk-$version-FDroid-unsigned.apk"
        Copy-Item '.\app\build\outputs\apk\standard\release\app-standard-release.apk' $standard -Force
        Copy-Item '.\app\build\outputs\apk\fdroid\release\app-fdroid-release-unsigned.apk' $unsigned -Force
        & "$($tools.FullName)\apksigner.bat" verify $standard
        if ($LASTEXITCODE -ne 0) { throw 'Standard 簽章驗證失敗。' }
        if ($SignFdroid) {
            $signed = Join-Path $out "AnimeDesk-$version-FDroid-dev-signed.apk"
            & "$($tools.FullName)\apksigner.bat" sign --ks $key --ks-key-alias anime-desk --ks-pass env:ANIMEDESK_STORE_PASSWORD --key-pass env:ANIMEDESK_STORE_PASSWORD --out $signed $unsigned
            if ($LASTEXITCODE -ne 0) { throw 'F-Droid 測試版簽章失敗。' }
            & "$($tools.FullName)\apksigner.bat" verify $signed
            if ($LASTEXITCODE -ne 0) { throw 'F-Droid 測試版驗證失敗。' }
        }
        Write-Host "Release APK 已輸出至 $out"
    } finally { Pop-Location }
} finally {
    Remove-Item Env:ANIMEDESK_KEYSTORE,Env:ANIMEDESK_KEY_ALIAS,Env:ANIMEDESK_STORE_PASSWORD -ErrorAction SilentlyContinue
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
    $secure.Dispose()
}
