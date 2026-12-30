import {createRequire} from 'node:module';
import {existsSync,mkdirSync} from 'node:fs';
import {resolve,sep} from 'node:path';
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE);
const browser=await chromium.launch({channel:'msedge',headless:true});
mkdirSync('qa/p6-review',{recursive:true});
try{
 for(const [app,path,selector] of [['interactive-demo','/','.hero-actions'],['client','/register','input[name=mobile]'],['admin','/login','input[type=password]'],['client','/','.hero-actions']]){
 const page=await browser.newPage({reducedMotion:'reduce'});
 const root=resolve(app,'dist');
 await page.route('**/*',route=>{
   const url=new URL(route.request().url());
   const file=resolve(root,'.'+url.pathname);
   if(url.origin!=='http://localhost'||url.pathname.startsWith('/api/'))return route.abort();
   if(route.request().isNavigationRequest())return route.fulfill({path:root+'/index.html'});
   return file.startsWith(root+sep)&&existsSync(file)?route.fulfill({path:file}):route.abort();
 });
 await page.goto('http://localhost'+path,{waitUntil:'domcontentloaded',timeout:60000});
 if(!await page.locator(selector).first().isVisible({timeout:5000}))await page.waitForTimeout(1500);
 if(!await page.locator(selector).first().isVisible()){console.log(app,path,'missing');process.exitCode=1;continue}
 for(const [width,height] of [[320,568],[360,740],[390,844],[430,932],[768,1024],[1024,768],[1366,608],[1366,768],[1440,900]]){
   await page.setViewportSize({width,height});
   await page.waitForTimeout(180);
   const overflow=await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth);
   const box=await page.locator(selector).first().boundingBox();
   if(overflow>0||box.y+box.height>height)console.log(app,path,width,height,overflow,box.y+box.height);
   await page.screenshot({path:'qa/p6-review/'+app+path.slice(1)+'-'+width+'x'+height+'.png',timeout:60000});
 }
 if(path==='/register'){
   console.log('Offline registration disabled',await page.getByRole('button',{name:'Create account'}).isDisabled());
   await page.route('**/customer/session',route=>route.fulfill({json:{user:null,cart:[],wishlist:[],bookings:[]}}));
   await page.goto('http://localhost/cart');
   await page.waitForURL('**/login');
   console.log('guest cart',new URL(page.url()).pathname);
 }
 console.log(app,path,'captured');
 await page.close();
 }
}finally{await browser.close()}
