// Only trusted archives produced by the local backup wrapper. No caller-supplied host or database.
import {native} from './rehearse17.mjs';
import {gpgSession} from './staging-storage.mjs';
import {copySets,catalog,diagnostics,isApprovedPlatformError} from './restoreDiagnostics.mjs';
import {readFileSync} from 'node:fs';
import {createHash,randomUUID} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const folder='C:/Users/RAJA/Desktop/MRCAS-Supabase-Backup-20261230-080638/';
const name=process.argv[2], fixture=name==='--fixture';
let stage='archive filename or file access', dump;
try {
  if(!fixture){
    assert(/^staging-[0-9]{13}\.dump\.gpg$/.test(name));
    const encrypted=readFileSync(folder+name);
    stage='encrypted archive checksum';
    const checksum=createHash('sha256').update(encrypted).digest('hex');
    assert.equal(readFileSync(folder+name+'.sha256','utf8').trim(),checksum+'  '+name);
    if(name==='staging-1798795245712.dump.gpg')
      assert.equal(checksum,'99e9e3c272804af00b463d0673f2654297ec13763440016542a712168cb6be3c');
    stage='private input decoding';
    const {key}=JSON.parse(readFileSync(0,'utf8'));
    stage='database archive passphrase input format';
    assert(typeof key==='string'&&key.length>=24&&!/[\r\n\0]/.test(key));
    stage='isolated GPG initialization';
    dump=gpgSession(key,crypt=>{
      stage='GPG decryption of the database archive';
      const result=crypt(encrypted,true);
      stage='isolated GPG cleanup';
      return result;
    });
    stage='PostgreSQL custom archive signature';
    assert.equal(dump.subarray(0,5).toString(),'PGDMP');
  }
  if(!fixture)console.log('Database archive decryption and signature OK');
  stage='private local PostgreSQL 17.12 cluster';
  await native(dump,fixture,[],async({db,config,loader,args,run,env,tools})=>{
    assert.equal(config.host,'127.0.0.1');
    const local={...env,PGPASSWORD:loader,PGCONNECT_TIMEOUT:'6',PGTZ:'UTC'};
    const flags=[...args,'-U','recovery_loader'];
    for(const role of ['bazaar_runtime','bazaar_api_stage','bazaar_owner','bazaar_catalog_sync','bazaar_admin_stock','bazaar_reviews','bazaar_review_moderator'])
      await db.query('CREATE ROLE '+role+' NOLOGIN');
    const cli=(exe,opts,input)=>run(tools+exe+'.exe',opts,{env:local,input});
    const exportDb=target=>cli('pg_dump',[...flags,'-Fc','-n','bazaar',target]);
    if(fixture){
      stage='synthetic source';
      const sql=n=>readFileSync(new URL('../../sql/'+n+'.sql',import.meta.url),'utf8');
      const text=sql('base')+sql('reset')+sql('cod_orders')+sql('customer-google')+
        "INSERT INTO bazaar.shoppers VALUES ('fixture','test@example.invalid','test','fixture');";
      cli('psql',[...flags,'-X','-v','ON_ERROR_STOP=1','-d','baseline'],Buffer.from(text));
      const key=randomUUID();
      dump=gpgSession(key,crypt=>crypt(crypt(exportDb('baseline')),true));
    }
    stage='archive decoding and required table coverage';
    cli('pg_restore',['--file=NUL'],dump);
    stage='required bazaar tables including Google identities and proofs';
    const rows=input=>copySets(cli('pg_restore',['--data-only','-n','bazaar','--file=-'],input).toString('utf8'));
    const expected=rows(dump);
    for(const table of ['shoppers','shopper_profiles','sessions','cart_lines','wishes','cod_orders','appointments','google_identities','google_proofs','password_resets'])
      assert([...expected.keys()].some(header=>header.startsWith('COPY bazaar.'+table+' ')));
    stage='isolated bazaar restore (dependencies and ACLs)';
    // pg_restore -n omits the schema itself. The target is the new local database only.
    cli('psql',[...flags,'-X','-v','ON_ERROR_STOP=1','-d','recovery','-c','CREATE SCHEMA bazaar']);
    const restoreResult=spawnSync(tools+'pg_restore.exe',[...flags,'--no-owner','--no-tablespaces','--no-publications','--no-subscriptions','-n','bazaar','-d','recovery'],
      {env:local,input:dump,windowsHide:true,timeout:240000,maxBuffer:16*1024*1024});
    assert(!restoreResult.error && [0,1].includes(restoreResult.status));
    const archiveToc=run(tools+'pg_restore.exe',['--list'],{input:dump}).toString('utf8');
    const index=catalog(archiveToc);
    const report=diagnostics(restoreResult.stderr.toString(),index,restoreResult.status);
    // Approved Supabase-managed platform error exceptions only. The bazaar namespace is
    // application-owned, so any application-object ACL, RLS, ownership, or permission
    // failure blocks recovery.
    const appErrors=report.errors.filter(e=>!isApprovedPlatformError(e));
    assert(appErrors.length===0,'Bazaar restore has application-level errors');
    stage='re-export and compare all bazaar COPY data';
    const restored=exportDb('recovery');
    assert.deepEqual(rows(restored),expected);
    const toc=input=>cli('pg_restore',['--list','-n','bazaar'],input).toString('utf8').split(/\r?\n/)
      .filter(line=>/^\d+; /.test(line)).map(line=>line.replace(/^\d+; \d+ \d+ /,'').replace(/ \S+$/,'')).sort();
    stage='schema inventory comparison';
    assert.deepEqual(toc(restored),toc(dump));
    stage='restored Google recovery function';
    assert.equal(cli('psql',[...flags,'-X','-At','-d','recovery','-c',
      "SELECT to_regprocedure('bazaar.finish_google_reset(text,text,text)') IS NOT NULL"]).toString().trim(),'t');
    console.log(fixture?'SYNTHETIC':'ARCHIVE', 'bazaar restore and COPY match, tables:',expected.size);
  });
}catch{
  console.log('Stopped at '+stage+'. No recovery approval.');
  process.exitCode=1;
}
