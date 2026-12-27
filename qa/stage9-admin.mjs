import {createRequire} from 'node:module';
import {randomBytes} from 'node:crypto';
import express from '../server/node_modules/express/index.js';
import assert from 'node:assert/strict';
process.env.NODE_ENV='test';
const {seedDemoFixture}=await import('../server/tests/demoFixture.js');
const {createInitialDemoState,hashPassword}=await import('../server/src/store/demoStore.js');
const state=createInitialDemoState(),admin=state.adminUsers.find(x=>x.role==='super_admin');
const password=randomBytes(24).toString('hex');
admin.passwordHash=hashPassword(password);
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
 const page=await browser.newPage();
 page.setDefaultTimeout(15000);
 await page.route('**/api/v1/**',async route=>{
 const req=route.request();
 const response=await page.request.fetch(url+new URL(req.url()).pathname,{method:req.method(),headers:{...req.headers(),origin:url},data:req.postDataBuffer()||undefined});
 console.log('mock admin API',new URL(req.url()).pathname,response.status());
 await route.fulfill({response,headers:{...response.headers(),'access-control-allow-origin':url}});
 });
 await page.goto(url);
 await page.locator('input[type=email]').first().fill(admin.email);
 await page.locator('input[type=password]').first().fill(password);
 await page.locator('button[type=submit]').first().click();
 for(const section of ['products','bookings']){
 const link=page.locator('a[href="/'+section+'"]').first();
 await link.click();
 await page.waitForTimeout(1100);
 console.log(section,await page.locator('main').count());
 }
}finally{await browser.close();server.closeAllConnections();server.close()}