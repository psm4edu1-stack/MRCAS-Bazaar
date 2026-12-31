import {candidate} from '../../deployment/phase6/prepare.mjs';
import {syncInventory} from '../src/scripts/syncInventory.mjs';
import assert from 'node:assert/strict';

// Called only from the synthetic branch of the disposable cluster rehearsal.
export async function fixtureTables(db){
  assert.equal(db.host,'127.0.0.1');
  assert.equal(db.user,'local_fixture');
  await db.query(`
    CREATE SCHEMA extensions;
    CREATE SCHEMA storage;
    CREATE SCHEMA auth;
    CREATE TABLE auth.users(id int PRIMARY KEY);
    INSERT INTO auth.users VALUES(1);
    CREATE TABLE auth.sessions(id uuid,user_id uuid,not_after timestamptz,private_fixture text);
    INSERT INTO auth.sessions VALUES ('00000000-0000-4000-8000-000000000001','00000000-0000-4000-8000-000000000002',NULL);
    CREATE TABLE storage.buckets(id text,public boolean);
    INSERT INTO storage.buckets VALUES('custom-references',false),('product-media',true),('site-assets',true);
    CREATE TABLE storage.objects AS SELECT generate_series(1,28) id;
    CREATE TABLE public.products AS SELECT generate_series(1,17) id,1 category_id,'sample'::text name,
      3 stock_qty,5.50 price,false offer_enabled,null::numeric offer_price,null::date offer_start_date,
      null::date offer_end_date,'active'::text status,'ready'::text product_type,null::timestamptz deleted_at,
      '[]'::jsonb sizes,'[]'::jsonb colours;
    CREATE TABLE public.categories AS SELECT generate_series(1,3) id,true is_active,'fixture'::text slug;
    ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
    ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
    CREATE TABLE public.product_media AS SELECT generate_series(1,22) id;
    CREATE TABLE public.admin_users AS SELECT 1 id;
  `);
  for(let i=0;i<13;i++)await db.query('CREATE TABLE public.fixture_'+i+'(id int)');
}

export async function testMigration(db){
  await fixtureTables(db);
  const sql=candidate();
  const warnings=[];
  const capture=n=>{if(n.severity==='WARNING')warnings.push(n.code)};
  db.on('notice',capture);
  try{await db.query(sql)}finally{db.off('notice',capture)}
  assert.deepEqual(warnings,[]);
  const empty=await db.query("SELECT to_regnamespace('bazaar') IS NULL AND NOT EXISTS(SELECT FROM pg_roles WHERE left(rolname,7)='bazaar_') ok");
  assert(empty.rows[0].ok);
  await db.query(sql.replace(/ROLLBACK;$/,'COMMIT;'));
  await db.query('SET ROLE bazaar_catalog_sync');
  assert.equal((await syncInventory(db,{expectedProducts:17,apply:true})).source,17);
  await db.query('RESET ROLE; SET ROLE bazaar_runtime');
  await db.query("INSERT INTO bazaar.shoppers VALUES ('fixture','test@example.invalid','s','h')");
  await db.query("SELECT id FROM bazaar.shoppers WHERE id='fixture' FOR UPDATE");
  await db.query('SELECT shopper,items,total_paise,id,status,created_at FROM bazaar.cod_orders');
  assert.equal((await db.query('SELECT stock FROM bazaar.inventory')).rowCount,17);
  assert.equal((await db.query("UPDATE bazaar.delivery_draft SET draft='{}',changed_at=now() WHERE singleton RETURNING draft")).rowCount,1);
  for(const statement of ['UPDATE bazaar.delivery_draft SET approved=draft',
    'SELECT details FROM bazaar.delivery_addresses','DELETE FROM bazaar.cod_events',
    'DELETE FROM bazaar.delivery_draft','UPDATE bazaar.inventory SET stock=0','DELETE FROM bazaar.cod_orders',
    'SELECT delivery FROM bazaar.cod_orders','DELETE FROM bazaar.appointments',
    'SELECT * FROM bazaar.payment_orders','SELECT * FROM auth.sessions'])
      await assert.rejects(db.query(statement),{code:'42501'});
  await db.query('RESET ROLE');
  assert.equal((await db.query("SELECT to_regprocedure('public.admin_session_active(uuid,uuid)') IS NULL AS absent")).rows[0].absent,true);
  if(process.env.NODE_ENV==='test'){
    const {runtimeProbe}=await import('../src/store/runtimeProbe.js');
    await db.query('BEGIN');
    try{
      await db.query('CREATE ROLE bazaar_api_stage LOGIN INHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION NOBYPASSRLS CONNECTION LIMIT 6');
      await db.query('GRANT bazaar_runtime TO bazaar_api_stage WITH INHERIT TRUE, SET FALSE, ADMIN FALSE');
      await db.query('SET SESSION AUTHORIZATION bazaar_api_stage');
      assert.equal((await db.query(runtimeProbe)).rows[0].restricted,true);
      await db.query('RESET SESSION AUTHORIZATION; GRANT UPDATE ON bazaar.inventory TO bazaar_api_stage; SET SESSION AUTHORIZATION bazaar_api_stage');
      assert.equal((await db.query(runtimeProbe)).rows[0].restricted,false);
      console.log('Restricted login accepted and excess inventory permission rejected.');
    }finally{await db.query('ROLLBACK')}
    // Exercise simultaneous purchases against the disposable local cluster only.
    const {default:pg}=await import('pg');
    const {randomUUID}=await import('node:crypto');
    const {persistCodOrder}=await import('../src/store/codOrders.js');
    const clients=new pg.Pool({host:'127.0.0.1',port:db.port,database:db.database,user:'local_fixture',
      password:db.password,ssl:false,max:3,connectionTimeoutMillis:5000,statement_timeout:8000});
    try{
      await db.query("INSERT INTO bazaar.shoppers VALUES('peer','peer@example.invalid','s','h')");
      const line=randomUUID();
      await db.query("INSERT INTO bazaar.cart_lines VALUES ('fixture',$1,'1',2,'{}'),('peer',$1,'1',2,'{}')",[line]);
      const policy={tariff:'india-flat-v1',rates:{tamilNadu:6000,restOfIndia:10000},feePaise:null,eligible:['600001'],excluded:[],areas:'',exclusions:''};
      await db.query('UPDATE bazaar.delivery_draft SET approved=$1,draft=$1,active=true',[policy]);
      const order={requestId:randomUUID(),expectedPaise:7100,lines:[{id:line,qty:2}],
        delivery:{name:'Test',phone:'9000000000',house:'Sample',street:'Sample',area:'Sample',city:'Sample',country:'India',state:'Tamil Nadu',pin:'600001'}};
      const results=await Promise.allSettled(['fixture','peer'].map(owner=>persistCodOrder(clients,owner,order)));
      assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
      assert.equal(results.find(r=>r.status==='rejected').reason.status,409);
      const winner=results[0].status==='fulfilled'?'fixture':'peer';
      const repeats=await Promise.all([1,2].map(()=>persistCodOrder(clients,winner,order)));
      assert(repeats.every(r=>r.reused&&r.orderNumber===repeats[0].orderNumber));
      assert.equal((await db.query("SELECT stock FROM bazaar.inventory WHERE product='1'")).rows[0].stock,1);
      assert.equal((await db.query('SELECT * FROM bazaar.cod_orders')).rowCount,1);
      console.log('Concurrent COD last-stock and replay checks passed.');
    }finally{await clients.end()}
  }
  console.log('Preview migration, rollback, sync, restricted access and managed access denial passed.');
}
