$ErrorActionPreference='Stop'
$sql=Join-Path $PSScriptRoot 'permissions-rollback.sql'
if((Get-FileHash $sql -Algorithm SHA256).Hash -ne '0DBB9CD7F21D2DCF84946A1F251ABFEA44C6A6BB5A7BDC7D7D9CA94E52198544'){throw 'Candidate hash mismatch'}
$env:PGSSLMODE='verify-full'
if(!$env:PGSSLROOTCERT -or !(Test-Path -LiteralPath $env:PGSSLROOTCERT -PathType Leaf)){throw 'Set PGSSLROOTCERT to the verified staging CA certificate path.'}
if((Get-FileHash -LiteralPath $env:PGSSLROOTCERT -Algorithm SHA256).Hash -ne '700723581420DD1AC98FD7E9AC529F0EF210EADCAF87FC868A3AD7D114C2F3B7'){throw 'Unexpected staging CA certificate'}
$env:PGCLIENTENCODING='UTF8'
$env:PGCONNECT_TIMEOUT='15'
& 'C:\Program Files\PostgreSQL\17\bin\psql.exe' -X -W -v ON_ERROR_STOP=1 -h aws-0-ap-south-1.pooler.supabase.com -p 5432 -U postgres.mkhhridvddijgsgshcam -d postgres -f $sql
if($LASTEXITCODE){throw 'Rehearsal failed. Keep staging closed.'}