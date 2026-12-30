// Disposable cluster only. No hosted credentials, application data or archive input.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {randomUUID} from 'node:crypto';
import {mkdtempSync,writeFileSync,rmSync,existsSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {createServer} from 'node:net';
import pg from 'pg';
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
  const {DatabaseSync}=await import('node:sqlite');
  const {readFileSync}=await import('node:fs');
  const {tables,migrate,verify}=await import('../src/scripts/vps-migrate.mjs');
  const file=join(root,'fixture.sqlite');
  const local=new DatabaseSync(file);
  local.exec(readFileSync(new URL('../src/store/market.sql',import.meta.url),'utf8'));
  local.exec("INSERT INTO shoppers VALUES('s','shop@example.invalid','fixture','fixture');INSERT INTO wishes VALUES('s','p');INSERT INTO sessions VALUES('expired','s',1)");
  local.close();
  await db.query('CREATE ROLE bazaar_runtime;CREATE ROLE bazaar_owner');
  await db.query('CREATE DATABASE target OWNER bazaar_owner');
  for(const table of tables)await db.query('CREATE TABLE public.'+table+' (id text)');
  await db.query("ALTER TABLE public.products ADD COLUMN stock_qty int,ADD COLUMN name text,ADD COLUMN price numeric;INSERT INTO public.products VALUES('p',3,'fixture',2.50)");
  const target=new pg.Client({...adminConfig,database:'target'});
  await target.connect();
  try{
    await target.query('SET ROLE bazaar_owner');
    await migrate(target,file,db);
    assert.equal((await target.query("SELECT to_regnamespace('bazaar')")).rows[0].to_regnamespace,null);
    await migrate(target,file,db,true);
    await assert.rejects(migrate(target,file,db,true));
    await verify(target);
    assert.equal((await target.query('SELECT * FROM bazaar.sessions')).rowCount,0);
    await target.query('RESET ROLE;SET ROLE bazaar_runtime');
    await assert.rejects(target.query('SELECT * FROM bazaar.source_customers'),{code:'42501'});
    await assert.rejects(target.query('UPDATE bazaar.inventory SET stock=0'),{code:'42501'});
    await target.query('SELECT * FROM bazaar.source_products');
    await target.query('RESET ROLE;SET ROLE bazaar_owner');
    const dump=join(root,'test.dump');
    const tool=(cmd,args)=>execFileSync(exe(cmd),['-h','127.0.0.1','-p',String(port),'-U',adminConfig.user,...args],
      {env:{...process.env,PGPASSWORD:adminConfig.password},windowsHide:true,timeout:60000,stdio:'ignore'});
    tool('pg_dump',['-Fc','--no-owner','--exclude-table-data=bazaar.sessions','-f',dump,'target']);
    await db.query('CREATE DATABASE restored OWNER bazaar_owner');
    tool('pg_restore',['-d','restored','--role=bazaar_owner','--single-transaction','--exit-on-error','--no-owner',dump]);
    const restored=new pg.Client({...adminConfig,database:'restored'});
    await restored.connect();
    try{await verify(restored)}finally{await restored.end()}
    console.log('Native PG17 dump and isolated restore passed');
    await target.query('UPDATE bazaar.inventory SET stock=1');
    await assert.rejects(verify(target),/Integrity mismatch/);
    console.log('Rollback, fresh import, re-import denial, session exclusion, runtime grants and drift checks passed');
  }finally{await target.end()}
}catch(e){
  console.error(e.code||e.name,e.message.replace(/PASSWORD.*/ig,'[hidden]').slice(0,160),e.stack.split('\n').filter(s=>s.includes('vps-migration')).at(-1));
  process.exitCode=1;
}finally{
  await workers.end();await db.end();
  if(existsSync(join(data,'postmaster.pid')))run('pg_ctl',['-D',data,'-m','fast','-t','150','-w','stop']);
  if(!existsSync(join(data,'postmaster.pid')))rmSync(root,{recursive:true});
  assert.equal(existsSync(root),false);
  console.log('Disposable cluster removed');
}
