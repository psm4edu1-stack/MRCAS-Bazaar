// No host, user, database, restore SQL or connection URI is accepted from the caller.
import {spawnSync} from 'node:child_process';
import {randomUUID, randomInt, createHash} from 'node:crypto';
import {mkdtempSync,readFileSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import assert from 'node:assert/strict';
import pg from 'pg';
import sharp from 'sharp';
import {recover as readStorage,gpgSession} from './staging-storage.mjs';
import {recover as readDatabase} from './staging-restore.mjs';
import {catalog,diagnostics,publicInventory,copySets,compareCopies,definitions,isApprovedPlatformError,isApprovedUnsupportedExtension} from './restoreDiagnostics.mjs';

const folder='C:/Users/RAJA/Desktop/MRCAS-Supabase-Backup-20261230-080638';
const tools='C:/Program Files/PostgreSQL/18/bin/';
const bin=process.env.MRCAS_PG17_BIN;
const env=Object.fromEntries(Object.entries(process.env).filter(([key])=>!/^PG/i.test(key)));
const hash=b=>createHash('sha256').update(b).digest('hex');
const database='staging-1798601291095.dump.gpg', storage='storage-1798602836817.gpg';
const dbHash='2b80606f6b8d5dea3c6bf1069a017b31d53232a7623b024a568a8da129e73a61';
const storageHash='9a35106e72a76190849e4534f0b9a6ca9cf78a27033619816507cc65b71e213b';
let stage='input';
function decrypt(name,expected,key) {
  stage='archive key format check';
  assert(key.length>=24 && !/[\r\n\0]/.test(key),'Archive passphrase must be at least 24 characters with no control characters');
  const path=join(folder,name);
  stage='encrypted archive file access';
  const encrypted=readFileSync(path);
  stage='encrypted archive SHA-256 verification';
  assert.equal(hash(encrypted),expected,'Encrypted archive SHA-256 checksum mismatch');
  stage='SHA-256 sidecar file verification';
  assert.equal(readFileSync(path+'.sha256','utf8').trim().toLowerCase(),expected+'  '+name,'SHA-256 sidecar file mismatch');
  if(name===database) {
    stage='database manifest verification';
    const manifest=JSON.parse(readFileSync(path+'.manifest.json','utf8'));
    assert(manifest.archive===name && manifest.project==='mrcas-bazaar-staging' &&
      manifest.bytes===encrypted.length && manifest.sha256.toLowerCase()===expected,
      'Database manifest mismatch: archive name, project, byte count, or SHA-256 does not match verified backup');
  }
  stage='GPG decryption';
  return gpgSession(key,crypt=>crypt(encrypted,true));
}

export async function reconcile(objects,archive) {
  const pending=new Map(objects.map(row=>[row.id,row]));
  assert.equal(pending.size,objects.length);
  const images=[];
  const counts=readStorage(archive,(row,bytes)=>{
    const source=pending.get(row.id);
    assert(source && pending.delete(row.id) && source.bucket_id===row.bucket_id &&
      source.name===row.name && source.metadata.size===bytes.length &&
      source.metadata.mimetype===row.metadata.mimetype);
    const tag=m=>m.eTag??m.etag;
    assert.equal(tag(source.metadata),tag(row.metadata));
    images.push([bytes,row.metadata.mimetype]);
  });
  assert.equal(pending.size,0);
  const formats={jpeg:'image/jpeg',png:'image/png',webp:'image/webp',gif:'image/gif',avif:'image/avif'};
  for (const [bytes,mime] of images) {
    const image=sharp(bytes,{failOn:'warning',limitInputPixels:40000000});
    const meta=await image.metadata();
    const type=meta.format==='heif' && meta.compression==='av1'?'avif':meta.format;
    assert(formats[type] && formats[type]===mime);
    await image.stats();
  }
  return counts;
}

function run(file,args,extra={}) {
  const result=spawnSync(file,args,{env,windowsHide:true,timeout:180000,maxBuffer:128*1024*1024,...extra});
  if(result.error||result.status!==0)throw new Error('Local utility failed ('+(result.error?.code??result.status)+')');
  return result.stdout;
}
function protect(root) {
  // Run only against this newly created directory. No existing folder permissions change.
  const script=String.raw`
    $ErrorActionPreference='Stop'
    $p=$env:REHEARSAL_ROOT
    $sid=[Security.Principal.WindowsIdentity]::GetCurrent().User
    $acl=Get-Acl -LiteralPath $p
    $acl.SetAccessRuleProtection($true,$false)
    $acl.AddAccessRule([Security.AccessControl.FileSystemAccessRule]::new($sid,'FullControl','ContainerInherit,ObjectInherit','None','Allow'))
    Set-Acl -LiteralPath $p -AclObject $acl
    if(Get-Command Get-BitLockerVolume -ErrorAction SilentlyContinue){
      $volume=Get-BitLockerVolume -MountPoint ([IO.Path]::GetPathRoot($p)) -ErrorAction SilentlyContinue
    }
    if($volume.ProtectionStatus -eq 'On' -and $volume.VolumeStatus -eq 'FullyEncrypted'){exit 0}
    cipher.exe /e /a $p | Out-Null
    $probe=Join-Path $p 'probe'
    [IO.File]::WriteAllText($probe,'synthetic')
    if(!((Get-Item $probe).Attributes -band [IO.FileAttributes]::Encrypted)){exit 1}
  `;
  run('powershell.exe',['-NoProfile','-NonInteractive','-Command',script],
    {env:{...env,REHEARSAL_ROOT:root}});
}

export async function native(dump,synthetic,objects=[],shopCheck) {
  stage='PostgreSQL 17.12 version';
  assert(/17\.12\b/.test(run(join(bin,'postgres.exe'),['--version']).toString()));
  const root=mkdtempSync(join(tmpdir(),'mrcas-pg17-recovery-'));
  const data=join(root,'data'),pw=join(root,'pw'),ctl=join(bin,'pg_ctl.exe');
  const port=randomInt(49000,61000),password=randomUUID(),loader=randomUUID();
  const config={host:'127.0.0.1',port,user:'local_fixture',database:'postgres',password,ssl:false,connectionTimeoutMillis:5000};
  let db=new pg.Client(config);
  let started=false;
  try {
    if(!synthetic){stage='protected workspace (requires EFS or verified BitLocker)';protect(root)}
    stage='cluster initialization';
    writeFileSync(pw,password,{flag:'wx'});
    run(join(bin,'initdb.exe'),['-D',data,'-U',config.user,'-A','scram-sha-256','--pwfile='+pw,'-E','UTF8','--no-locale','--no-sync'],{stdio:'ignore'});
    const start=extra=>run(ctl,['-D',data,'-t','150','-l',join(root,'log'),'-o','-h 127.0.0.1 -p '+port+' -c log_statement=none -c log_min_error_statement=panic '+extra,'-w','start'],{stdio:'ignore'});
    start('');
    started=true;
    await db.connect();
    assert.equal((await db.query('SHOW server_version_num')).rows[0].server_version_num,'170012');
    assert.equal((await db.query('SHOW port')).rows[0].port,String(port));
    stage='local provider stand-ins';
    for(const role of ['anon','authenticated','service_role','authenticator','postgres','supabase_admin',
      'supabase_auth_admin','supabase_storage_admin','supabase_realtime_admin','dashboard_user','supabase_read_only_user',
      'supabase_replication_admin','supabase_functions_admin','pgbouncer']) {
      await db.query('CREATE ROLE '+role+' NOLOGIN NOSUPERUSER NOBYPASSRLS');
    }
    await db.query("CREATE ROLE recovery_loader LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOBYPASSRLS PASSWORD '"+loader+"'");
    for(const name of ['baseline','recovery','application'])await db.query('CREATE DATABASE '+name+' OWNER recovery_loader TEMPLATE template0');
    const args=['-w','-h','127.0.0.1','-p',String(port)];
    if(shopCheck)return await shopCheck({db,config,loader,args,run,env,tools});
    if(synthetic){
      await db.query('CREATE DATABASE source TEMPLATE template0');
      const source=new pg.Client({...config,database:'source'});
      await source.connect();
      try {
        await source.query(`CREATE SCHEMA extensions; CREATE EXTENSION pg_stat_statements WITH SCHEMA extensions;
          CREATE EXTENSION btree_gist; CREATE SCHEMA auth;
          CREATE TABLE auth.users(id int PRIMARY KEY, created_at timestamptz); INSERT INTO auth.users VALUES(1,'2026-12-30 23:59:59.123456+00');
          CREATE TABLE public.demo(id integer PRIMARY KEY REFERENCES auth.users(id) CHECK(id>0));
          INSERT INTO public.demo VALUES(1); ALTER TABLE public.demo ENABLE ROW LEVEL SECURITY;
          CREATE POLICY example_read ON public.demo FOR SELECT TO authenticated USING(true);
          CREATE INDEX demo_lookup ON public.demo(id);
          CREATE FUNCTION public.test_trigger() RETURNS trigger LANGUAGE plpgsql AS $$BEGIN RETURN NEW; END$$;
          CREATE TRIGGER example_trig BEFORE UPDATE ON public.demo FOR EACH ROW EXECUTE FUNCTION public.test_trigger();
          GRANT SELECT ON public.demo TO authenticated`);
      } finally {await source.end()}
      dump=run(tools+'pg_dump.exe',[...args,'-U',config.user,'-Fc','source'],{env:{...env,PGPASSWORD:password,PGTZ:'UTC'}});
    }
    stage='archive table of contents';
    const toc=run(tools+'pg_restore.exe',['--list'],{input:dump}).toString('utf8');
    const entries=toc.split(/\r?\n/).map(line=>line.replace(/^\d+; \d+ \d+ /,''));
    const inventory=Object.fromEntries(['SCHEMA','TABLE DATA','CONSTRAINT','FK CONSTRAINT','EXTENSION',
      'POLICY','ROW SECURITY','ACL','DEFAULT ACL','TRIGGER','INDEX'].map(type=>
      [type,entries.filter(line=>line.startsWith(type+' ')).length]));
    console.log('Archive inventory',inventory);
    const index=catalog(toc);
    const receipt={schemaVersion:1,archiveSha256:hash(dump),approval:'closed',inventory,stages:{}};
    const save=()=>{
      if(!synthetic){
        const name='recovery-diagnostics-'+Date.now()+'.json';
        writeFileSync(join(folder,name),JSON.stringify(receipt,null,2),{flag:'wx',flush:true});
        console.log('Sanitized cumulative receipt',name);
      }
    };
    function restore(name,select){
      const list=join(root,name+'.list');
      const selected=[...index].filter(([id,item])=>select(item,id));
      if(name!=='baseline')writeFileSync(list,selected.map(([id])=>id+';\n').join(''),{flag:'wx'});
      const result=spawnSync(tools+'pg_restore.exe',[...args,'-U','recovery_loader','-d',name,
        '--verbose','--no-owner','--no-tablespaces','--no-publications','--no-subscriptions',
        ...(name==='baseline'?[]:['--use-list',list])],{
        env:{...env,PGPASSWORD:loader,PGCONNECT_TIMEOUT:'6',LC_MESSAGES:'C'},input:dump,windowsHide:true,
        timeout:240000,maxBuffer:16*1024*1024});
      assert(!result.error && [0,1].includes(result.status));
      const report=diagnostics(result.stderr.toString(),index,result.status);
      report.selected=selected.length;
      receipt.stages[name]=report;
      if(name==='baseline'&&!synthetic)report.matchesPriorCount=report.errors.length===50;
      console.log(name,'exit',report.status,'errors',report.errors.length,'warnings',report.warnings.length,report.totals);
      save();
      return report;
    }
    stage='original configuration replay';
    const baseline=restore('baseline',()=>true);
    if(synthetic)assert(baseline.totals.local_configuration>0);
    stage='local baseline shutdown';
    await db.end();
    run(ctl,['-D',data,'-t','150','-m','fast','-w','stop'],{stdio:'ignore'});
    started=false;
    stage='local statistics module preload';
    start('-c shared_preload_libraries=pg_stat_statements -c compute_query_id=on -c pg_stat_statements.save=off');
    started=true;
    db=new pg.Client(config);
    await db.connect();
    const setup=new pg.Client({...config,database:'recovery'});
    await setup.connect();
    const provided=new Set();
    try {
      assert.equal((await setup.query('SHOW shared_preload_libraries')).rows[0].shared_preload_libraries,'pg_stat_statements');
      // Never run archive-sourced SQL as the cluster administrator.
      const ddl=run(tools+'pg_restore.exe',['--schema-only','--file=-'],{input:dump}).toString('utf8');
      const schema=/CREATE EXTENSION IF NOT EXISTS pg_stat_statements WITH SCHEMA (extensions|public);/.exec(ddl)?.[1];
      assert(schema);
      if(schema==='extensions')await setup.query('CREATE SCHEMA extensions AUTHORIZATION recovery_loader');
      await setup.query('CREATE EXTENSION pg_stat_statements WITH SCHEMA '+schema);
      await setup.query('SELECT count(*) FROM '+schema+'.pg_stat_statements');
      const comment=(await setup.query("SELECT obj_description(oid,'pg_extension') AS description FROM pg_extension WHERE extname='pg_stat_statements'")).rows[0].description;
      const sameComment=ddl.includes("COMMENT ON EXTENSION pg_stat_statements IS '"+comment.replaceAll("'","''")+"';");
      for(const [id,{entry}] of index){
        if((schema==='extensions'&&/^SCHEMA - extensions /.test(entry)) ||
           /^EXTENSION - pg_stat_statements\b/.test(entry) ||
           (sameComment&&/^COMMENT - EXTENSION pg_stat_statements\b/.test(entry)))provided.add(id);
      }
      receipt.providedLocally={module:'pg_stat_statements',schema,preloadVerified:true,matchingComment:sameComment,toc:[...provided]};
    } finally {await setup.end()}
    stage='corrected native restore';
    const full=restore('recovery',(_,id)=>!provided.has(id));
    stage='application restore';
    // Keep public object ACLs. Default ACLs are source-role provisioning, audited on the full pass.
    const inApp=item=>item.scope==='public' && item.kind!=='DEFAULT ACL';
    const authDependency=entry=>/^(SCHEMA - auth |TYPE auth |FUNCTION auth (uid|role|jwt|email)\(\) |TABLE( DATA)? auth users |CONSTRAINT auth users users_pkey |DEFAULT auth users )/.test(entry);
    const app=restore('application',item=>inApp(item)||authDependency(item.entry));
    const appDb=new pg.Client({...config,database:'application',user:'recovery_loader',password:loader,statement_timeout:10000});
    await appDb.connect();
    try {
      stage='application round-trip validation';
      const exportApplication=zone=>run(tools+'pg_dump.exe',[...args,'-U','recovery_loader','-Fc','application'],
        {env:{...env,PGPASSWORD:loader,...(zone?{PGTZ:zone}:{})}});
      // Preserve a separate comparison in the native cluster's zone. Never rewrite COPY fields.
      const exported=exportApplication('UTC');
      const exportedIndex=catalog(run(tools+'pg_restore.exe',['--list'],{input:exported}).toString('utf8'));
      const appList=map=>publicInventory(new Map([...map].filter(([,item])=>inApp(item))));
      const extract=(input,flags)=>run(tools+'pg_restore.exe',['--file=-','--no-owner',...flags],{input}).toString('utf8');
      const records=input=>copySets(extract(input,['--data-only','--schema=public','--schema=auth']));
      const wanted=records(dump), got=records(exported);
      const expected=[...wanted].filter(([key])=>/^COPY (public\.|auth\.users )/.test(key));
      const checks=app.checks={};
      checks.toc=JSON.stringify(appList(index))===JSON.stringify(appList(exportedIndex));
      const ddl=input=>definitions(extract(input,['--schema-only','--schema=public','--no-privileges']));
      const sourceDDL=ddl(dump);
      checks.definitions=sourceDDL.length>0 && JSON.stringify(sourceDDL)===JSON.stringify(ddl(exported));
      checks.definitionsCompared=sourceDDL.length;

      if (synthetic && !checks.definitions) {
        const restoredDDL = ddl(exported);
        console.log('Synthetic schema differences:', {
          sourceCount: sourceDDL.length,
          restoredCount: restoredDDL.length,
          sourceOnly: sourceDDL.filter(
            item => !restoredDDL.includes(item)
          ),
          restoredOnly: restoredDDL.filter(
            item => !sourceDDL.includes(item)
          )
        });
      }
      const nativeRows=records(exportApplication(synthetic?'Asia/Kolkata':null));
      app.nativeZoneComparison=compareCopies(expected,nativeRows);
      app.rowComparison=compareCopies(expected,got);
      app.utcOnlyMatch=!app.nativeZoneComparison.identical && app.rowComparison.identical;
      console.log('Native zone COPY counts',app.nativeZoneComparison,'UTC only match',app.utcOnlyMatch);
      if(synthetic){
        assert.equal(app.nativeZoneComparison.changedTables,1);
        assert.equal(app.utcOnlyMatch,true);
      }
      console.log('COPY counts',app.rowComparison);
      checks.identicalRows=app.rowComparison.identical && expected.length===got.size && expected.length>0 &&
        expected.every(([header,rows])=>JSON.stringify(rows)===JSON.stringify(got.get(header)));
      checks.adminSource=expected.some(([key])=>key.startsWith('COPY auth.users '));
      checks.tablesCompared=expected.length;
      const invalid=await appDb.query("SELECT count(*)::int n FROM pg_index WHERE indrelid IN (SELECT oid FROM pg_class WHERE relnamespace='public'::regnamespace) AND (NOT indisvalid OR NOT indisready)");
      checks.indexesReady=invalid.rows[0].n===0;
      if(!synthetic){
        checks.linkedAdmin=(await appDb.query('SELECT count(*)::int n FROM public.admin_users JOIN auth.users USING(id)')).rows[0].n===1;
        const media=(await appDb.query('SELECT storage_path,media_url,thumbnail_url FROM public.product_media m JOIN public.products p ON p.id=m.product_id')).rows;
        const keys=new Set(objects.filter(o=>o.bucket_id==='product-media').map(o=>o.name));
        const prefix='https://mkhhridvddijgsgshcam.supabase.co/storage/v1/object/public/product-media/';
        const matches=url=>url.startsWith(prefix)&&keys.has(decodeURIComponent(url.slice(prefix.length).split('?')[0]));
        checks.mediaEntries=media.length;
        checks.missingMedia=media.filter(m=>m.storage_path &&
          (!keys.has(m.storage_path+'.webp')||!keys.has(m.storage_path+'-small.webp')||
           !matches(m.media_url)||!m.thumbnail_url||!matches(m.thumbnail_url))).length;
        checks.storageLinks=media.length===22 && checks.missingMedia===0 &&
          media.some(m=>m.storage_path) && media.every(m=>[m.media_url,m.thumbnail_url].filter(url=>url?.includes('/storage/v1/')).every(matches));
      }
      checks.publicTables=(await appDb.query("SELECT count(*)::int n FROM pg_tables WHERE schemaname='public'")).rows[0].n;
      checks.publicCount=checks.publicTables===(synthetic?1:17);
      app.verified=app.clean && Object.values(checks).every(value=>value!==false);
      console.log('Application validation',checks,'passed',app.verified);
      save();
    } finally {await appDb.end()}
    stage='catalog validation';
    const target=new pg.Client({...config,database:'recovery',user:'recovery_loader',password:loader,statement_timeout:10000});
    await target.connect();
    try {
      const stats=(await target.query("SELECT (SELECT count(*)::int FROM pg_namespace WHERE nspname !~ '^pg_' AND nspname <> 'information_schema') schemas,(SELECT count(*)::int FROM pg_constraint WHERE connamespace NOT IN ('pg_catalog'::regnamespace,'information_schema'::regnamespace)) constraints,(SELECT count(*)::int FROM pg_extension) extensions,(SELECT count(*)::int FROM pg_policies) policies,(SELECT count(*)::int FROM pg_class WHERE relrowsecurity) rls_tables,(SELECT count(*)::int FROM pg_class WHERE relacl IS NOT NULL AND relnamespace NOT IN ('pg_catalog'::regnamespace,'information_schema'::regnamespace)) explicit_acls")).rows[0];
      const summary={...stats,restoreExit:full.status,errors:full.errors.length,
        roleStandIns:true,originalOwners:false,replication:false};
      console.log('Native 17.12 coverage',summary);
      const missingExtensions=entries.filter(line=>line.startsWith('EXTENSION - ')).map(line=>line.split(' ')[2])
        .filter(value=>/^[a-zA-Z0-9_-]+$/.test(value));
      const installed=new Set((await target.query('SELECT extname FROM pg_extension')).rows.map(row=>row.extname));
      const unsupported=missingExtensions.filter(value=>!installed.has(value));
      full.summary=summary;
      full.unsupported=unsupported.filter(name=>['pg_stat_statements','supabase_vault','pg_net','pg_cron','pg_graphql','pgsodium','vector','http','wrappers'].includes(name));
      full.otherUnsupported=unsupported.length-full.unsupported.length;
      save();
      if(unsupported.length)console.log('Unavailable extensions',full.unsupported,'other',full.otherUnsupported);
      if(synthetic){
        assert.equal(stats.policies,1);
        assert(stats.constraints>=2 && stats.extensions>=2 && stats.rls_tables===1 && stats.explicit_acls>=1);
        assert.equal((await target.query("SELECT has_table_privilege('authenticated','public.demo','SELECT') allowed")).rows[0].allowed,true);
        assert.equal((await target.query('SELECT count(*)::int n FROM public.demo')).rows[0].n,1);
      } else {
        const actual=(await target.query("SELECT (SELECT count(*)::int FROM pg_tables WHERE schemaname='public') tables,(SELECT count(*)::int FROM public.products) products,(SELECT count(*)::int FROM public.categories) categories,(SELECT count(*)::int FROM public.product_media m JOIN public.products p ON m.product_id=p.id) media,(SELECT count(*)::int FROM public.admin_users JOIN auth.users USING(id)) admins,(SELECT count(*)::int FROM storage.objects) objects,(SELECT count(*)::int FROM storage.buckets) buckets")).rows[0];
        assert.deepEqual(actual,{tables:17,products:17,categories:3,media:22,admins:1,objects:28,buckets:3});
        assert(stats.constraints>0 && stats.policies>0 && stats.explicit_acls>0 && stats.rls_tables>0);
        console.log('Native baseline counts matched');
      }
      stage='unresolved restore errors or unsupported dependencies';
      // Approved Supabase-managed platform error exceptions only. Application-level ACL, RLS,
      // ownership, extension dependency, missing object, and permission failures always block.
      const appErrors=full.errors.filter(e=>!isApprovedPlatformError(e));
      const unsupportedManaged=unsupported.filter(name=>isApprovedUnsupportedExtension(name));
      const appErrorsList=appErrors.map(e=>`T#${e.toc??'?'}:${e.category}:${e.scope}:${e.kind}:${e.reason}`).join('; ');
      const unsupportedUnmanaged=unsupported.filter(name=>!isApprovedUnsupportedExtension(name)).join(', ');
      const conditions={
        noAppErrors: appErrors.length===0,
        appVerified: app.verified,
        noUnmanagedExtensions: unsupported.length===unsupportedManaged.length,
        baselineComplete: baseline.complete,
        baselineMatches: synthetic||baseline.matchesPriorCount,
        constraintCoverage: stats.constraints>=inventory.CONSTRAINT+inventory['FK CONSTRAINT'],
        policyCoverage: stats.policies>=inventory.POLICY,
        rlsCoverage: stats.rls_tables>=inventory['ROW SECURITY'],
      };
      const failed=Object.entries(conditions).filter(([k,v])=>!v).map(([k])=>k);
      assert(failed.length===0,
        `Recovery gate blocked: ${failed.join(', ')}. `+
        `App errors: ${appErrorsList||'none'}. `+
        `Unmanaged extensions: ${unsupportedUnmanaged||'none'}`);
      assert(stats.constraints>=inventory.CONSTRAINT+inventory['FK CONSTRAINT'] &&
        stats.policies>=inventory.POLICY && stats.rls_tables>=inventory['ROW SECURITY']);
      if(synthetic) {
        stage='isolated migration and rollback';
        const {testMigration}=await import('../../tests/previewMigration.mjs');
        await testMigration(db);
      }
    } finally {await target.end()}
  } finally {
    await db.end();
    if(started)run(ctl,['-D',data,'-t','150','-m','fast','-w','stop'],{stdio:'ignore'});
    rmSync(root,{recursive:true,force:true,maxRetries:5});
  }
}
async function main(){
  const synthetic=process.argv[2]==='--synthetic';
  let dump,verifiedObjects=[];
  if(!synthetic){
    assert(process.argv[2]==='--archives');
    const {dbKey,storageKey}=JSON.parse(readFileSync(0,'utf8'));
    stage='database manifest and decryption';
    dump=decrypt(database,dbHash,dbKey);
    stage='Storage decryption';
    const bytes=decrypt(storage,storageHash,storageKey);
    stage='cross-archive object and media checks';
    await readDatabase(dump,async objects=>{
      const counts=await reconcile(objects,bytes);
      assert.deepEqual(counts,{'custom-references':0,'product-media':28,'site-assets':0});
      verifiedObjects=objects;
      console.log('Matched 28 object IDs, paths, sizes, MIME types, image decodes and SHA-256 checks.');
    });
  }
  await native(dump,synthetic,verifiedObjects);
  console.log('Local native restore completed. Provider ownership, role memberships and replication remain unverified.');
}
if(import.meta.main)main().catch(error=>{
  console.error(error.message);
  console.error('Stopped during '+stage+'. Keep approval gate closed.');process.exitCode=1;
});
