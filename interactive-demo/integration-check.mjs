import {createRequire} from 'node:module';
import {mkdirSync,readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {preview} from 'vite';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE);
const stage=process.argv[2]||'after';
const dir='../qa/phase5';
mkdirSync(dir,{recursive:true});
const catalog=JSON.parse(readFileSync('catalogue.json'));
const browser=await chromium.launch({channel:'msedge'});
const base='http://127.0.0.1:4197';
const errors=[];
const user={id:'fixture',email:'student@example.invalid',name:'Sample Student',phone:'9000000000'};
const serviceList=['Mehendi','Nail Art','Hair-do','Saree Pre-pleating'].map((name,i)=>({id:String(i+1),name,demo:true,isActive:true}));
const booking={id:'fixture',bookingNumber:'SAMPLE-01',serviceName:'Mehendi',status:'Pending',eventDate:'2099-10-10',timeSlot:'10:30',customerName:user.name,whatsappNumber:user.phone,peopleCount:1};
const request={id:'sample',requestNumber:'SAMPLE-02',customerName:user.name,whatsappNumber:user.phone,status:'New',categoryLabel:'Accessories',details:'Sample personalised design',quantity:1,neededBy:'2099-11-10',budget:300};
try{
for(const app of ['client','admin','demo']){
 const server=await preview({build:{outDir:app==='demo'?'dist':'../'+app+'/dist'},preview:{host:'127.0.0.1',port:4197,strictPort:true}});
 const page=await browser.newPage({reducedMotion:'reduce'});
 try{
 page.setDefaultTimeout(6000);
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 if(app==='admin')await page.addInitScript(()=>sessionStorage.setItem('mrcas_admin_session_token','offline-fixture'));
 await page.route('**/*',async route=>{
   const url=new URL(route.request().url());
   const path=url.pathname;
   if(path.startsWith('/api/')){
     assert.notEqual(app,'demo');
     const headers={'access-control-allow-origin':base,'access-control-allow-headers':'authorization,content-type','access-control-allow-methods':'GET,OPTIONS'};
     if(route.request().method()==='OPTIONS'||path.endsWith('pricing-events'))return route.fulfill({status:204,headers});
     if(route.request().method()!=='GET')errors.push('Unexpected mutation '+path);
     const admin={role:'super_admin',name:'Test Administrator',email:'admin@example.invalid'};
     const json=path.endsWith('/history')?{orders:[{orderNumber:'SAMPLE-03',total:catalog.products[0].price,orderStatus:'New',createdAt:'2026-10-12',items:[{name:catalog.products[0].name,qty:1}]}],bookings:[{...booking,editable:true}],customRequests:[request]}:path.endsWith('/session')?{user,cart:[],wishlist:[],bookings:[booking],orders:[],customRequests:[request]}:
       path.endsWith('/storefront')?{...catalog,services:serviceList,dataMode:'fixture'}:
       {admin,authMode:'demo',dataMode:'demo_store',services:serviceList,bookings:[booking],blockedDates:[],customRequests:[request]};
     return route.fulfill({json,headers});
   }
   if(path.startsWith('/photos/'))return route.fulfill({path:'public'+path});
   if(url.origin===base)return route.continue();
   return route.fulfill({body:'',contentType:'text/css'});
 });
 const go=async path=>{await page.goto(base+path);await page.waitForTimeout(300)};
 const shot=async name=>{
   for(const width of (stage==='before'?[1440,390]:[360,390,430,768,1024,1280,1440,1920])){
     await page.setViewportSize({width,height:width<500?844:900});
     await page.waitForTimeout(55);
     if(stage==='after'){
       const bad=await page.evaluate(()=>document.documentElement.scrollWidth>innerWidth+1);
       if(bad)errors.push([app,name,width,'overflow']);
     }
     if([390,1440].includes(width))await page.screenshot({path:dir+'/'+stage+'-'+app+'-'+name+'-'+width+'.png',fullPage:name!=='booking'});
   }
 };
 if(app==='admin'){
   for(const name of ['bookings','custom-requests']){
     await go('/'+name);
     await page.getByText(name==='bookings'?'SAMPLE-01':'SAMPLE-02',{exact:false}).first().waitFor();
     await shot(name);
   }
 }else{
   await go('/account');await shot('account');
   if(stage==='after' && app==='client'){
     await page.getByText('SAMPLE-03').click();
     await page.getByText(catalog.products[0].name,{exact:false}).first().waitFor();
     await go('/order-confirmation/unknown');
     await page.getByText('Order not found in your account.').waitFor();
   }
   await go('/custom-order');await shot('custom');
   if(stage==='after'){
     await page.selectOption('[name=categoryLabel]',{index:1});
     await page.fill('[name=details]','Sample request for embroidered initials');
     await page.fill('[name=neededBy]','2099-10-09');
     await page.fill('[name=budget]','250');
     await page.getByRole('button',{name:'Review request'}).click();
     await page.getByText('Review your request').waitFor();
     await shot('review');
     await page.getByRole('button',{name:'Edit request'}).click();
     assert.equal(await page.inputValue('[name=budget]'),'250');
     if(app==='demo'){
       assert(!await page.evaluate(()=>JSON.stringify(localStorage).includes('Sample request')));
       assert(!await page.evaluate(()=>JSON.stringify(sessionStorage).includes('Sample request')));
     }
   }
   await go('/services');
   await page.locator('.service-card button').first().click();
   await page.locator('dialog [type=submit]').click();
   await page.locator('dialog [name=customerName]').waitFor();
   await shot('booking');
   await page.keyboard.press('Escape');
   if(stage==='after'){
     for(const path of ['contact','policies','makers']){
       await go('/'+path);await page.locator('main h1').first().waitFor();
       await shot(path);
       if(path==='policies'){
         assert.equal(await page.locator('main details').count(),4);
         await page.locator('main summary').first().focus();
         await page.keyboard.press('Enter');
         assert.equal(await page.locator('details[open]').count(),1);
       }
     }
   }
 }
 console.log(stage,app,'complete');
 }finally{await page.close();await server.close()}
}
assert.deepEqual(errors,[]);
}finally{await browser.close()}
