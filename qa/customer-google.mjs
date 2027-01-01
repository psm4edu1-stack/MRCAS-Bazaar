import {createRequire} from 'node:module';
import {resolve,sep} from 'node:path';
import assert from 'node:assert/strict';

const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE);
const browser=await chromium.launch({channel:'msedge',headless:true});
const root=resolve('client/dist');
try{
  const page=await browser.newPage();
  page.setDefaultTimeout(90000);
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.origin!=='https://mrcasbazaar.com')return route.abort();
    if(url.pathname==='/api/v1/customer/session')
      return route.fulfill({json:{user:null,googleEnabled:true,cart:[],wishlist:[],bookings:[]}});
    if(url.pathname.startsWith('/api/'))return route.fulfill({status:503,json:{}});
    const path=resolve(root,route.request().isNavigationRequest()?'index.html':'.'+url.pathname);
    return path.startsWith(root+sep)?route.fulfill({path}):route.abort();
  });
  for(const width of [320,768,1440]){
    await page.setViewportSize({width,height:850});
    for(const path of ['login','register','forgot-password']){
      await page.goto('https://mrcasbazaar.com/'+path,{waitUntil:'domcontentloaded'});
      await page.getByText('Continue with Google',{exact:true}).waitFor();
      assert.doesNotMatch(await page.locator('body').innerText(),/\b(OTP|SMS)\b/i);
      assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),path+' '+width);
      if(path!=='forgot-password'){
        await page.getByRole('button',{name:'Show password'}).click();
        assert.equal(await page.locator('[name=password]').getAttribute('type'),'text');
      }
      console.log(path,width,'OK');
    }
  }
}finally{await browser.close()}
