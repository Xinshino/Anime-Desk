$ErrorActionPreference = 'Stop'
$project = $PSScriptRoot
$studioJdk = 'C:\Program Files\Android\Android Studio\jbr'
if (-not $env:JAVA_HOME -and (Test-Path "$studioJdk\bin\java.exe")) {
    $env:JAVA_HOME = $studioJdk
}
if (-not $env:ANDROID_HOME) {
    $env:ANDROID_HOME = Join-Path $env:LOCALAPPDATA 'Android\Sdk'
}
if (-not (Test-Path "$env:ANDROID_HOME\platforms\android-36.1\android.jar")) {
    throw '請先安裝 Android SDK Platform 36.1，或設定 ANDROID_HOME。'
}
Push-Location $project
try {
    & .\gradlew.bat :app:assembleStandardDebug --console=plain
    if ($LASTEXITCODE -ne 0) { throw "Gradle 編譯失敗，結束碼 $LASTEXITCODE" }
    $output = Join-Path $project 'artifacts'
    New-Item -ItemType Directory -Force -Path $output | Out-Null
    $apk = Join-Path $output 'AnimeDesk-0.3.0-Standard-debug.apk'
    Copy-Item -LiteralPath '.\app\build\outputs\apk\standard\debug\app-standard-debug.apk' -Destination $apk -Force
    Write-Host "APK 已輸出至 $apk"
} finally {
    Pop-Location
}
