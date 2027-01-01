// Run via staging-storage.ps1. Read current objects only. No upload/restore endpoint.
import { spawnSync } from 'node:child_process';
import { createHash, randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync, mkdtempSync, rmSync } from 'node:fs';
import { get } from 'node:https';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import pg from 'pg';

const folder = 'C:/Users/RAJA/Desktop/MRCAS-Supabase-Backup-20261230-080638';
const ref = 'mkhhridvddijgsgshcam';
const visibility = { 'custom-references':false, 'product-media':true, 'site-assets':true };
const maxBytes = 192 * 1024 * 1024;
const hash = bytes => createHash('sha256').update(bytes).digest('hex');
function check(ok) {
  if (!ok) throw Error('Storage coverage check failed');
}

async function inventory(password) {
  const ca = readFileSync(join(folder,'prod-ca-2021.crt'));
  check(hash(ca)==='700723581420dd1ac98fd7e9ac529f0ef210eadcaf87fc868a3ad7d114c2f3b7');
  const db = new pg.Client({
    host:'aws-0-ap-south-1.pooler.supabase.com', port:5432,
    database:'postgres', user:'postgres.'+ref, password,
    connectionTimeoutMillis:10000, statement_timeout:30000,
    ssl:{ca:ca.toString(),rejectUnauthorized:true},
  });
  try {
    await db.connect();
    await db.query('BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY');
    await db.query('SET LOCAL row_security = off'); // Fail if RLS would hide rows.
    const buckets = (await db.query('SELECT * FROM storage.buckets ORDER BY id')).rows;
    const objects = (await db.query('SELECT * FROM storage.objects ORDER BY bucket_id,name')).rows;
    await db.query('ROLLBACK');
    // Reads can change access timestamps. Preserve everything else in the encrypted manifest.
    for (const row of objects) delete row.last_accessed_at;
    return {buckets,objects};
  } finally { await db.end(); }
}

function objectPath(row) {
  const parts = row.name.split('/');
  check(parts.every(p => p && p!=='.' && p!=='..' && !/[\\\x00-\x1f]/.test(p)));
  return row.bucket_id+'/'+parts.map(encodeURIComponent).join('/');
}

function validate({buckets,objects}) {
  check(buckets.length===3 && isDeepStrictEqual(Object.fromEntries(buckets.map(b=>[b.id,b.public])),visibility));
  const paths = new Set();
  let total = 0;
  for (const row of objects) {
    check(Object.hasOwn(visibility,row.bucket_id) && !row.archived_at && !row.is_delete_marker);
    const path = objectPath(row);
    check(!paths.has(path));
    paths.add(path);
    const size = row.metadata.size;
    check(Number.isSafeInteger(size) && size>=0 && (total+=size)<=maxBytes);
  }
}

// Native HTTPS preserves encoded bytes and does not follow redirects with credentials.
async function download(row,apiKey) {
  const headers = {apikey:apiKey,'Accept-Encoding':'identity','Cache-Control':'no-cache'};
  if (!apiKey.startsWith('sb_secret_')) headers.Authorization = 'Bearer '+apiKey;
  const url = 'https://'+ref+'.supabase.co/storage/v1/object/'+objectPath(row);
  const res = await new Promise((resolve,reject) => {
    get(url,{headers,signal:AbortSignal.timeout(60000),rejectUnauthorized:true},resolve).on('error',reject);
  });
  try {
    check(res.statusCode===200);
    const etag = row.metadata.eTag || row.metadata.etag;
    if (etag) check(res.headers.etag?.replaceAll('"','')===etag.replaceAll('"',''));
    const chunks = [];
    let size = 0;
    for await (const bytes of res) {
      check((size+=bytes.length)<=row.metadata.size);
      chunks.push(bytes);
    }
    return Buffer.concat(chunks);
  } finally { res.destroy(); }
}

// Binary layout: one UTF-8 JSON manifest line, then original bytes in manifest order.
export async function capture(list,read) {
  const before = await list();
  validate(before);
  const chunks = [], checksums = [];
  for (const row of before.objects) {
    const bytes = await read(row);
    check(bytes.length===row.metadata.size);
    chunks.push(bytes);
    checksums.push(hash(bytes));
  }
  check(isDeepStrictEqual(before,await list()));
  const manifest = {format:1,ref,created:new Date().toISOString(),...before,checksums};
  return Buffer.concat([Buffer.from(JSON.stringify(manifest)+'\n'),...chunks]);
}

export function recover(data,receive = () => {}) {
  let offset = data.indexOf(10)+1;
  check(offset>0);
  const manifest = JSON.parse(data.subarray(0,offset).toString());
  check(manifest.format===1 && manifest.ref===ref && manifest.checksums.length===manifest.objects.length);
  validate(manifest);
  const counts = Object.fromEntries(manifest.buckets.map(b=>[b.id,0]));
  const recovered = [];
  for (const [i,row] of manifest.objects.entries()) {
    const bytes = data.subarray(offset,offset+row.metadata.size);
    check(bytes.length===row.metadata.size && hash(bytes)===manifest.checksums[i]);
    offset+=bytes.length;
    recovered.push([row,bytes]);
    counts[row.bucket_id]++;
  }
  check(offset===data.length);
  for (const [row,bytes] of recovered) receive(row,bytes);
  return counts;
}

export function gpgSession(key,action) {
  const home = mkdtempSync(join(tmpdir(),'mrcas-storage-'));
  const env = {...process.env,GNUPGHOME:home.replaceAll('\\','/').replace(/^([A-Za-z]):/,(_,d)=>'/'+d.toLowerCase())};
  const bin = 'C:/Program Files/Git/usr/bin/';
  function crypt(data,decrypt=false) {
    const mode = decrypt ? ['--decrypt'] : ['--cipher-algo','AES256','--compress-algo','none','--symmetric'];
    const r = spawnSync(bin+'gpg.exe',['--no-options','--batch','--no-symkey-cache',
      '--pinentry-mode','loopback','--passphrase-fd','0','--output','-',...mode],{
      input:Buffer.concat([Buffer.from(key+'\n'),data]),env,windowsHide:true,timeout:180000,maxBuffer:256*1024*1024,
    });
    if(r.error)throw Error('GPG executable execution failed: '+(r.error.code??'unknown'));
    if(r.status!==0)throw Error('GPG '+ (decrypt?'decryption':'encryption') +' failed (exit '+r.status+'). Stderr: '+
      r.stderr?.toString('utf8').replace(/\r?\n/g,' ').slice(0,200));
    return r.stdout;
  }
  try { return action(crypt); }
  finally {
    spawnSync(bin+'gpgconf.exe',['--kill','gpg-agent'],{env,windowsHide:true,stdio:'ignore'});
    rmSync(home,{recursive:true,force:true,maxRetries:5});
  }
}

function verify(dir,name,crypt) {
  check(/^storage-[0-9]{13}\.gpg$/.test(name));
  const path = join(dir,name);
  const encrypted = readFileSync(path);
  check(readFileSync(path+'.sha256','utf8')===hash(encrypted)+'  '+name+'\n');
  return recover(crypt(encrypted,true));
}
function save(dir,data,crypt) {
  const name = 'storage-'+Date.now()+'.gpg';
  const path = join(dir,name);
  const encrypted = crypt(data);
  writeFileSync(path,encrypted,{flag:'wx',flush:true});
  writeFileSync(path+'.sha256',hash(encrypted)+'  '+name+'\n',{flag:'wx',flush:true});
  const counts = verify(dir,name,crypt);
  check(isDeepStrictEqual(counts,recover(data)));
  return {name,counts};
}
async function selfTest() {
  const sample = randomBytes(9000);
  const rows = {buckets:Object.entries(visibility).map(([id,pub])=>({id,public:pub})),
    objects:[{bucket_id:'custom-references',name:'synthetic/file',metadata:{size:sample.length}}]};
  const data = await capture(async()=>rows,async()=>sample);
  const dir = mkdtempSync(join(tmpdir(),'mrcas-storage-check-'));
  try {
    const result = gpgSession(randomBytes(32).toString('hex'),crypt=>save(dir,data,crypt));
    check(result.counts['custom-references']===1);
    console.log('Synthetic encrypted Storage recovery passed.');
  } finally { rmSync(dir,{recursive:true,force:true}); }
}

let stage = 'input';
async function main() {
  const mode = process.argv[2];
  if (mode==='--self-test') return selfTest();
  const {key,password,apiKey} = JSON.parse(readFileSync(0,'utf8'));
  check(key?.length>=24 && !/[\r\n\0]/.test(key));
  if (mode==='--verify') {
    stage = 'offline recovery';
    console.log('Verified object counts',gpgSession(key,crypt=>verify(folder,process.argv[3],crypt)));
    return;
  }
  check(mode==='--backup' && password && apiKey && key!==password && key!==apiKey);
  if (!apiKey.startsWith('sb_secret_')) {
    const claims = JSON.parse(Buffer.from(apiKey.split('.')[1],'base64url'));
    check(claims.role==='service_role' && claims.ref===ref);
  }
  stage = 'encryption preflight';
  const sample = randomBytes(512);
  gpgSession(key,crypt=>check(crypt(crypt(sample),true).equals(sample)));
  const data = await capture(async()=>{
    stage = 'read-only inventory and consistency';
    return inventory(password);
  },async row=>{
    stage = 'object download and integrity';
    return download(row,apiKey);
  });
  stage = 'encrypted write and offline recovery';
  console.log('Verified encrypted Storage archive',gpgSession(key,crypt=>save(folder,data,crypt)));
}
if (import.meta.main) main().catch(()=>{
  console.error('Storage backup stopped during '+stage+'.');
  process.exitCode=1;
});
