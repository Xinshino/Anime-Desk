param([Parameter(Mandatory=$true)][string]$Backup)
$ErrorActionPreference = 'Stop'
$dir = Join-Path $env:LOCALAPPDATA 'AnimeDeskSigning'
$key = Join-Path $dir 'anime-desk-release.p12'
$secret = Join-Path $dir 'store-password.dpapi'
if ((Test-Path $key) -or (Test-Path $secret)) { throw '簽章檔已存在，請先自行安全備份。' }
$secure = Read-Host '輸入可攜備份密碼' -AsSecureString
$ptr = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
    $env:ANIMEDESK_STORE_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($ptr)
    $keytool = 'C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe'
    & $keytool -list -keystore $Backup -storetype PKCS12 -alias anime-desk -storepass:env ANIMEDESK_STORE_PASSWORD | Out-Null
    if ($LASTEXITCODE -ne 0) { throw '備份驗證失敗。' }
    New-Item -ItemType Directory -Force $dir | Out-Null
    Copy-Item -LiteralPath $Backup -Destination $key
    [IO.File]::WriteAllText($secret, (ConvertFrom-SecureString $secure), [Text.UTF8Encoding]::new($false))
    Write-Host "已還原至 $dir"
} finally {
    Remove-Item Env:ANIMEDESK_STORE_PASSWORD -ErrorAction SilentlyContinue
    [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($ptr)
    $secure.Dispose()
}
