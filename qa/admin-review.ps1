$secret = Read-Host 'Disposable ASCII test password (12-128 characters)' -AsSecureString
try {
    [System.Net.NetworkCredential]::new('', $secret).Password | node "$PSScriptRoot/admin-review.mjs"
} finally {
    $secret.Dispose()
}
