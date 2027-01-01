[CmdletBinding(DefaultParameterSetName='Archive')]
param(
 [Parameter(ParameterSetName='Fixture',Mandatory)][switch]$SelfTest,
 [Parameter(ParameterSetName='Archive',Mandatory)][ValidatePattern('^staging-[0-9]{13}\.dump\.gpg$')][string]$Archive
)
$ErrorActionPreference='Stop'
$OutputEncoding=[Text.UTF8Encoding]::new($false)
$env:MRCAS_PG17_BIN='C:\Program Files\PostgreSQL\17\bin'
$runner=Join-Path $PSScriptRoot 'check-shop-backup.mjs'
if($SelfTest){node $runner --fixture;exit $LASTEXITCODE}
$secret=Read-Host 'Database archive passphrase (local only)' -AsSecureString
try{
 @{key=[Net.NetworkCredential]::new('', $secret).Password} | ConvertTo-Json -Compress | node $runner $Archive
 if($LASTEXITCODE){throw 'Local recovery incomplete. Keep migration blocked.'}
}finally{$secret.Dispose()}
