import {createRequire} from 'node:module';
import {randomBytes} from 'node:crypto';
import express from '../server/node_modules/express/index.js';
import assert from 'node:assert/strict';
process.env.NODE_ENV='test';
const {seedDemoFixture}=await import('../server/tests/demoFixture.js');
const {createInitialDemoState,hashPassword}=await import('../server/src/store/demoStore.js');
const state=createInitialDemoState();
const password=randomBytes(24).toString('hex');
for(const admin of state.adminUsers)admin.passwordHash=hashPassword(password);
seedDemoFixture(JSON.stringify(state));
const api=(await import('../server/src/app.js')).default;
const app=express();
app.use('/api', (req,res,next)=>{req.url='/api'+req.url;delete req.headers.origin;api(req,res,next)});
app.use(express.static('admin/dist'));
app.use((req,res)=>res.sendFile('admin/dist/index.html',{root:process.cwd()}));
const server=app.listen(0,'127.0.0.1');
await new Promise(r=>server.once('listening',r));
const url='http://127.0.0.1:'+server.address().port;
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE||'playwright-core');
const browser=await chromium.launch({channel:'msedge',headless:true});
try{
 for(const admin of state.adminUsers){
   const {role,email}=admin;
   const page=await browser.newPage();
   page.setDefaultTimeout(12000);
   await page.route('**/*',async route=>{
     const req=route.request(),target=new URL(req.url());
     if(!target.pathname.startsWith('/api/v1/'))return target.origin===url?route.continue():route.abort();
     if(target.pathname.endsWith('demo-accounts'))return route.fulfill({json:{accounts:[]}});
     const response=await page.request.fetch(url+target.pathname,{method:req.method(),headers:{...req.headers(),origin:url},data:req.postDataBuffer()||undefined});
     await route.fulfill({response,headers:{...response.headers(),'access-control-allow-origin':url}});
   });
   const root=url+'/api/v1/admin/';
   const login=await page.request.post(root+'auth/login',{data:{email,password}});
   assert.equal(login.status(),200);
   const {token}=await login.json();
   const headers={authorization:'Bearer '+token};
   const superUser=role==='super_admin';
   const orders=superUser||['cdft_admin','accounts_admin'].includes(role);
   for(const [path,allowed] of [['settings/delivery',superUser],['users',superUser],['orders/export/csv',superUser||role==='accounts_admin'],['reports',role!=='viscom_admin'],['orders',orders],['audit-logs',superUser||role==='accounts_admin'],['customers',!['viscom_admin','cdft_admin','cs_admin'].includes(role)]]){
     const response=await page.request.get(root+path,{headers});
     assert.equal(response.status(),allowed?200:403,role+' '+path+' '+response.status());
     if(path==='reports' && role==='marketing_admin'){
       const report=await response.json();
       assert.ok(!report.canSeeFinancials && report.summary.grossRevenue==null && report.summary.collectedRevenue==null);
     }
     if(path==='customers'&&role==='marketing_admin'){
       const data=await response.json();
       assert.ok(data.anonymised && Array.isArray(data.customers) && data.customers.length===0 && Object.values(data.stats).every(Number.isInteger));
     }
   }
   await page.goto(url);
   await page.evaluate(value=>sessionStorage.setItem('mrcas_admin_session_token',value),token);
   if(!['viscom_admin','cdft_admin','cs_admin'].includes(role)){
     await page.goto(url+'/customers');
     await page.getByRole('heading',{name:role==='marketing_admin'?'Anonymised Customer Statistics':'Customer Directory'}).waitFor();
   }
   if(!['viscom_admin','cdft_admin','cs_admin'].includes(role)){
     await page.goto(url+'/reports');
     await page.getByRole('heading',{name:'Analytics & Reports'}).waitFor();
     assert.equal(await page.getByText('Export Orders CSV').count(),superUser||role==='accounts_admin'?1:0);
   }
   if(superUser||role==='accounts_admin'){
     await page.goto(url+'/audit-logs');
     await page.getByRole('heading',{name:'Security Audit Logs'}).waitFor();
   }
   if(superUser){
     await page.goto(url+'/settings');
     const tariff=page.getByLabel('Tamil Nadu fee (INR)');
     await tariff.fill('60');
     await page.getByLabel('Rest of India fee (INR)').fill('100');
     await page.getByLabel('Eligible PIN codes').fill('600001');
     await page.getByLabel('Excluded PIN codes').fill('600001');
     await page.getByText('Save delivery draft').click();
     await page.getByText(/Remove duplicates and overlaps/).waitFor();
     await page.getByLabel('Excluded PIN codes').fill('600002');
     await page.getByText('Save delivery draft').click();
     await page.getByText('Draft saved. Orders remain closed.').waitFor();
     await page.reload();
     await tariff.waitFor();
     await page.waitForFunction(()=>Array.from(document.querySelectorAll('textarea,input')).some(el=>el.value==='600001'));
     assert.equal(await page.getByLabel('Eligible PIN codes').inputValue(),'600001');
     assert.equal(await tariff.inputValue(),'60');
   }
   const path=orders?'/orders':'/users';
   await page.goto(url+path);
   await page.getByText(orders?'Order Management':'Access Restricted (403)',{exact:true}).first().waitFor();
   if(orders){
      await page.getByRole('button',{name:/View details for/}).first().click();
      await page.locator('dialog').waitFor();
      await page.keyboard.press('Escape');
      await page.locator('dialog').waitFor({state:'hidden'});
   }
   if(!superUser && orders){
     await page.goto(url+'/users');
     await page.getByText('Access Restricted (403)',{exact:true}).waitFor();
   }
   assert.equal((await page.request.post(root+'auth/logout',{headers})).status(),200);
   const status=(await page.request.get(root+'auth/me',{headers})).status();
   console.log(role,'route and API checks passed. Post-logout session status',status);
   if(status!==401) process.exitCode=1;
   await page.close();
 }
}finally{await browser.close();server.close()}
