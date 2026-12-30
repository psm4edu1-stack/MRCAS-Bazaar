// Run through staging-backup.ps1. Never send dump bytes through a PowerShell text pipeline.
import { spawnSync } from 'node:child_process';
import { createHash, randomBytes, randomInt } from 'node:crypto';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const folder = 'C:/Users/RAJA/Desktop/MRCAS-Supabase-Backup-20261230-080638';
const pg = 'C:/Program Files/PostgreSQL/18/bin/';
const gpg = 'C:/Program Files/Git/usr/bin/gpg.exe';
const digest = b => createHash('sha256').update(b).digest('hex');
const random = () => randomBytes(32).toString('hex');
const env = Object.fromEntries(Object.entries(process.env).filter(([k]) => !/^PG/i.test(k)));
function run(exe, args, input, vars = env) {
  const result = spawnSync(exe, args, {
    stdio:exe.endsWith('pg_ctl.exe') ? 'ignore' : 'pipe',
    input, env:vars, windowsHide:true, maxBuffer:128*1024*1024, timeout:180000,
  });
  if (result.status !== 0 || result.error) throw Error('Command failed: '+exe);
  return result.stdout;
}
function crypt(key, data, decrypt = false) {
  const mode = decrypt ? ['--decrypt'] : ['--cipher-algo','AES256','--symmetric'];
  return run(gpg, ['--no-options','--batch','--no-symkey-cache','--pinentry-mode','loopback',
    '--passphrase-fd','0','--output','-',...mode], Buffer.concat([Buffer.from(key+'\n'),data]));
}
function archive(connection, key) {
  const home = mkdtempSync(join(tmpdir(),'mrcas-gpg-'));
  env.GNUPGHOME = home.replaceAll('\\','/').replace(/^([A-Za-z]):/, (_,drive) => '/'+drive.toLowerCase());
  try {
    return verifiedArchive(connection,key);
  } finally {
    run('C:/Program Files/Git/usr/bin/gpgconf.exe',['--kill','gpg-agent']);
    rmSync(home,{recursive:true,force:true,maxRetries:5});
    delete env.GNUPGHOME;
  }
}
function verifiedArchive(connection, key) {
  const sample = randomBytes(4096);
  if (!crypt(key, crypt(key, sample), true).equals(sample)) throw Error('Encryption check failed');
  const dump = run(pg+'pg_dump.exe',['-w','-Fc','--lock-wait-timeout=10s'],undefined,
    {...env,...connection,PGOPTIONS:'-c default_transaction_read_only=on',PGCONNECT_TIMEOUT:'10'});
  if (dump.subarray(0,5).toString() !== 'PGDMP') throw Error('Invalid archive');
  const encrypted = crypt(key,dump);
  const restored = crypt(key,encrypted,true);
  if (!restored.equals(dump)) throw Error('Archive mismatch');
  // Decode all entries into the Windows null device. No SQL is executed.
  run(pg+'pg_restore.exe',['--exit-on-error','--file=NUL'],restored);
  return encrypted;
}
function selfTest() {
  const root = mkdtempSync(join(tmpdir(),'mrcas-archive-'));
  const data = join(root,'data'), port = String(randomInt(49000,61000));
  const password = random(), pw = join(root,'pw');
  let started = false;
  try {
    writeFileSync(pw,password,{flag:'wx'});
    run(pg+'initdb.exe',['-D',data,'-U','fixture','-A','scram-sha-256','--pwfile='+pw,'--no-locale','-E','UTF8']);
    run(pg+'pg_ctl.exe',['-D',data,'-l',join(root,'log'),'-o','-h 127.0.0.1 -p '+port,'-w','start']);
    started = true;
    const local = {PGUSER:'fixture',PGPASSWORD:password,PGHOST:'127.0.0.1',PGPORT:port,PGDATABASE:'postgres'};
    run(pg+'psql.exe',['-X','-w','-c','CREATE TABLE sample AS SELECT generate_series(1,50) AS n'],undefined,{...env,...local});
    archive(local,random());
    console.log('Synthetic encryption, dump, decryption and archive decoding passed.');
  } finally {
    if (started) run(pg+'pg_ctl.exe',['-D',data,'-m','fast','-w','stop']);
    rmSync(root,{recursive:true,force:true});
  }
}
function backup() {
  const ca = join(folder,'prod-ca-2021.crt');
  if (digest(readFileSync(ca)) !== '700723581420dd1ac98fd7e9ac529f0ef210eadcaf87fc868a3ad7d114c2f3b7')
    throw Error('Certificate changed');
  const { password,key } = JSON.parse(readFileSync(0,'utf8'));
  if (!password || !key || key.length<24 || /[\r\n\0]/.test(key) || key===password) throw Error('Invalid input');
  const bytes = archive({PGHOST:'aws-0-ap-south-1.pooler.supabase.com',PGPORT:'5432',
    PGDATABASE:'postgres',PGUSER:'postgres.mkhhridvddijgsgshcam',PGPASSWORD:password,
    PGSSLMODE:'verify-full',PGSSLROOTCERT:ca,PGGSSENCMODE:'disable'},key);
  const name = 'staging-'+Date.now()+'.dump.gpg';
  const path = join(folder,name);
  writeFileSync(path,bytes,{flag:'wx',flush:true});
  if (digest(readFileSync(path)) !== digest(bytes)) throw Error('Disk verification failed');
  writeFileSync(path+'.sha256',digest(bytes)+'  '+name+'\n',{flag:'wx'});
  console.log('Verified encrypted logical database archive:',name);
}
try {
  if (process.argv[2]==='--self-test') selfTest();
  else if (process.argv[2]==='--backup') backup();
  else throw Error('Use the PowerShell wrapper');
} catch (error) {
  console.error(error.message.startsWith('Command failed: ') ? error.message : 'Backup validation failed.');
  process.exitCode=1;
}
