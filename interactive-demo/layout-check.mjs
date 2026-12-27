import {createRequire} from 'node:module';
import {mkdirSync,readFileSync} from 'node:fs';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE);
const stage=process.argv[2] || 'after';
const client=stage==='client';
const catalog=JSON.parse(readFileSync('catalogue.json','utf8'));
const folder='../qa/phase2';
mkdirSync(folder,{recursive:true});
const server=await preview({build:{outDir:client?'../client/dist':'dist'},preview:{host:'127.0.0.1',port:4192,strictPort:true}});
const browser=await chromium.launch({channel:'msedge'});
try {
 const page=await browser.newPage({reducedMotion:'reduce'});
 const errors=[];
 page.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url())});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 await page.route('**/*',r=>r.request().url().startsWith('http://127.0.0.1:4192/') ? r.continue() : r.fulfill({body:'',contentType:'text/css'}));
 if(client){
   await page.route('**/api/v1/pricing-events',r=>r.fulfill({status:204}));
   await page.route('**/api/v1/customer/session',r=>r.fulfill({json:{user:null,cart:[],wishlist:[],bookings:[]}}));
   await page.route('**/api/v1/storefront',r=>r.fulfill({json:{...catalog,services:['Mehendi','Nail Art','Hair-do','Saree Pre-pleating'].map((name,id)=>({id:String(id+1),name,demo:true}))}}));
   await page.route('**/photos/*.webp',r=>r.fulfill({path:'public'+new URL(r.request().url()).pathname}));
 }
 await page.goto('http://127.0.0.1:4192/');
 await page.waitForSelector('.products .product');
 await page.evaluate(async()=>{for(const img of document.images)img.loading='eager';await Promise.all([...document.images].map(i=>i.decode()))});
 for(const width of [1440,390,360,430,768,1024,1280,1920]){
   await page.setViewportSize({width,height:width<500?844:900});
   await page.waitForTimeout(200);
   const issues=await page.evaluate(()=>{
     const problems=[];
     const luminance=rgb=>rgb.match(/[0-9]+/g).slice(0,3).reduce((sum,n,i)=>{
       const c=n/255;
       return sum+[.2126,.7152,.0722][i]*(c<=.04045?c/12.92:((c+.055)/1.055)**2.4);
     },0);
     for(const el of document.querySelectorAll('.button,.price,.nav-badge,.nav nav a,.eyebrow,.resultline,.product-title-link,.service-text p,.hero-copy p,.footer-grid a,.pdp-category,.pdp-description')){
       if(!el.getClientRects().length)continue;
       let parent=el;
       while(parent && getComputedStyle(parent).backgroundColor==='rgba(0, 0, 0, 0)')parent=parent.parentElement;
       if(!parent)continue;
       const a=luminance(getComputedStyle(el).color), b=luminance(getComputedStyle(parent).backgroundColor);
       const ratio=(Math.max(a,b)+.05)/(Math.min(a,b)+.05);
       if(ratio<4.5)problems.push(el.className+' contrast '+ratio.toFixed(2));
     }
     for(const el of document.querySelectorAll('.nav-badge')){
       if(el.textContent!=='0'||!el.offsetWidth)problems.push('missing count');
     }
     for(const el of document.querySelectorAll('button,a[href]')){
       if(el.offsetWidth && !el.innerText.trim() && !el.getAttribute('aria-label') && !el.querySelector('img[alt]'))problems.push('missing label '+el.className);
     }
     if(document.querySelector('img:not([alt])'))problems.push('missing alt');
     for(const e of document.querySelectorAll('.card-actions .button,.save,.nav .icon,.hero-actions .button')){
       if(e.offsetWidth && e.offsetHeight<44)problems.push('target '+e.className);
     }
     if(document.documentElement.scrollWidth>innerWidth)problems.push('overflow');
     for(const e of document.querySelectorAll('.card-actions .button,.product-info h3,.service-card h3,.hero-copy h1,.hero-actions a,.nav a,.filter-panel label')){
       if(e.clientWidth && (e.scrollWidth>e.clientWidth+2 || e.scrollHeight>e.clientHeight+2))problems.push(e.textContent.slice(0,18));
     }
     const rect=e=>e.getBoundingClientRect();
     const controls=[...document.querySelectorAll('.nav .brand,.nav .icon,.nav nav a')].map(rect).filter(r=>r.width);
     if(controls.some((a,i)=>controls.slice(i+1).some(b=>a.left<b.right && a.right>b.left && a.top<b.bottom && a.bottom>b.top)))problems.push('header collision');
     for(const save of document.querySelectorAll('.product .save')){
       const next=save.parentElement.querySelector('[aria-label="Next photo"]');
       if(next && rect(next).top<rect(save).bottom)problems.push('gallery collision');
     }
     return problems;
   });
   console.log(width,issues);
   if(stage!=='before' && issues.length)errors.push([width,issues]);
   if(!client && [1440,390].includes(width)){
     for(const id of ['home','shop']){
       await page.evaluate(id=>window.scrollTo({top:id==='home'?0:document.querySelector('#shop').offsetTop-document.querySelector('header').offsetHeight,behavior:'instant'}),id);
       await page.waitForTimeout(200);
       await page.screenshot({path:folder+'/'+stage+'-'+width+'-'+id+'.png'});
     }
   }
 }
 await page.locator('.service-card button').first().click();
 await page.locator('dialog[open]').waitFor();
 if(!client){
   await page.locator('dialog [type=submit]').click();
   await page.locator('dialog [name=customerName]').waitFor();
 }
 for(const width of [360,390,430,768,1024,1280,1440,1920]){
   await page.setViewportSize({width,height:800});
   assert(await page.locator('dialog[open]').evaluate(d=>d.scrollWidth<=d.clientWidth+1 && d.offsetWidth<=innerWidth && d.offsetHeight<=innerHeight));
 }
 await page.keyboard.press('Escape');
 await page.goto('http://127.0.0.1:4192/product/'+catalog.products[0].slug);
 await page.waitForSelector('.pdp-title');
 for(const width of [360,390,430,768,1024,1280,1440,1920]){
   await page.setViewportSize({width,height:900});
   const result=await page.evaluate(()=>({
     gallery:getComputedStyle(document.querySelector('.pdp-gallery-col')).position,
     overflow:document.documentElement.scrollWidth>innerWidth,
     similar:document.querySelectorAll('.pdp-similar-card').length
   }));
   assert.deepEqual(result,{gallery:width>=1024?'sticky':'static',overflow:false,similar:4},'Product layout at '+width+' '+JSON.stringify(result));
 }
 await page.setViewportSize({width:390,height:844});
 if(client){
   const menu=page.getByRole('button',{name:'Open navigation menu'});
   await menu.click();
   await page.getByRole('button',{name:'Close navigation menu',exact:true}).waitFor();
   await page.keyboard.press('Escape');
   await page.locator('[aria-label="Close navigation menu"]').waitFor({state:'hidden'});
   assert(await menu.evaluate(e=>e===document.activeElement));
 }
 await page.locator('.pdp-back-btn').click();
 await page.waitForURL('**/shop');
 await page.locator('.products .product').first().waitFor();
 assert.deepEqual(errors,[]);
 console.log(stage,'layout checks passed');
}finally{await browser.close();await server.close()}
