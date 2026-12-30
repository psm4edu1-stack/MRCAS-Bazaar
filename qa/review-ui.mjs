import {createRequire} from 'node:module';
import express from '../server/node_modules/express/index.js';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE||'playwright-core');
const browser=await chromium.launch({channel:'msedge',headless:true});
const catalog=JSON.parse(readFileSync('interactive-demo/catalogue.json','utf8'));
const product=catalog.products[0];
const item={product:String(product.id),name:product.name,id:'fixture',rating:1,body:'Fixture',status:'published',version:1,reviewer:'fixture',history:[]};
try{
 for(const app of ['client','admin']){
  const dir=app+'/dist';
  const server=express().use(express.static(dir)).use((req,res)=>res.sendFile(dir+'/index.html',{root:process.cwd()})).listen(0,'127.0.0.1');
  await new Promise(resolve=>server.once('listening',resolve));
  const url='http://127.0.0.1:'+server.address().port;
  const page=await browser.newPage();
  try{
   page.setDefaultTimeout(20000);
   const errors=[];
   page.on('pageerror',e=>{errors.push(e.message);console.log(e.message.slice(0,100))});
   await page.addInitScript(()=>sessionStorage.setItem('mrcas_admin_session_token','fixture'));
   let change;
   await page.route('**/*',r=>{
    const req=r.request(),u=new URL(req.url());
    if(u.origin!==url)return r.abort();
    if(!u.pathname.startsWith('/api/'))return r.continue();
    const path=u.pathname.replace('/api/v1/','');
    if(req.method()==='PATCH')change=req.postDataJSON();
    const data={
      storefront:{...catalog,makers:[],offers:[],services:[],reviews:[{product:item.product,average:1,count:1}]},
      'customer/session':{user:{id:'fixture',name:'Fixture'},wishlist:[],cart:[],bookings:[]},
      'customer/history':{orders:[],bookings:[],customRequests:[]},'customer/reviews':{items:[item]},
      reviews:{enabled:true,counts:[1,0,0,0,0],rows:[item]},
      'admin/auth/mode':{authMode:'demo'},'admin/auth/me':{admin:{role:'super_admin',name:'Fixture'}},
      'admin/reviews':{reviews:[item]}
    };
    return r.fulfill({json:{success:true,...data[path]}});
   });
   for(const width of [1440,390]){
    await page.setViewportSize({width,height:900});
    if(app==='client'){
     await page.goto(url+'/product/'+product.slug);
     await page.getByText('Customer Ratings & Reviews',{exact:true}).waitFor();
     await page.getByRole('button',{name:'2 stars'}).click();
     assert.equal(await page.getByRole('button',{name:'2 stars'}).getAttribute('aria-pressed'),'true');
     await page.getByLabel('Filter ratings').selectOption('1');
     await page.goto(url+'/account');
     await page.getByText('My Reviews',{exact:true}).waitFor();
     await page.getByText('Delete review',{exact:true}).waitFor();
    }else{
     await page.goto(url+'/reviews');
     await page.getByLabel('Rating',{exact:true}).selectOption('1');
     page.once('dialog',d=>d.accept('Fixture reason'));
     change=null;
     await Promise.all([page.waitForRequest(r=>r.method()==='PATCH'),page.getByRole('button',{name:'Hide',exact:true}).click()]);
     assert.equal(change.status,'hidden');
     assert.ok(!('rating' in change));
    }
    assert.deepEqual(errors,[]);
    console.log(app,width,'review UI passed');
   }
  }finally{await page.close();server.close()}
 }
}finally{await browser.close()}
