import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';

test('metadata rehearsal exposes only counts and fingerprints and detects policy drift',async()=>{
  const db=new PGlite();
  try{
    const sql=readFileSync(new URL('../../deployment/phase6/recovery-metadata.sql',import.meta.url),'utf8');
    await db.exec(`CREATE SCHEMA storage;
      CREATE TABLE storage.buckets(id text,public boolean,file_size_limit bigint,allowed_mime_types text[]);
      CREATE TABLE storage.objects(bucket_id text,name text,metadata jsonb);
      INSERT INTO storage.objects VALUES ('sample','private-fixture-path','{}');
      CREATE POLICY fixture ON storage.objects USING (false);`);
    const read=async()=> (await db.exec(sql)).find(r=>r.rows.length).rows;
    const before=await read();
    assert.ok(before.some(r=>r.section==='object paths'));
    for(const row of before)assert.match(row.fingerprint,/^[a-f0-9]{64}$/);
    assert.ok(!JSON.stringify(before).includes('private-fixture-path'));
    await db.exec('ALTER POLICY fixture ON storage.objects USING (true)');
    const after=await read();
    const policy=rows=>rows.find(r=>r.section==='policies').fingerprint;
    assert.notEqual(policy(before),policy(after));
  }finally{await db.close()}
});
