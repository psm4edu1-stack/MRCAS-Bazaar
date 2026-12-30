[CmdletBinding(DefaultParameterSetName='Backup')]
param(
    [Parameter(ParameterSetName='Test')][switch]$SelfTest,
    [Parameter(ParameterSetName='Verify')][ValidatePattern('^storage-[0-9]{13}\.gpg$')][string]$Verify
)
$ErrorActionPreference = 'Stop'
$scriptPath = Join-Path $PSScriptRoot 'staging-storage.mjs'
if ($SelfTest) {
    node $scriptPath --self-test
    exit $LASTEXITCODE
}
$folder = 'C:\Users\RAJA\Desktop\MRCAS-Supabase-Backup-20261230-080638'
$acl = Get-Acl -LiteralPath $folder
$me = [Security.Principal.WindowsIdentity]::GetCurrent().User.Value
$trusted = @($me,'S-1-5-18','S-1-5-32-544')
if ($acl.GetOwner([Security.Principal.SecurityIdentifier]).Value -ne $me -or
    ((Get-Item -LiteralPath $folder).Attributes -band [IO.FileAttributes]::ReparsePoint)) {
    throw 'Unexpected backup folder owner or redirected folder.'
}
foreach ($rule in $acl.GetAccessRules($true,$true,[Security.Principal.SecurityIdentifier])) {
    if ($rule.AccessControlType -eq 'Allow' -and $rule.IdentityReference.Value -notin $trusted) {
        throw 'Unexpected access to backup folder.'
    }
}
function Read-PrivateValue([string]$Prompt) {
    $secret = Read-Host $Prompt -AsSecureString
    try { return [Net.NetworkCredential]::new('', $secret).Password }
    finally { $secret.Dispose() }
}
$OutputEncoding = [Text.UTF8Encoding]::new($false)
try {
    $key = Read-PrivateValue 'Storage archive passphrase saved in your password manager'
    if ($Verify) {
        @{key=$key} | ConvertTo-Json -Compress | node $scriptPath --verify $Verify
    } else {
        if ($key.Length -lt 24 -or $key -cne (Read-PrivateValue 'Confirm archive passphrase')) {
            throw 'Use matching passphrases of at least 24 characters.'
        }
        $password = Read-PrivateValue 'Staging database password'
        $apiKey = Read-PrivateValue 'Staging Supabase secret API key or legacy service_role key'
        @{key=$key;password=$password;apiKey=$apiKey} | ConvertTo-Json -Compress | node $scriptPath --backup
    }
    if ($LASTEXITCODE) { throw 'Storage verification incomplete. Do not proceed to migration.' }
} finally {
    $key = $null
    $password = $null
    $apiKey = $null
}
