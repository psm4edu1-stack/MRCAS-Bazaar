// Only database archive decoding is delegated to pg_restore. It has no DB connection.
// Rebuild COPY data in memory. Never execute provider SQL, triggers or dump functions.
import { PGlite } from '@electric-sql/pglite';
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { gpgSession } from './staging-storage.mjs';

const name = 'staging-1798601291095.dump.gpg';
const path = 'C:/Users/RAJA/Desktop/MRCAS-Supabase-Backup-20261230-080638/'+name;
const expected = '2b80606f6b8d5dea3c6bf1069a017b31d53232a7623b024a568a8da129e73a61';
const required = {products:17,product_media:22,categories:3,admin_users:1,customers:0,
  orders:0,order_items:0,custom_requests:0,service_bookings:0,makers:0};
let stage = 'file verification';
function check(value) { if (!value) throw Error('Recovery check failed'); }

export async function recover(dump, inspectStorage) {
  stage = 'custom dump parsing';
  check(dump.subarray(0,5).toString()==='PGDMP');
  const env = Object.fromEntries(Object.entries(process.env).filter(([k])=>!/^PG/i.test(k)));
  const result = spawnSync('C:/Program Files/PostgreSQL/18/bin/pg_restore.exe',
    ['--exit-on-error','--data-only','--no-owner','--no-privileges','--file=-',
      '--schema=public','--schema=auth','--schema=storage'],
    {input:dump,windowsHide:true,env,timeout:120000,maxBuffer:128*1024*1024});
  check(result.status===0 && !result.error);
  const lines = result.stdout.toString('utf8').split(/\r?\n/);
  const db = new PGlite();
  const counts = new Map();
  const ident = id => {
    check(/^(?:[a-zA-Z_]\w*|"[a-zA-Z_]\w*")$/.test(id));
    return '"'+id.replaceAll('"','')+'"';
  };
  try {
    stage = 'isolated COPY restore';
    await db.exec('CREATE SCHEMA auth; CREATE SCHEMA storage;');
    for (let i=0;i<lines.length;i++) {
      if (!lines[i].startsWith('COPY ')) continue;
      const match = /^COPY (public|auth|storage)\.("[\w]+"|\w+) \((.+)\) FROM stdin;$/.exec(lines[i]);
      check(match);
      const [,schema,table,fields] = match;
      const id = schema+'.'+ident(table);
      const cols = fields.split(', ').map(ident);
      const start = ++i;
      while (i<lines.length && lines[i]!=='\\.') i++;
      check(i<lines.length);
      await db.exec('CREATE TABLE '+id+' ('+cols.map(c=>c+' text').join(',')+')');
      if (i>start) {
        const blob = new Blob([lines.slice(start,i).join('\n')+'\n']);
        await db.query("COPY "+id+" FROM '/dev/blob'",[],{blob});
      }
      const count = (await db.query('SELECT count(*)::int n FROM '+id)).rows[0].n;
      check(count===i-start);
      counts.set(id.replaceAll('"',''),count);
    }
    stage = 'baseline counts';
    const publicTables = [...counts.keys()].filter(k=>k.startsWith('public.')).length;
    check(publicTables===17);
    for (const [table,n] of Object.entries(required)) check(counts.get('public.'+table)===n);
    stage = 'administrator, media and bucket links';
    const scalar = async sql => (await db.query(sql)).rows[0].n;
    check(await scalar('SELECT count(*)::int n FROM public.admin_users JOIN auth.users USING(id)')===1);
    check(await scalar('SELECT count(*)::int n FROM public.product_media m JOIN public.products p ON p.id=m.product_id')===22);
    check(await scalar("SELECT count(*)::int n FROM storage.buckets WHERE (id='custom-references' AND NOT public::boolean) OR (id IN ('product-media','site-assets') AND public::boolean)")===3);
    check(counts.has('storage.objects') && counts.get('storage.buckets')===3);
    if (inspectStorage) await inspectStorage((await db.query(
      'SELECT id,bucket_id,name,metadata::jsonb AS metadata FROM storage.objects'
    )).rows);
    return {scope:'In-memory COPY data with text columns only. No provider DDL, ACLs, policies or object bytes.',
      publicTables,verifiedCounts:required,restoredTables:counts.size,storageObjects:counts.get('storage.objects'),
      adminIdentityLinked:true,mediaLinks:22,buckets:3};
  } finally { await db.close(); }
}

async function main() {
  const data = readFileSync(path);
  const manifest = JSON.parse(readFileSync(path+'.manifest.json','utf8'));
  check(createHash('sha256').update(data).digest('hex')===expected && manifest.archive===name &&
    manifest.sha256.toLowerCase()===expected && manifest.bytes===data.length &&
    readFileSync(path+'.sha256','utf8').trim().toLowerCase()===expected+'  '+name);
  stage = 'GPG decryption';
  const {key} = JSON.parse(readFileSync(0,'utf8'));
  check(key?.length>=24 && !/[\r\n\0]/.test(key));
  const summary = await recover(gpgSession(key,crypt=>crypt(data,true)));
  stage = 'receipt';
  writeFileSync(path+'.recovery-'+Date.now()+'.json', JSON.stringify({
    checkedUtc:new Date().toISOString(),sha256:expected,...summary},null,2),{flag:'wx'});
  console.log('Isolated database data recovery passed',summary);
}
if (import.meta.main) main().catch(()=>{
  console.error('Database rehearsal stopped during '+stage+'. No hosted restore was attempted.');
  process.exitCode=1;
});
