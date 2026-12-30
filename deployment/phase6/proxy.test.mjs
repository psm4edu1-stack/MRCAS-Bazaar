import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {configureProxy,verifyHostedBuild} from './proxy.mjs';
const origin='https://fixture.onrender.com';
for(const app of ['client','admin']){
  const template=JSON.parse(readFileSync(new URL(app+'.vercel.json',import.meta.url)));
  test(app+' rejects missing, insecure or ambiguous origins',()=>{
    for(const value of [undefined,'https://phase6-api.invalid','http://fixture.onrender.com',origin+'/api','https://user@fixture.onrender.com',origin+'.other']){
      assert.throws(()=>configureProxy(template,value,app,'preview'));
    }
    assert.throws(()=>verifyHostedBuild('.',app,{VERCEL_ENV:'production'}));
  });
  for(const stage of ['preview','production'])test(app+' '+stage+' proxy and indexing',()=>{
    const file=configureProxy(template,origin,app,stage);
    assert.equal(file.rewrites[0].destination,origin+'/api/v1/:path*');
    assert.equal(file.headers[0].headers.some(h=>h.key==='X-Robots-Tag'),app==='admin'||stage==='preview');
    assert.equal(file.git.deploymentEnabled,false);
    assert.ok(file.headers[0].headers.some(h=>h.value.includes("connect-src 'self'")));
    if(stage==='production'&&app==='client')assert.ok(file.headers.at(-1).source.includes('account'));
  });
}

import {mkdtempSync,cpSync,mkdirSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';

test('prepares isolated client and admin release configs and rejects a mismatched backend',()=>{
  const root=mkdtempSync(join(tmpdir(),'bazaar-proxy-'));
  const dir=join(root,'deployment','phase6');
  mkdirSync(dir,{recursive:true});
  for(const name of ['proxy.mjs','prepare-vercel.mjs','client.vercel.json','admin.vercel.json'])
    cpSync(new URL(name,import.meta.url),join(dir,name));
  for(const app of ['admin','client']){
    const appDir=join(root,app);
    mkdirSync(appDir);
    const env={BAZAAR_RENDER_ORIGIN:origin,VERCEL_ENV:'production',VITE_API_URL:'/api/v1',
      VITE_CUSTOMER_URL:'https://mrcasbazaar.vercel.app',VITE_SITE_URL:'https://mrcasbazaar.vercel.app'};
    const run=()=>execFileSync(process.execPath,[join(dir,'prepare-vercel.mjs'),app,'production'],{env,stdio:'pipe'});
    assert.throws(()=>verifyHostedBuild(appDir,app,env));
    run();
    verifyHostedBuild(appDir,app,env);
    assert.throws(run);
    assert.throws(()=>verifyHostedBuild(appDir,app,{...env,BAZAAR_RENDER_ORIGIN:'https://different.onrender.com'}));
  }
});
