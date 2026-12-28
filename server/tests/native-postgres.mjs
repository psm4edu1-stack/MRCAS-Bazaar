// Opt in with node tests/native-postgres.mjs. Never uses an existing cluster.
import {execFileSync} from 'node:child_process';
import {mkdtempSync,writeFileSync,readFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {randomUUID,randomInt} from 'node:crypto';
import assert from 'node:assert/strict';
import pg from 'pg';
process.env.NODE_ENV='test';
const {appointment}=await import('../src/routes/cloudCustomer.js');
const {reserve}=await import('../src/store/razorpay.js');
const {schedule}=await import('../src/store/postgres.js');
const dir=mkdtempSync(join(tmpdir(),'bazaar-test-'));
const data=join(dir,'data'),pw=join(dir,'pw');
const options={host:'127.0.0.1',database:'postgres',port:randomInt(49000,61000),
  user:'fixture',password:randomUUID(),ssl:false,connectionTimeoutMillis:4000};
let started=false,owner,db;
try {
  writeFileSync(pw,options.password,{mode:0o600});
  execFileSync('initdb',['-D',data,'-U','fixture','-A','scram-sha-256','--pwfile='+pw,'-E','UTF8','--no-locale'],{stdio:'ignore'});
  execFileSync('pg_ctl',['-D',data,'-l',join(dir,'log'),'-o','-h 127.0.0.1 -p '+options.port,'-w','start'],{stdio:'ignore'});
  started=true;
  owner=new pg.Pool(options);
  assert.equal((await owner.query('SHOW port')).rows[0].port,String(options.port));
  await owner.query('CREATE ROLE bazaar_runtime NOLOGIN');
  for(const file of ['base','payments','reset','photos','runtime'])
    await owner.query(readFileSync(new URL('../sql/'+file+'.sql',import.meta.url),'utf8'));
  await owner.query(`
    INSERT INTO bazaar.inventory(product,stock,price_paise,name,active) VALUES ('item',1,500,'Test',true);
    INSERT INTO bazaar.styling VALUES ('s','{"id":"s","isActive":true,"durationMinutes":60}');
  `);
  db=new pg.Pool({...options,options:'-c role=bazaar_runtime'});
  assert.equal((await db.query('SELECT current_user')).rows[0].current_user,'bazaar_runtime');
  await assert.rejects(db.query('DELETE FROM bazaar.inventory'),{code:'42501'});
  await db.query(`
    INSERT INTO bazaar.shoppers VALUES ('a','a@example.invalid','x','x'),('b','b@example.invalid','x','x');
    INSERT INTO bazaar.cart_lines VALUES ('a','l','item',1,'{}'),('b','l','item',1,'{}');
    INSERT INTO bazaar.password_resets VALUES ('a','synthetic',1);
    INSERT INTO bazaar.reference_photos(id,state) VALUES (gen_random_uuid(),'pending');
  `);
  for(const table of ['password_resets','reference_photos'])
    assert.equal((await db.query('SELECT * FROM bazaar.'+table)).rowCount,1);
  assert.equal((await schedule(db)).services.length,1);
  const fields={serviceId:'s',phone:'9000000000',eventDate:'2099-01-01',timeSlot:'10:00'};
  const race=async(fn,pattern)=>{
    const results=await Promise.allSettled(['a','b'].map(fn));
    const rejected=results.filter(x=>x.status==='rejected');
    if(rejected.length===2)throw rejected[0].reason;
    assert.equal(rejected.length,1);
    assert.match(rejected[0].reason.message,pattern);
    return results.find(x=>x.status==='fulfilled').value;
  };
  const booking=await race(id=>appointment(id,id,fields,true,db),/another appointment/);
  const other=booking.id==='a'?'b':'a';
  await assert.rejects(appointment(booking.id,other,{status:'Cancelled'},false,db),{status:404});
  await appointment(booking.id,null,{status:'Confirmed'},false,db);
  await assert.rejects(appointment(other,other,{...fields,timeSlot:'10:30'},true,db),{status:409});
  let calls=0;
  const api={create:async body=>({...body,id:'order_'+(++calls),status:'created'})};
  await race(id=>reserve(db,api,id,{requestId:randomUUID(),lines:[{id:'l',qty:1}],expectedAmount:500}),/stock/);
  assert.equal(calls,1);
  assert.equal((await db.query('SELECT stock FROM bazaar.inventory')).rows[0].stock,0);
  console.log('PASS PostgreSQL', (await db.query('SHOW server_version')).rows[0].server_version,'schemas, role, ownership, booking and stock races');
} finally {
  await db?.end();
  await owner?.end();
  if(started)execFileSync('pg_ctl',['-D',data,'-m','fast','-w','stop']);
  rmSync(dir,{recursive:true,force:true});
}
