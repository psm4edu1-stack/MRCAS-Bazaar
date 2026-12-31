import {serviceAddress} from './serviceAddressFixture.js';
// Disposable cluster only. No hosted credentials, application data or archive input.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {mkdtempSync,writeFileSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:net';
import pg from 'pg';
import {fixtureTables} from './previewMigration.mjs';
import {runtimeProbe} from '../src/store/runtimeProbe.js';
import {readFileSync} from 'node:fs';
import {bindPhone} from '../src/routes/phoneOtp.js';
import {rehearsal,additions} from '../../deployment/phase6/transactional.mjs';
import {candidate} from '../../deployment/phase6/prepare.mjs';
import {syncInventory} from '../src/scripts/syncInventory.mjs';

assert.equal(process.env.NODE_ENV,'test');
const bin=process.env.MRCAS_PG17_BIN;
const exe=name=>join(bin,name+(process.platform==='win32'?'.exe':''));
assert.match(execFileSync(exe('postgres'),['--version'],{encoding:'utf8'}),/PostgreSQL.*17[.]/);
const socket=createServer();
await new Promise(resolve=>socket.listen(0,'127.0.0.1',resolve));
const port=socket.address().port;
await new Promise(resolve=>socket.close(resolve));
const root=mkdtempSync(join(tmpdir(),'mrcas-ops-')), data=join(root,'pg'),pw=join(root,'pw');
const adminConfig={host:'127.0.0.1',port,user:'local_fixture',database:'postgres',password:randomUUID(),ssl:false,connectionTimeoutMillis:30000};
const run=(cmd,args)=>execFileSync(exe(cmd),args,{windowsHide:true,timeout:180000,stdio:'ignore'});
const db=new pg.Client(adminConfig);
const workerConfig={...adminConfig,user:'fixture_writer',password:randomUUID(),statement_timeout:8000};
const workers=new pg.Pool(workerConfig);
const warnings=[];
db.on('notice',n=>{if(n.severity==='WARNING')warnings.push(n.code)});
const denied=async sql=>assert.rejects(workers.query(sql),{code:'42501'});
try{
  writeFileSync(pw,adminConfig.password,{mode:0o600});
  run('initdb',['-D',data,'-U','local_fixture','-A','scram-sha-256','--pwfile='+pw,'-E','UTF8','--no-locale','--no-sync']);
  run('pg_ctl',['-D',data,'-o','-h 127.0.0.1 -p '+port,'-l',join(root,'log'),'-w','-t','150','start']);
  await db.connect();
  await db.query('CREATE ROLE anon;CREATE ROLE authenticated;CREATE ROLE service_role;CREATE ROLE migrator CREATEROLE;GRANT CREATE ON DATABASE postgres TO migrator;ALTER SCHEMA public OWNER TO migrator;SET ROLE migrator');
  await fixtureTables(db);
  await db.query('RESET ROLE;ALTER SCHEMA auth OWNER TO local_fixture;GRANT USAGE ON SCHEMA auth TO migrator;SET ROLE migrator');
  await db.query(rehearsal('fresh'));
  assert.equal((await db.query("SELECT to_regnamespace('bazaar') AS n")).rows[0].n,null);
  await db.query(candidate().replace(/ROLLBACK;$/,'COMMIT;'));
  for(const kind of ['commerce','booking']){
    await db.query(rehearsal(kind));
    assert.equal((await db.query("SELECT FROM pg_roles WHERE rolname=$1",['bazaar_'+kind])).rowCount,0);
    await db.query('BEGIN;'+additions(kind)+'COMMIT;');
  }
  assert.deepEqual(warnings,[]);
  console.log('Fresh, commerce and booking rollbacks passed without warnings');
  await db.query('RESET ROLE;SET ROLE bazaar_catalog_sync');
  await syncInventory(db,{expectedProducts:17,apply:true});
  await db.query('RESET ROLE');
  const identities=readFileSync(new URL('../../deployment/phase6/phone-identities.sql',import.meta.url),'utf8');
  await db.query('SET ROLE migrator');
  await db.query(identities);
  assert.equal((await db.query("SELECT to_regclass('bazaar.phone_identities') AS tbl")).rows[0].tbl,null);
  await db.query(identities.replace(/ROLLBACK;\s*$/,'SET LOCAL ROLE bazaar_runtime;'));
  try {
    const subject=randomUUID();
    const phone='9000000001';
    const user=await bindPhone(db,phone,subject,null,'Test fixture');
    assert.deepEqual(await bindPhone(db,phone,subject),user);
    assert.equal(await bindPhone(db,phone,randomUUID()),null);
    await db.query("INSERT INTO bazaar.shoppers VALUES ('prior','phone.9000000002@mobile.mrcas.invalid','salt','hash')");
    assert.equal(await bindPhone(db,'9000000002',randomUUID()),null);
    assert.equal((await bindPhone(db,'9000000002',randomUUID(),'prior')).id,'prior');
    await assert.rejects(db.query('DELETE FROM bazaar.phone_identities'),{code:'42501'});
  } finally {await db.query('ROLLBACK;RESET ROLE')}
  console.log('Phone binding, duplicate prevention, permission denial and rollback passed');
  await db.query('BEGIN; CREATE ROLE fixture_reader LOGIN; GRANT bazaar_runtime TO fixture_reader WITH SET FALSE, INHERIT TRUE');
  try {
    await db.query('CREATE SCHEMA vault; CREATE TABLE vault.secret_fixture(value text); GRANT USAGE ON SCHEMA vault TO fixture_reader');
    for(const grant of ['SELECT ON vault.secret_fixture','CREATE ON SCHEMA bazaar','TRUNCATE ON bazaar.shoppers']){
      await db.query('GRANT '+grant+' TO fixture_reader; SET SESSION AUTHORIZATION fixture_reader');
      assert.equal((await db.query(runtimeProbe)).rows[0].restricted,false);
      await db.query('RESET SESSION AUTHORIZATION; REVOKE '+grant+' FROM fixture_reader');
    }
    for (const permission of [null, 'DELETE', 'TRUNCATE']) {
      if (permission) await db.query('GRANT '+permission+' ON bazaar.inventory TO fixture_reader');
      await db.query('SET SESSION AUTHORIZATION fixture_reader');
      assert.equal((await db.query(runtimeProbe)).rows[0].restricted, !permission);
      await db.query('RESET SESSION AUTHORIZATION');
      if (permission) await db.query('REVOKE '+permission+' ON bazaar.inventory FROM fixture_reader');
    }
  } finally { await db.query('ROLLBACK'); }
  await db.query("CREATE ROLE fixture_writer LOGIN PASSWORD '"+workerConfig.password+"';GRANT bazaar_commerce,bazaar_booking TO fixture_writer WITH SET FALSE, INHERIT TRUE");
  for(const sql of ['DELETE FROM bazaar.cod_orders','UPDATE bazaar.cod_orders SET total_paise=1',
    'DELETE FROM bazaar.cod_events','UPDATE bazaar.inventory SET active=false','DELETE FROM bazaar.appointments',
    'DELETE FROM bazaar.booking_events','UPDATE bazaar.delivery_draft SET approved=draft',
    'SELECT * FROM bazaar.payment_orders','UPDATE bazaar.shoppers SET password_hash=salt'])await denied(sql);
  const owner=randomUUID(),line=randomUUID();
  await workers.query('INSERT INTO bazaar.shoppers VALUES($1,$2,$3,$4)',[owner,'phone.9876543210@mobile.mrcas.invalid','fixture','fixture']);
  await workers.query("INSERT INTO bazaar.shopper_profiles VALUES($1,'Fixture','9876543210') ON CONFLICT(shopper) DO UPDATE SET name=excluded.name,phone=excluded.phone",[owner]);
  await workers.query("INSERT INTO bazaar.sessions VALUES('fixture',$1,9999999999999)",[owner]);
  await workers.query("INSERT INTO bazaar.cart_lines VALUES($1,$2,'1',2,'{}')",[owner,line]);
  await workers.query("INSERT INTO bazaar.wishes VALUES($1,'1')",[owner]);
  const {appointment}=await import('../src/routes/cloudCustomer.js');
  const serviceId=randomUUID(),booking=randomUUID();
  await workers.query('INSERT INTO bazaar.styling VALUES($1,$2)',[serviceId,{id:serviceId,isActive:true,name:'Fixture',durationMinutes:30,startingPrice:100,availability:{days:[0,1,2,3,4,5,6],opens:'09:00',closes:'18:00'}}]);
  const slot={serviceAddress,serviceId,phone:'9876543210',eventDate:'2099-05-01',timeSlot:'10:00'};
  await assert.rejects(appointment(booking,owner,{...slot,serviceAddress:undefined},true,workers),{status:400});
  const savedBooking=await appointment(booking,owner,slot,true,workers);
  assert.equal(savedBooking.serviceAddress.city,serviceAddress.city);
  assert.equal(savedBooking.email,undefined);
  await appointment(booking,owner,slot,true,workers);
  await assert.rejects(appointment(booking,owner,{...slot,serviceAddress:{...serviceAddress,house:'99'}},true,workers),{status:409});
  await assert.rejects(workers.query("UPDATE bazaar.appointments SET data=data-'serviceAddress' WHERE id=$1",[booking]),{code:'23514'});
  const missingAddress={...savedBooking,id:randomUUID(),eventDate:'2099-05-10',serviceAddress:undefined};
  await assert.rejects(workers.query('INSERT INTO bazaar.appointments VALUES($1,$2,$3,$4)',[missingAddress.id,owner,serviceId,missingAddress]),{code:'23514'});
  await assert.rejects(appointment(randomUUID(),owner,slot,true,workers),{status:409});
  await assert.rejects(appointment(booking,'unrelated',{status:'Cancelled'},false,workers),{status:404});
  await appointment(booking,null,{status:'Confirmed'},false,workers,'staff');
  await assert.rejects(appointment(randomUUID(),owner,{...slot,timeSlot:'10:15'},true,workers),{status:409});
  await appointment(booking,null,{status:'Completed'},false,workers,'staff');
  assert.equal((await db.query('SELECT FROM bazaar.booking_events')).rowCount,3);
  const competing={...slot,timeSlot:'11:00'};
  const ids=[randomUUID(),randomUUID()];
  const race=await Promise.allSettled(ids.map(id=>appointment(id,owner,competing,true,workers)));
  assert.equal(race.filter(r=>r.status==='fulfilled').length,1);
  assert.equal(race.find(r=>r.status==='rejected').reason.status,409);
  const winner=ids[race.findIndex(r=>r.status==='fulfilled')];
  await appointment(winner,owner,{status:'Cancelled'},false,workers);
  await appointment(randomUUID(),owner,competing,true,workers);
  console.log('Confirmed interval, simultaneous slot requests and cancellation release passed');
  console.log('Role denials, shopper persistence, booking isolation and audit passed');
  const {recordWhatsAppOrder,persistCodOrder,quoteCodOrder,cancelOwnedCod,trackCodOrder,changeCod}=await import('../src/store/codOrders.js');
  const policy={tariff:'india-flat-v1',rates:{tamilNadu:6000,restOfIndia:10000},feePaise:null,eligible:['600001'],excluded:[],areas:'',exclusions:''};
  await db.query('UPDATE bazaar.delivery_draft SET approved=$1,draft=$1,active=true',[policy]);
  const delivery={name:'Fixture',phone:'9876543210',house:'1',street:'Test',city:'Test',area:'Test',country:'India',state:'Tamil Nadu',pin:'600001'};
  const web={lines:[{id:line,qty:2}],delivery,requestId:randomUUID(),expectedPaise:7100};
  const wa={lines:[{productId:'1',qty:2}],delivery,requestId:randomUUID()};
  const staff={id:'staff',role:'cdft_admin'};
  const stock=async()=>Number((await workers.query("SELECT stock FROM bazaar.inventory WHERE product='1'")).rows[0].stock);
  const {expectedPaise,...quote}=web;
  assert.equal((await quoteCodOrder(workers,owner,quote)).totalPaise,expectedPaise);
  const website=await persistCodOrder(workers,owner,web);
  await assert.rejects(recordWhatsAppOrder(workers,staff,wa),{status:409});
  await assert.rejects(cancelOwnedCod(workers,'other',website.orderNumber,['Order Placed']),{status:404});
  await assert.rejects(cancelOwnedCod(workers,owner,website.orderNumber),{status:503});
  await cancelOwnedCod(workers,owner,website.orderNumber,['Order Placed']);
  await assert.rejects(cancelOwnedCod(workers,owner,website.orderNumber,['Order Placed']),{status:409});
  assert.equal(await stock(),3);
  const pair=await Promise.all([1,2].map(()=>recordWhatsAppOrder(workers,staff,wa)));
  assert.equal(pair.filter(x=>x.reused).length,1);
  const id=pair[0].order.id;
  assert.equal(id,pair[1].order.id);
  await assert.rejects(recordWhatsAppOrder(workers,staff,{
    ...wa,lines:[{...wa.lines[0],qty:1}]
  }),{status:409});
  await assert.rejects(changeCod(workers,staff,id,'Delivered'),{status:409});
  assert.equal(await stock(),1);
  assert.equal(await trackCodOrder(workers,id,'9999999999'),null);
  assert.equal((await trackCodOrder(workers,id,delivery.phone)).total,71);
  for(const status of ['Confirmed','Packed','Shipped','Delivered'])await changeCod(workers,staff,id,status);
  await assert.rejects(changeCod(workers,staff,id,'collect'),{status:403});
  await changeCod(workers,{id:'finance',role:'accounts_admin'},id,'collect');
  assert.equal((await db.query('SELECT FROM bazaar.cod_events')).rowCount,8);
  const {summary,categorySales,customerStats}=await import('../src/store/adminMetrics.js');
  const report=await summary(workers,'accounts_admin');
  assert.equal(report.totalOrders,2);
  assert.equal(report.grossRevenue,71);
  assert.equal(report.collectedRevenue,71);
  assert.equal(report.paidOrders,1);
  assert.equal(report.serviceBookingsCount,3);
  assert.equal((await summary(workers,'marketing_admin')).grossRevenue,null);
  const catalogue={categories:[{id:'c',name:'Test'}],products:[{id:'1',price:500,categoryId:'c'}]};
  assert.deepEqual(await categorySales(workers,catalogue,true),[
    {category:'Test',prodCount:1,unitsSold:2,revenue:11}
  ]);
  assert.equal((await categorySales(workers,catalogue,false))[0].revenue,null);
  const stats=await customerStats(workers,'marketing_admin');
  assert.equal(stats.stats.uniqueCustomers,0);
  assert.deepEqual(stats.customers,[]);
  assert.ok((await customerStats(workers,'super_admin')).customers.length);
  console.log('Admin summary, COD collection, cancelled order exclusion and anonymised reports passed');
  console.log('Shared stock, COD quote, cancellation, concurrent WhatsApp replay, tracking and collection passed');
  const sql=readFileSync(new URL('../sql/reviews-rollback.sql',import.meta.url),'utf8');
  assert.match(sql,/ROLLBACK;\s*$/);
  await db.query('SET ROLE migrator');
  await db.query(sql);
  assert.equal((await db.query("SELECT to_regclass('bazaar.product_reviews') AS t")).rows[0].t,null);
  await db.query(sql.replace(/ROLLBACK;\s*$/,'COMMIT;'));
  await db.query('RESET ROLE');
  await denied('SELECT * FROM bazaar.published_reviews');
  await db.query('GRANT bazaar_reviews TO fixture_writer WITH SET FALSE, INHERIT TRUE');
  const {ownedReviews,moderate,published}=await import('../src/routes/reviews.js');
  const item={product:'1',rating:1,body:'Needs improvement'};
  const mine=(method,data)=>ownedReviews(workers,owner,method,data);
  await assert.rejects(mine('POST',item),{status:403});
  // Synthetic delivered website purchase in the disposable database only.
  await db.query("INSERT INTO bazaar.cod_orders(id,shopper,request_id,request_hash,status,delivery,items,shipping_paise,total_paise) SELECT gen_random_uuid(),shopper,gen_random_uuid(),request_hash,'Delivered',delivery,items,shipping_paise,total_paise FROM bazaar.cod_orders WHERE id=$1",[website.orderNumber]);
  await assert.rejects(mine('POST',{...item,rating:6}),{status:400});
  await assert.rejects(mine('POST',{...item,body:'user@example.org'}),{status:400});
  await mine('POST',item);
  await assert.rejects(mine('POST',item),{code:'23505'});
  assert.deepEqual(await ownedReviews(workers,'other','GET'),[]);
  await assert.rejects(ownedReviews(workers,'other','DELETE',{product:'1'}),{status:403});
  await denied("UPDATE bazaar.product_reviews SET status='published'");
  await denied('SELECT * FROM bazaar.moderation_queue');
  const review=(await mine('GET'))[0];
  const publish={status:'published',reason:'Meets guidelines',version:1};
  await assert.rejects(moderate(workers,'staff',review.id,publish),{code:'42501'});
  await db.query('GRANT bazaar_review_moderator TO fixture_writer WITH SET FALSE, INHERIT TRUE');
  await assert.rejects(moderate(workers,'staff',review.id,{...publish,rating:5}),{status:400});
  await moderate(workers,'staff',review.id,publish);
  const visible=async()=> (await workers.query('SELECT * FROM bazaar.published_reviews')).rows;
  assert.deepEqual(Object.keys((await visible())[0]),['product','rating','body','updated']);
  assert.equal((await visible())[0].rating,1);
  await moderate(workers,'staff',review.id,{version:2,status:'hidden',reason:'Personal data'});
  assert.equal((await visible()).length,0);
  await moderate(workers,'staff',review.id,{...publish,version:3});
  await mine('PATCH',{...item,body:''});
  assert.equal((await visible()).length,0);
  await assert.rejects(moderate(workers,'staff',review.id,{...publish,version:4}),{status:409});
  await denied('DELETE FROM bazaar.review_events');
  await mine('DELETE',{product:'1'});
  assert.equal((await db.query('SELECT FROM bazaar.review_events')).rowCount,3);
  assert.deepEqual(warnings,[]);
  console.log('Reviews rollback, eligibility, privacy, ownership, moderation, conflicts and immutable history passed');
}catch(e){
  console.error(e.code||e.name,e.message.replace(/PASSWORD.*/ig,'[hidden]').slice(0,160),e.stack.split('\n').filter(s=>s.includes('commerce-postgres')).at(-1));
  process.exitCode=1;
}finally{
  await workers.end();await db.end();
  if(existsSync(join(data,'postmaster.pid')))run('pg_ctl',['-D',data,'-m','fast','-t','150','-w','stop']);
  if(!existsSync(join(data,'postmaster.pid')))rmSync(root,{recursive:true});
  assert.equal(existsSync(root),false);
  console.log('Disposable cluster removed');
}
