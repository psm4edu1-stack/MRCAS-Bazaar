param([switch]$SelfTest)
$ErrorActionPreference = 'Stop'
$folder = 'C:\Users\RAJA\Desktop\MRCAS-Supabase-Backup-20261230-080638'
$acl = Get-Acl -LiteralPath $folder
$me = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
$trusted = @($me, 'S-1-5-18', 'S-1-5-32-544')
if ($acl.GetOwner([Security.Principal.SecurityIdentifier]).Value -ne $me -or
    ((Get-Item -LiteralPath $folder).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
    throw 'Unexpected folder owner or redirected folder.'
}
foreach ($rule in $acl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])) {
    if ($rule.AccessControlType -eq 'Allow' -and $rule.IdentityReference.Value -notin $trusted) {
        throw 'Unexpected access to backup folder.'
    }
}
$scriptPath = Join-Path $PSScriptRoot 'staging-backup.mjs'
if ($SelfTest) {
    node $scriptPath --self-test
    exit $LASTEXITCODE
}
function Read-PrivateValue([string]$Prompt) {
    $secret = Read-Host $Prompt -AsSecureString
    try { return [Net.NetworkCredential]::new('', $secret).Password }
    finally { $secret.Dispose() }
}
$OutputEncoding = [Text.UTF8Encoding]::new($false)
try {
    $key = Read-PrivateValue 'Separate long backup passphrase saved in your password manager'
    if ($key.Length -lt 24 -or $key -cne (Read-PrivateValue 'Confirm backup passphrase')) {
        throw 'Use matching passphrases of at least 24 characters.'
    }
    $password = Read-PrivateValue 'Staging database password'
    if (!$password -or $key -ceq $password) { throw 'Use distinct credentials.' }
    @{ password=$password; key=$key } | ConvertTo-Json -Compress | node $scriptPath --backup
    if ($LASTEXITCODE) { throw 'Backup incomplete.' }
} finally {
    $key = $null
    $password = $null
}
