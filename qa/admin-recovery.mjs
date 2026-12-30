import {createRequire} from 'node:module';
import express from '../server/node_modules/express/index.js';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE||'playwright-core');
const browser=await chromium.launch({channel:'msedge',headless:true});
const server=express().use(express.static('admin/dist')).use((req,res)=>res.sendFile('admin/dist/index.html',{root:process.cwd()})).listen(0,'127.0.0.1');
await new Promise(resolve=>server.once('listening',resolve));
const url='http://127.0.0.1:'+server.address().port;
try{
  const page=await browser.newPage({viewport:{width:320,height:640}});
  const hash='f'.repeat(64);
  let calls=0;
  await page.route('**/*',route=>{
    const req=route.request(),target=new URL(req.url());
    if(target.pathname==='/api/v1/admin/auth/reset-password'){
      assert.equal(req.method(),'POST');
      assert.equal(req.postDataJSON().token_hash,hash);
      calls++;
      return route.fulfill({json:{success:true}});
    }
    if(target.pathname.startsWith('/api/'))return route.fulfill({json:{authMode:'supabase'}});
    return target.origin===url?route.continue():route.abort();
  });
  await page.goto(url+'/reset-password#token_hash='+hash);
  const submit=page.getByRole('button',{name:'Update password'});
  await submit.waitFor();
  await page.waitForURL(url+'/reset-password');
  assert.equal(calls,0);
  await page.getByLabel('New password').fill('Synthetic testing only');
  const confirm=page.getByLabel('Confirm password');
  await confirm.fill('Mismatched fixture');
  await submit.click();
  await page.getByText(/same password/).waitFor();
  assert.equal(calls,0);
  await confirm.fill('Synthetic testing only');
  await submit.click();
  await page.getByText(/Password updated/).waitFor();
  assert.equal(calls,1);
  await page.reload();
  await page.getByText(/Open the link/).waitFor();
  console.log('Admin reset fragment removal, mismatch, one submission and clean reload passed');
}finally{await browser.close();server.close()}
