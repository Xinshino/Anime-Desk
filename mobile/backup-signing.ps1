param([Parameter(Mandatory=$true)][string]$Destination)
$ErrorActionPreference = 'Stop'
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..')).TrimEnd('\') + '\'
$dest = [IO.Path]::GetFullPath($Destination)
if ($dest.StartsWith($root, [StringComparison]::OrdinalIgnoreCase)) { throw '備份必須放在專案資料夾外。' }
if (Test-Path $dest) { throw '目的檔案已存在，請選擇新的檔名。' }
$dir = Join-Path $env:LOCALAPPDATA 'AnimeDeskSigning'
$key = Join-Path $dir 'anime-desk-release.p12'
$secure = Get-Content -Raw (Join-Path $dir 'store-password.dpapi') | ConvertTo-SecureString
$first = Read-Host '設定可攜備份密碼' -AsSecureString
$second = Read-Host '再次輸入備份密碼' -AsSecureString
$p1 = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($first)
$p2 = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($second)
$p0 = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($secure)
try {
    $env:ANIMEDESK_BACKUP_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($p1)
    if ($env:ANIMEDESK_BACKUP_PASSWORD.Length -lt 12 -or
        $env:ANIMEDESK_BACKUP_PASSWORD -cne [Runtime.InteropServices.Marshal]::PtrToStringBSTR($p2)) {
        throw '備份密碼至少需 12 字元，且兩次輸入必須相同。'
    }
    $env:ANIMEDESK_STORE_PASSWORD = [Runtime.InteropServices.Marshal]::PtrToStringBSTR($p0)
    $keytool = 'C:\Program Files\Android\Android Studio\jbr\bin\keytool.exe'
    $argsList = @('-importkeystore','-srckeystore',$key,'-srcstoretype','PKCS12','-srcalias','anime-desk',
        '-srcstorepass:env','ANIMEDESK_STORE_PASSWORD','-srckeypass:env','ANIMEDESK_STORE_PASSWORD',
        '-destkeystore',$dest,'-deststoretype','PKCS12','-destalias','anime-desk',
        '-deststorepass:env','ANIMEDESK_BACKUP_PASSWORD','-destkeypass:env','ANIMEDESK_BACKUP_PASSWORD','-noprompt')
    & $keytool @argsList
    if ($LASTEXITCODE -ne 0) { throw '備份失敗。' }
    Write-Host "已建立加密備份 $dest"
} finally {
    Remove-Item Env:ANIMEDESK_STORE_PASSWORD,Env:ANIMEDESK_BACKUP_PASSWORD -ErrorAction SilentlyContinue
    foreach ($p in @($p0,$p1,$p2)) { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p) }
    $secure.Dispose(); $first.Dispose(); $second.Dispose()
}
