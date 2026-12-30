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
  await workers.query('INSERT INTO bazaar.styling VALUES($1,$2)',[serviceId,{id:serviceId,isActive:true,name:'Fixture',durationMinutes:30,startingPrice:100}]);
  const slot={serviceId,phone:'9876543210',eventDate:'2099-05-01',timeSlot:'10:00'};
  await appointment(booking,owner,slot,true,workers);
  await assert.rejects(appointment(randomUUID(),owner,slot,true,workers),{status:409});
  await assert.rejects(appointment(booking,'unrelated',{status:'Cancelled'},false,workers),{status:404});
  await appointment(booking,null,{status:'Confirmed'},false,workers,'staff');
  await appointment(booking,null,{status:'Completed'},false,workers,'staff');
  assert.equal((await db.query('SELECT FROM bazaar.booking_events')).rowCount,3);
  console.log('Role denials, shopper persistence, booking isolation and audit passed');
  const {recordWhatsAppOrder,persistCodOrder,quoteCodOrder,cancelOwnedCod,trackCodOrder,changeCod}=await import('../src/store/codOrders.js');
  const policy={feePaise:0,eligible:['600001'],excluded:[],areas:'',exclusions:''};
  await db.query('UPDATE bazaar.delivery_draft SET approved=$1,draft=$1,active=true',[policy]);
  const delivery={name:'Fixture',phone:'9876543210',house:'1',street:'Test',city:'Test',area:'Test',state:'Test',pin:'600001'};
  const web={lines:[{id:line,qty:2}],delivery,requestId:randomUUID(),expectedPaise:1100};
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
  assert.equal(await stock(),1);
  assert.equal(await trackCodOrder(workers,id,'9999999999'),null);
  assert.equal((await trackCodOrder(workers,id,delivery.phone)).total,11);
  for(const status of ['Confirmed','Packed','Shipped','Delivered'])await changeCod(workers,staff,id,status);
  await assert.rejects(changeCod(workers,staff,id,'collect'),{status:403});
  await changeCod(workers,{id:'finance',role:'accounts_admin'},id,'collect');
  assert.equal((await db.query('SELECT FROM bazaar.cod_events')).rowCount,8);
  console.log('Shared stock, COD quote, cancellation, concurrent WhatsApp replay, tracking and collection passed');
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
