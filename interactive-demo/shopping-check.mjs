import {createRequire} from 'node:module';
import {mkdirSync,readFileSync} from 'node:fs';
import {preview} from 'vite';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE);
const before=process.argv[2]==='before';
const client=process.argv[2]==='client';
const catalog=JSON.parse(readFileSync('catalogue.json','utf8'));
const {products}=catalog;
const dir='../qa/phase4';
mkdirSync(dir,{recursive:true});
const server=await preview({build:{outDir:client?'../client/dist':'dist'},preview:{host:'127.0.0.1',port:4194,strictPort:true}});
const browser=await chromium.launch({channel:'msedge'});
try{
 const page=await browser.newPage({reducedMotion:'reduce'});
 page.setDefaultTimeout(7000);
 const errors=[];
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
 const base='http://127.0.0.1:4194';
 await page.route('**/*',route=>{
   const req=route.request();
   if(req.method()==='GET' && req.url().startsWith(base+'/'))return route.continue();
   if(req.url().startsWith('https://fonts.googleapis.com/'))return route.fulfill({body:'',contentType:'text/css'});
   errors.push(req.url());return route.abort();
 });
 if(client){
   await page.route('**/api/v1/pricing-events',r=>r.fulfill({status:204}));
   await page.route('**/api/v1/storefront',r=>r.fulfill({json:catalog}));
   await page.route('**/api/v1/customer/session',r=>r.fulfill({json:{
     user:{id:'test-shopper',name:'Test shopper'},bookings:[],
     cart:products.slice(0,2).map(p=>({cartKey:p.id,productId:p.id,qty:1})),
     wishlist:products.slice(0,2).map(p=>p.id)
   }}));
   await page.route('**/photos/*.webp',r=>r.fulfill({path:'public'+new URL(r.request().url()).pathname}));
 }
 const l=selector=>page.locator(selector);
 const go=async path=>{await page.goto(base+path);await l('main').waitFor()};
 const key='mrcas:interactive:v1';
 await go('/');
 if(!client)await page.evaluate(({key,ids})=>localStorage.setItem(key,JSON.stringify({
   cart:ids.map(id=>({id,qty:1})),wishlist:ids
 })),{key,ids:products.slice(0,2).map(p=>p.id)});
 if(!client && !process.env.SKIP_SHOTS && process.argv[2]!=='flows') for(const width of [1440,390]){
   await page.setViewportSize({width,height:width===390?844:900});
   for(const screen of ['shop','product','cart','wishlist']){
     await go(screen==='product'?'/product/'+products[0].slug:'/'+screen);
     await page.waitForTimeout(450);
     await page.screenshot({path:dir+'/'+(before?'before':'after')+'-'+width+'-'+screen+'.png',fullPage:screen!=='shop'});
   }
 }
 if(!before){
   const click=selector=>l(selector).first().click();
   if(process.argv[2]!=='flows'){
   const widths=[360,390,430,768,1024,1280,1440,1920];
   const checkLayout=async (name,width)=>{
     await page.setViewportSize({width,height:850});
     const faults=await page.evaluate(async()=>{
       await new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r)));
       const problems=[];
       if(document.documentElement.scrollWidth>innerWidth)problems.push('overflow');
       for(const el of document.querySelectorAll('.pdp-title,.product-info h3,.card-actions>button,main h1,main h2,.pdp-action-row button')){
         if(el.offsetWidth && (el.scrollWidth>el.clientWidth+2 || el.scrollHeight>el.clientHeight+2))problems.push(el.innerText);
       }
       for(const card of document.querySelectorAll('.shopping-card,.pdp-main-frame')){
         const buttons=[...card.querySelectorAll('button')].filter(b=>b.offsetWidth).map(b=>b.getBoundingClientRect());
         if(buttons.some((a,i)=>buttons.slice(i+1).some(b=>a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1)))problems.push('buttons overlap');
       }
       const gallery=document.querySelector('.pdp-gallery-col');
       if(gallery && getComputedStyle(gallery).position!==(innerWidth>=1024?'sticky':'static'))problems.push('sticky');
       if(gallery && innerWidth<1024 && document.querySelector('.pdp-info-col').getBoundingClientRect().top<gallery.getBoundingClientRect().bottom)problems.push('columns');
       for(const grid of document.querySelectorAll('.saved-products,.products,.pdp-similar-grid')){
         if(innerWidth<=768 && getComputedStyle(grid).gridTemplateColumns.split(' ').length!==2)problems.push('columns');
       }
       return problems;
     });
     assert.deepEqual(faults,[],name+' '+width+': '+faults.join(', '));
   };
   for(const path of ['/cart','/wishlist','/shop']){
     await go(path);
     await l(path==='/cart'?'main [aria-label="Increase quantity"]':'.shopping-card').first().waitFor();
     for(const width of widths)await checkLayout(path,width);
   }
   for(const p of products){
     await go('/product/'+p.slug);
     await l('.pdp-title').waitFor();
     assert.equal(await l('.pdp-title').innerText(),p.name);
     assert.equal(await l('.pdp-thumb').count(),p.images.length===1?0:p.images.length);
     await page.evaluate(()=>Promise.all([...document.images].map(i=>{i.loading='eager';return i.decode()})));
     const similar=await l('.pdp-similar-card .product-title-link').allTextContents();
     const expected=products.filter(x=>x.id!==p.id && x.stockQty>0).sort((a,b)=>Number(b.categorySlug===p.categorySlug)-Number(a.categorySlug===p.categorySlug));
     assert.deepEqual(similar,expected.slice(0,4).map(x=>x.name));
     assert.equal(await l('a[href*="wa.me"]').count(),0);
     const draft=await l('.enquiry p').last().textContent();
     for(const part of [p.name,String(p.price),p.slug])assert(draft.includes(part));
     if(p.images.length>1){
       await click('.pdp-nav-btn.next');
       assert.equal(await l('.pdp-thumb').nth(1).getAttribute('aria-pressed'),'true');
       await click('.pdp-thumb');
       await l('.pdp-main-frame').evaluate(el=>{
         for(const [type,clientX] of [['touchstart',220],['touchend',40]]){
           const touch=new Touch({identifier:1,target:el,clientX,clientY:80});
           el.dispatchEvent(new TouchEvent(type,{touches:[touch],changedTouches:[touch],bubbles:true}));
         }
       });
       await l('.pdp-thumb:nth-child(2)[aria-pressed=true]').waitFor();
       await l('.pdp-main-img').evaluate(i=>i.decode());
     }
     for(const width of widths)await checkLayout(p.name,width);
     console.log('8 widths passed',p.slug);
   }
   }
   if(!client){
   await page.setViewportSize({width:1440,height:900});
   await page.evaluate(k=>localStorage.removeItem(k),key);
   await go('/shop');
   await l('#shop-search').pressSequentially('set');
   await page.selectOption('#shop-category','demo-accessories');
   await page.fill('#shop-min','130');
   await page.fill('#shop-price','299');
   await page.selectOption('#shop-sort','price-desc');
   await page.waitForURL(url=>url.searchParams.get('sort')==='price-desc');
   const matches=products.filter(p=>p.categorySlug==='demo-accessories' && p.price>=130 && p.price<=299 && (p.name+' '+p.shortDescription).toLowerCase().includes('set'));
   const titles=()=>l('.shop .product-title-link').allTextContents();
   assert.deepEqual(await titles(),matches.sort((a,b)=>b.price-a.price).map(p=>p.name));
   await page.selectOption('#shop-sort','name');
   await page.waitForURL(url=>url.searchParams.get('sort')==='name');
   assert.deepEqual(await titles(),matches.sort((a,b)=>a.name.localeCompare(b.name)).map(p=>p.name));
   assert.equal(await l('#shop-search').inputValue(),'set');
   await page.waitForURL(url=>url.searchParams.get('sort')==='name');
   const filterURL=page.url();
   await l('.shop .product-title-link').first().focus();
   const y=await page.evaluate(()=>scrollY);
   await page.keyboard.press('Enter');
   await click('.pdp-back-btn');
   await page.waitForURL(filterURL);
   await page.waitForTimeout(200);
   assert(Math.abs(await page.evaluate(()=>scrollY)-y)<4,'scroll restoration');
   await page.fill('#shop-min','350');
   await l('.shop .empty').waitFor();
   await click('.empty button');
   await page.waitForFunction(()=>document.querySelectorAll('.shop .product').length===9);
   const first=l('.shop .shopping-card').first();
   await first.locator('.save').click();
   await l('[aria-label="Wishlist 1"]').waitFor();
   const price=await first.locator('.price').boundingBox();
   await page.mouse.click(price.x+5,price.y+5);
   await l('.pdp-wishlist-btn[aria-pressed=true]').waitFor();
   await click('.pdp-wishlist-btn');
   await l('[aria-label="Wishlist 0"]').waitFor();
   await click('.pdp-similar-card .save');
   await l('[aria-label="Wishlist 1"]').waitFor();
   await click('.pdp-similar-card .save');
   await l('[aria-label="Wishlist 0"]').waitFor();
   await go('/product/'+products[1].slug);
   await click('.pdp-wishlist-btn');
   await go('/wishlist');
   await click('.saved-products .card-actions>button');
   await l('[aria-label="Cart 1"]').waitFor();
   assert(page.url().endsWith('/wishlist'));
   await click('.saved-products .product-title-link');
   await click('.pdp-cart-btn');
   await go('/cart');
   await l('[aria-label="Cart 2"]').waitFor();
   assert((await l('aside h2').innerText()).includes(String(2*products[1].price)));
   await click('[aria-label="Decrease quantity"]');
   await l('[aria-label="Cart 1"]').waitFor();
   assert(await l('[aria-label="Decrease quantity"]').isDisabled());
   await click('[aria-label="Increase quantity"]');
   await page.reload();
   await l('[aria-label="Cart 2"]').waitFor();
   await click('main [aria-label^="Remove "]');
   await l('[aria-label="Cart 0"]').waitFor();
   await go('/shop?q=bracelets');
   for(const colour of products[3].colours.slice(0,2)){
     await click('.shop .card-actions>button');
     await page.selectOption('.card-options[open] select',colour);
     await click('.card-options[open] .primary');
     await l('.card-options[open]').waitFor({state:'hidden'});
   }
   assert(page.url().includes('/shop?'));
   await go('/cart');
   await l('[aria-label="Cart 2"]').waitFor();
   assert.equal(await l('[aria-label="Decrease quantity"]').count(),2);
   await page.getByText('Clear cart',{exact:true}).click();
   await go('/product/'+products[7].slug);
   for(let i=1;i<products[7].stockQty;i++)await click('.pdp-qty button:last-child');
   assert(await l('.pdp-qty button:last-child').isDisabled());
   await click('.pdp-cart-btn');
   await go('/cart');
   assert(await l('[aria-label="Increase quantity"]').isDisabled());
   await page.evaluate(({key,id})=>localStorage.setItem(key,JSON.stringify({cart:[0,-1,1.5,999].map(qty=>({id,qty})),wishlist:[]})),{key,id:products[7].id});
   await go('/cart');
   await l('[aria-label="Cart 0"]').waitFor();
 }
 }
 assert.deepEqual(errors,[]);
 console.log('Shopping checks complete');
}finally{await browser.close();await server.close()}
