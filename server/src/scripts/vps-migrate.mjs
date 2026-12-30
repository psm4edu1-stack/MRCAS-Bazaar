import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import pg from 'pg';

export const tables='categories makers admin_users products product_media product_credits customers coupons orders order_items custom_requests service_bookings blocked_dates reviews banners audit_logs order_counters'.split(' ');
const local=['shoppers','shopper_profiles','styling','unavailable_dates','cart_lines','wishes','appointments','design_requests'];
const check=(condition,msg)=>{if(!condition)throw Error(msg)};
const script=name=>readFileSync(new URL('../../sql/'+name+'.sql',import.meta.url),'utf8');
const nested=name=>script(name).replace(/^BEGIN;$/m,'').replace(/^COMMIT;$/m,'');
const hash=rows=>createHash('sha256').update(JSON.stringify(rows.sort())).digest('hex');
const snapshot=async(c,table)=>hash((await c.query('SELECT to_jsonb(t)::text AS value FROM bazaar.'+table+' t')).rows.map(r=>r.value));

export async function verify(c){
  const manifest=(await c.query('SELECT * FROM bazaar.import_receipt')).rows;
  check(manifest.length===local.length+tables.length+1,'Incomplete receipt');
  for(const name of [...local,'inventory',...tables.map(t=>'source_'+t)]){
    const entry=manifest.find(r=>r.name===name);
    check(entry && entry.digest===await snapshot(c,name),'Integrity mismatch '+name);
  }
  const {rows:[r]}=await c.query(`SELECT count(*)::int products, sum(stock)::bigint units,
    (SELECT count(*) FROM bazaar.source_product_media) media FROM bazaar.inventory`);
  check(r.products>0,'Empty catalogue');
  console.log('Verified immutable import baseline',r);
}

export async function migrate(db,sqlite,source,apply=false){
  const src=new DatabaseSync(sqlite,{readOnly:true});
  try{
    src.exec('PRAGMA trusted_schema=OFF; BEGIN');
    check(src.prepare('PRAGMA integrity_check').get().integrity_check==='ok' &&
      !src.prepare('PRAGMA foreign_key_check').all().length,'SQLite integrity');
    const schema=src.prepare("SELECT name FROM sqlite_schema WHERE type='table' AND name NOT LIKE 'sqlite_%'").all().map(r=>r.name);
    check(schema.every(t=>[...local,'sessions','applied'].includes(t)),'Unmapped SQLite tables');
    await source.query("BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY");
    await source.query("SET LOCAL TIME ZONE 'UTC'; SET LOCAL row_security=off");
    const names=(await source.query("SELECT tablename FROM pg_tables WHERE schemaname='public'")).rows.map(r=>r.tablename);
    check(names.sort().join() === [...tables].sort().join(),'Source schema drift');
    check(!(await source.query("SELECT 1 FROM pg_namespace WHERE nspname='bazaar'")).rowCount,'Existing cloud bazaar schema needs separate reconciliation');
    await db.query('BEGIN');
    await db.query("SET LOCAL TIME ZONE 'UTC'; SET LOCAL lock_timeout='5s'");
    check((await db.query("SELECT current_setting('server_version_num')::int/10000 AS major")).rows[0].major===17,'Target version');
    await db.query(script('base'));
    await db.query(script('constraints'));
    await db.query(nested('cod_orders'));
    await db.query(nested('cod_orders_channel'));
    await db.query(script('delivery_draft').replaceAll('PUBLIC, anon, authenticated, bazaar_runtime','PUBLIC, bazaar_runtime')
      .replace(', UPDATE(draft,active,changed_at)',''));
    await db.query(`CREATE TABLE bazaar.import_receipt(name text PRIMARY KEY,digest text NOT NULL);
      REVOKE ALL ON ALL FUNCTIONS IN SCHEMA bazaar FROM PUBLIC;
      GRANT USAGE ON SCHEMA bazaar TO bazaar_runtime;
      GRANT SELECT ON bazaar.shoppers,bazaar.shopper_profiles,bazaar.cart_lines,bazaar.wishes,
        bazaar.styling,bazaar.appointments,bazaar.unavailable_dates,bazaar.design_requests TO bazaar_runtime;
      GRANT SELECT(stock) ON bazaar.inventory TO bazaar_runtime;
      GRANT SELECT,INSERT,DELETE ON bazaar.sessions TO bazaar_runtime;`);
    async function record(name,count){
      const actual=(await db.query('SELECT count(*)::int n FROM bazaar.'+name)).rows[0].n;
      check(count===actual,'Count mismatch '+name);
      await db.query('INSERT INTO bazaar.import_receipt VALUES($1,$2)',[name,await snapshot(db,name)]);
      console.log(name,actual);
    }
    for(const table of tables){
      const name='source_'+table;
      const raw=(await source.query('SELECT to_jsonb(t)::text AS payload FROM public.'+table+' t')).rows;
      await db.query('CREATE TABLE bazaar.'+name+'(payload jsonb NOT NULL)');
      for(const row of raw)await db.query('INSERT INTO bazaar.'+name+' VALUES($1)',[row.payload]);
      const copy=await db.query('SELECT payload::text AS payload FROM bazaar.'+name);
      check(hash(raw.map(r=>r.payload))===hash(copy.rows.map(r=>r.payload)),'Cloud mismatch '+table);
      await record(name,raw.length);
    }
    for(const table of local){
      const records=src.prepare('SELECT * FROM '+table).all();
      for(const row of records){
        if(table==='design_requests' && !('shopper' in row))row.shopper=null;
        const keys=Object.keys(row);
        const cols=(await db.query("SELECT column_name FROM information_schema.columns WHERE table_schema='bazaar' AND table_name=$1",[table])).rows.map(r=>r.column_name);
        check([...keys].sort().join()===cols.sort().join(),'Schema mismatch '+table);
        const params=keys.map((_,i)=>'$'+(i+1)).join(',');
        const saved=(await db.query('INSERT INTO bazaar.'+table+'('+keys.join(',')+') VALUES('+params+') RETURNING *',Object.values(row))).rows[0];
        for(const k of keys){
          if(['data','options'].includes(k)){
            const {rows:[v]}=await db.query('SELECT $1::jsonb=$2::jsonb AS ok',[row[k],JSON.stringify(saved[k])]);
            check(v.ok,'JSON mismatch');
          }else check(row[k]===saved[k],'Field mismatch '+table);
        }
      }
      await record(table,records.length);
    }
    await db.query(`INSERT INTO bazaar.inventory(product,name,stock,price_paise,active,sizes,colours)
      SELECT payload->>'id',payload->>'name',(payload->>'stock_qty')::int,
        (payload->>'price')::numeric*100,false,
        ARRAY(SELECT jsonb_array_elements_text(payload->'sizes')),
        ARRAY(SELECT jsonb_array_elements_text(payload->'colours'))
        FROM bazaar.source_products WHERE (payload->>'price')::numeric*100=trunc((payload->>'price')::numeric*100)`);
    await record('inventory',(await db.query('SELECT FROM bazaar.source_products')).rowCount);
    check(!(await db.query(`SELECT FROM (SELECT product FROM bazaar.wishes UNION SELECT product FROM bazaar.cart_lines
      UNION SELECT payload->>'product_id' FROM bazaar.source_product_media) t
      LEFT JOIN bazaar.inventory USING(product) WHERE inventory.product IS NULL`)).rowCount,'Unlinked product');
    for(const name of ['products','product_media','categories','makers']){
      await db.query('GRANT SELECT ON bazaar.source_'+name+' TO bazaar_runtime');
    }
    await verify(db);
    await source.query('ROLLBACK');
    await db.query(apply?'COMMIT':'ROLLBACK');
    console.log(apply?'New isolated database populated':'Rehearsal rolled back');
  }catch(error){
    await db.query('ROLLBACK').catch(()=>{});
    await source.query('ROLLBACK').catch(()=>{});
    throw error;
  }finally{src.close()}
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const [mode,name,file]=process.argv.slice(2);
  const target=new pg.Client({host:'/var/run/postgresql',port:5432,user:'bazaar_owner',database:name,ssl:false});
  let source;
  try{
    check(/^mrcas_(stage|restore_[0-9]+)$/.test(name),'Unexpected database');
    await target.connect();
    if(mode==='verify')await verify(target);
    else{
      check(name==='mrcas_stage' && ['rehearse','approved-import'].includes(mode),'Mode');
      const url=new URL(process.env.SOURCE_URL);
      check(/^aws-\d+-ap-south-1\.pooler\.supabase\.com$/.test(url.hostname)&&url.port==='5432'&&
        url.protocol==='postgresql:'&&url.pathname==='/postgres'&&!url.search&&!url.hash&&
        /^bazaar_export\.[a-z0-9]{20}$/.test(url.username),'Source restricted reader');
      source=new pg.Client({connectionString:url.href,ssl:{ca:readFileSync(process.env.SOURCE_CA),rejectUnauthorized:true},connectionTimeoutMillis:10000});
      await source.connect();
      await migrate(target,file,source,mode==='approved-import');
    }
  }catch(e){console.error('Stopped. Check source visibility, schema, constraints and target baseline.',e.code||'validation');process.exitCode=1}
  finally{await source?.end();await target.end()}
}
