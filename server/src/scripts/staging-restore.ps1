$ErrorActionPreference = 'Stop'
$OutputEncoding = [Text.UTF8Encoding]::new($false)
$secret = Read-Host 'Existing database archive passphrase (local verification only)' -AsSecureString
try {
    @{key=[Net.NetworkCredential]::new('', $secret).Password} | ConvertTo-Json -Compress |
        node (Join-Path $PSScriptRoot 'staging-restore.mjs')
    if ($LASTEXITCODE) { throw 'Database recovery incomplete. Keep migration blocked.' }
} finally {
    $secret.Dispose()
}
