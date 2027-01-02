import {serviceAddress} from './serviceAddressFixture.js';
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
  await owner.query('CREATE ROLE bazaar_owner NOLOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS');
  await owner.query('CREATE ROLE bazaar_runtime NOLOGIN');
  await owner.query('CREATE ROLE bazaar_catalog_sync NOLOGIN');
  await owner.query('CREATE ROLE bazaar_admin_stock NOLOGIN');
  for(const file of ['base','payments','reset','photos','runtime','constraints','inventory_sync'])
    await owner.query(readFileSync(new URL('../sql/'+file+'.sql',import.meta.url),'utf8'));
  // This legacy disposable cluster predates split production roles. Reuse the
  // event table definition, granting only event insertion to the fixture writer.
  const access=readFileSync(new URL('../sql/booking_access.sql',import.meta.url),'utf8');
  await owner.query(access.match(/CREATE TABLE bazaar\.booking_events \([\s\S]*?\);/)[0]);
  await owner.query('GRANT INSERT(appointment,actor,status) ON bazaar.booking_events TO bazaar_runtime');
  await owner.query(`
    INSERT INTO bazaar.inventory(product,stock,price_paise,name,active) VALUES ('item',1,500,'Test',true);
    INSERT INTO bazaar.styling VALUES ('s','{"id":"s","isActive":true,"name":"Sample","durationMinutes":60,"priceApproved":true,"durationApproved":true,"startingPrice":100,"availability":{"days":[0,1,2,3,4,5,6],"opens":"09:00","closes":"18:00"}}');
    INSERT INTO bazaar.styling VALUES ('s-nodur','{"id":"s-nodur","name":"Full Day Service","isActive":true,"durationMinutes":null}');
  `);
  db=new pg.Pool({...options,options:'-c role=bazaar_runtime'});
  assert.equal((await db.query('SELECT current_user')).rows[0].current_user,'bazaar_runtime');
  await assert.rejects(db.query('DELETE FROM bazaar.inventory'),{code:'42501'});
  await assert.rejects(db.query("SELECT bazaar.sync_inventory_metadata('item','Test',5,5,false,null,null,null,'active','ready',null,'{}','{}')"),{code:'42501'});
  await assert.rejects(db.query("SELECT bazaar.set_inventory_physical_stock('item',5)"),{code:'42501'});
  const ownerRole = await owner.query(`
    SELECT rolsuper, rolbypassrls, rolcreatedb, rolcreaterole, rolcanlogin,
           has_schema_privilege('bazaar_owner', 'bazaar', 'CREATE') AS can_create_bazaar
    FROM pg_roles WHERE rolname = 'bazaar_owner'
  `);
  assert.deepEqual(ownerRole.rows[0], {
    rolsuper: false, rolbypassrls: false, rolcreatedb: false, rolcreaterole: false, rolcanlogin: false, can_create_bazaar: false,
  });
  const fnMeta = await owner.query(`
    SELECT p.proname, pg_get_userbyid(p.proowner) AS owner, p.prosecdef, p.proconfig
    FROM pg_proc p JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'bazaar' AND p.proname IN ('sync_inventory_metadata','set_inventory_physical_stock')
    ORDER BY p.proname
  `);
  assert.equal(fnMeta.rows.length, 2);
  for (const row of fnMeta.rows) {
    assert.equal(row.owner, 'bazaar_owner');
    assert.equal(row.prosecdef, true);
    assert.ok(row.proconfig.some(c => c.startsWith('search_path=bazaar')));
  }
  for (const untrustedPool of [db]) {
    await assert.rejects(untrustedPool.query('ALTER FUNCTION bazaar.set_inventory_physical_stock(text, integer) OWNER TO bazaar_runtime'), {code:'42501'});
    await assert.rejects(untrustedPool.query('CREATE OR REPLACE FUNCTION bazaar.set_inventory_physical_stock(text, integer) RETURNS integer LANGUAGE sql AS $$ SELECT 1 $$'), {code:'42501'});
  }
  await assert.rejects(db.query("INSERT INTO bazaar.unavailable_dates VALUES ('d1','2026-02-30','Invalid')"),{code:'23514'});
  await assert.rejects(db.query("INSERT INTO bazaar.unavailable_dates VALUES ('d2','abc-01-01','Bad')"),{code:'23514'});
  await assert.rejects(db.query("INSERT INTO bazaar.styling VALUES ('bad1','{\"id\":\"bad1\",\"isActive\":true,\"durationMinutes\":\"60\"}')"),{code:'23514'});
  await assert.rejects(db.query("INSERT INTO bazaar.styling VALUES ('bad2','{\"id\":\"bad2\",\"isActive\":true,\"startingPrice\":-10}')"),{code:'23514'});
  await assert.rejects(db.query("INSERT INTO bazaar.appointments VALUES ('bad-apt',null,'s','{\"id\":\"bad-apt\",\"serviceId\":\"s\",\"status\":\"Pending\",\"eventDate\":\"2026-02-30\",\"timeSlot\":\"10:00\",\"whatsappNumber\":\"9000000000\"}')"),{code:'23514'});
  await db.query(`
    INSERT INTO bazaar.shoppers VALUES ('a','a@example.invalid','x','x'),('b','b@example.invalid','x','x');
    INSERT INTO bazaar.cart_lines VALUES ('a','l','item',1,'{}'),('b','l','item',1,'{}');
    INSERT INTO bazaar.password_resets VALUES ('a','synthetic',1);
    INSERT INTO bazaar.reference_photos(id,state) VALUES (gen_random_uuid(),'pending');
  `);
  for(const table of ['password_resets','reference_photos'])
    assert.equal((await db.query('SELECT * FROM bazaar.'+table)).rowCount,1);
  assert.equal((await schedule(db)).services.length,2);
  // Direct GiST exclusion checks: back-to-back allowed, overlap rejected, null duration blocks full day
  await db.query("INSERT INTO bazaar.appointments VALUES ('c1','a','s','{\"id\":\"c1\",\"serviceId\":\"s\",\"status\":\"Confirmed\",\"eventDate\":\"2099-02-01\",\"timeSlot\":\"10:00\",\"durationMinutes\":60,\"whatsappNumber\":\"9000000000\"}')");
  await db.query("INSERT INTO bazaar.appointments VALUES ('c2','b','s','{\"id\":\"c2\",\"serviceId\":\"s\",\"status\":\"Confirmed\",\"eventDate\":\"2099-02-01\",\"timeSlot\":\"11:00\",\"durationMinutes\":60,\"whatsappNumber\":\"9000000001\"}')");
  await assert.rejects(db.query("INSERT INTO bazaar.appointments VALUES ('c3','b','s','{\"id\":\"c3\",\"serviceId\":\"s\",\"status\":\"Confirmed\",\"eventDate\":\"2099-02-01\",\"timeSlot\":\"10:30\",\"durationMinutes\":30,\"whatsappNumber\":\"9000000002\"}')"),{code:'23P01'});
  await db.query("INSERT INTO bazaar.appointments VALUES ('nd1','a','s-nodur','{\"id\":\"nd1\",\"serviceId\":\"s-nodur\",\"status\":\"Confirmed\",\"eventDate\":\"2099-02-02\",\"timeSlot\":\"09:00\",\"durationMinutes\":null,\"whatsappNumber\":\"9000000000\"}')");
  await assert.rejects(db.query("INSERT INTO bazaar.appointments VALUES ('nd2','b','s-nodur','{\"id\":\"nd2\",\"serviceId\":\"s-nodur\",\"status\":\"Confirmed\",\"eventDate\":\"2099-02-02\",\"timeSlot\":\"18:00\",\"durationMinutes\":30,\"whatsappNumber\":\"9000000001\"}')"),{code:'23P01'});
  // Role separation & inventory sync checks
  const syncDb=new pg.Pool({...options,options:'-c role=bazaar_catalog_sync'});
  const stockDb=new pg.Pool({...options,options:'-c role=bazaar_admin_stock'});
  try {
    await assert.rejects(syncDb.query("SELECT bazaar.set_inventory_physical_stock('item',5)"),{code:'42501'});
    await assert.rejects(stockDb.query("SELECT bazaar.sync_inventory_metadata('item','Test',5,5,false,null,null,null,'active','ready',null,'{}','{}')"),{code:'42501'});
    await assert.rejects(syncDb.query('ALTER FUNCTION bazaar.sync_inventory_metadata(text,text,integer,numeric,boolean,numeric,date,date,text,text,timestamptz,text[],text[]) OWNER TO bazaar_catalog_sync'),{code:'42501'});
    await assert.rejects(syncDb.query('CREATE OR REPLACE FUNCTION bazaar.set_inventory_physical_stock(text, integer) RETURNS integer LANGUAGE sql AS $$ SELECT 1 $$'),{code:'42501'});
    await assert.rejects(stockDb.query('ALTER FUNCTION bazaar.set_inventory_physical_stock(text, integer) OWNER TO bazaar_admin_stock'),{code:'42501'});
    await assert.rejects(stockDb.query('CREATE OR REPLACE FUNCTION bazaar.set_inventory_physical_stock(text, integer) RETURNS integer LANGUAGE sql AS $$ SELECT 1 $$'),{code:'42501'});
    await syncDb.query("SELECT bazaar.sync_inventory_metadata('sync-prod','Sync Item',10,200,true,150,'2000-01-01','2099-12-31','active','ready',null,'{}','{}')");
    assert.equal((await db.query("SELECT price_paise FROM bazaar.inventory WHERE product='sync-prod'")).rows[0].price_paise,'15000');
    await syncDb.query("SELECT bazaar.sync_inventory_metadata('sync-prod','Sync Item',99,200,true,150,'2000-01-01','2000-01-02','active','ready',null,'{}','{}')");
    assert.deepEqual((await db.query("SELECT stock,price_paise FROM bazaar.inventory WHERE product='sync-prod'")).rows[0],{stock:10,price_paise:'20000'});
    await syncDb.query("SELECT bazaar.sync_inventory_metadata('sync-prod','Sync Item',99,200,false,null,null,null,'archived','ready',null,'{}','{}')");
    assert.equal((await db.query("SELECT active FROM bazaar.inventory WHERE product='sync-prod'")).rows[0].active,false);
  } finally {
    await syncDb.end();
    await stockDb.end();
  }
  const fields={serviceAddress,serviceId:'s',phone:'9000000000',eventDate:'2099-01-01',timeSlot:'10:00'};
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
  await assert.rejects(appointment(booking.id,null,{status:'Confirmed'},false,db),{status:403});
  await appointment(booking.id,null,{status:'Confirmed'},false,db,'fixture-admin');
  assert.equal((await owner.query('SELECT count(*)::int AS n FROM bazaar.booking_events')).rows[0].n,2);
  await assert.rejects(appointment(other,other,{...fields,timeSlot:'10:30'},true,db),{status:409});
  let calls=0;
  const api={create:async body=>({...body,id:'order_'+(++calls),status:'created'})};
  await race(id=>reserve(db,api,id,{requestId:randomUUID(),lines:[{id:'l',qty:1}],expectedAmount:500}),/stock/);
  assert.equal(calls,1);
  assert.equal((await db.query("SELECT stock FROM bazaar.inventory WHERE product='item'")).rows[0].stock,0);
  const adminStockDb=new pg.Pool({...options,options:'-c role=bazaar_admin_stock'});
  try {
    await assert.rejects(adminStockDb.query("SELECT bazaar.set_inventory_physical_stock('item',0)"),/pending reservations/);
    const nextAvail=(await adminStockDb.query("SELECT bazaar.set_inventory_physical_stock('item',5) AS s")).rows[0].s;
    assert.equal(nextAvail,4);
  } finally {
    await adminStockDb.end();
  }
  // Restart persistence: close pool, open fresh pool to same cluster, verify persisted state
  await db.end();
  db=new pg.Pool({...options,options:'-c role=bazaar_runtime'});
  assert.equal((await db.query('SELECT count(*)::int AS n FROM bazaar.shoppers')).rows[0].n,2);
  assert.equal((await db.query('SELECT count(*)::int AS n FROM bazaar.appointments')).rows[0].n,4);
  assert.equal((await db.query("SELECT count(*)::int AS n FROM bazaar.payment_orders WHERE status='pending'")).rows[0].n,1);
  console.log('PASS PostgreSQL', (await db.query('SHOW server_version')).rows[0].server_version,'schemas, role, ownership, booking, stock races and restart persistence');
} finally {
  await db?.end();
  await owner?.end();
  if(started)execFileSync('pg_ctl',['-D',data,'-m','fast','-w','stop']);
  rmSync(dir,{recursive:true,force:true});
}
