// Offline only. No network client and no writes to the source database.
import {DatabaseSync,backup} from 'node:sqlite';
import {mkdirSync,writeFileSync,existsSync,readFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import assert from 'node:assert/strict';

const [file,target,mapping]=process.argv.slice(2);
assert(file && target,'Usage: node prepare-market.mjs SOURCE.sqlite NEW_PRIVATE_DIRECTORY [verified-map.json]');
assert(!existsSync(target),'Choose a new directory for each backup');
mkdirSync(target,{mode:0o700});
const src=new DatabaseSync(resolve(file),{readOnly:true});
const copy=join(target,'snapshot.sqlite');
await backup(src,copy);
src.close();
const db=new DatabaseSync(copy,{readOnly:true});
assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
assert.equal(db.prepare('PRAGMA foreign_key_check').all().length,0);
const tables=['shoppers','cart_lines','wishes','styling','appointments','unavailable_dates','design_requests'];
if(db.prepare("SELECT 1 FROM sqlite_schema WHERE type='table' AND name='shopper_profiles'").get()) tables.push('shopper_profiles');
const counts=Object.fromEntries(tables.map(t=>[t,db.prepare('SELECT count(*) AS n FROM '+t).get().n]));
const save=(name,data)=>writeFileSync(join(target,name),JSON.stringify(data,null,2),{flag:'wx',mode:0o600});
save('counts.json',counts);
console.log('Verified snapshot',counts);
const owners=db.prepare('SELECT id FROM shoppers').all().map(r=>r.id);
if(!mapping){
  save('identity-template.json',Object.fromEntries(owners.map(id=>[id,null])));
}else{
  const map=JSON.parse(readFileSync(mapping,'utf8'));
  assert.deepEqual(Object.keys(map).sort(),owners.sort(),'Identity list differs');
  assert.equal(new Set(Object.values(map)).size,owners.length,'Multiple source owners map to one account');
  for(const id of owners) assert(/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(map[id]),'Verified Auth UUID required');
  const queries={
    shoppers:'SELECT id,email FROM shoppers',
    cart_lines:'SELECT * FROM cart_lines', wishes:'SELECT * FROM wishes',
    styling:'SELECT * FROM styling',appointments:'SELECT * FROM appointments',
    unavailable_dates:'SELECT * FROM unavailable_dates',design_requests:'SELECT * FROM design_requests',
    shopper_profiles:'SELECT * FROM shopper_profiles'
  };
  const rows=[];
  for(const t of tables){
    const records=db.prepare(queries[t]).all();
    assert.equal(records.length,counts[t]);
    for(const record of records){
      const owner=t==='shoppers'?record.id:record.shopper;
      if(owner)assert(Object.hasOwn(map,owner));
      if(record.data) record.data=JSON.parse(record.data);
      if(record.options) record.options=JSON.parse(record.options);
      const key=t==='wishes'?record.shopper+'/'+record.product:t==='shopper_profiles'?owner:record.id;
      rows.push({kind:t,source_key:key,owner_id:owner?map[owner]:null,payload:record});
    }
  }
  assert.equal(new Set(rows.map(r=>r.kind+'/'+r.source_key)).size,rows.length);
  save('private-stage.json',rows);
}
db.close();
