param([switch]$SelfTest)
$ErrorActionPreference='Stop'
$OutputEncoding=[Text.UTF8Encoding]::new($false)
$env:MRCAS_PG17_BIN=Join-Path $env:TEMP 'mrcas-pg17-eee13fe41a3249cdaf10da4ca09f093f\node_modules\@embedded-postgres\windows-x64\native\bin'
$runner=Join-Path $PSScriptRoot 'rehearse17.mjs'
if($SelfTest){node $runner --synthetic; exit $LASTEXITCODE}
function Read-ArchiveKey([string]$Prompt) {
    $value=Read-Host $Prompt -AsSecureString
    try{return [Net.NetworkCredential]::new('', $value).Password}
    finally{$value.Dispose()}
}
try {
    $dbKey=Read-ArchiveKey 'Existing database archive passphrase'
    $storageKey=Read-ArchiveKey 'Existing Storage archive passphrase'
    @{dbKey=$dbKey;storageKey=$storageKey} | ConvertTo-Json -Compress | node $runner --archives
    if($LASTEXITCODE){throw 'Recovery gate remains closed. Review the non-secret status above.'}
} finally {
    $dbKey=$null
    $storageKey=$null
}
