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
app.use('/api', (req,res,next)=>{req.url='/api'+req.url;api(req,res,next)});
app.use(express.static('client/dist'));
app.use((req,res)=>res.sendFile('client/dist/index.html',{root:process.cwd()}));
const server=app.listen(0,'127.0.0.1');
await new Promise(r=>server.once('listening',r));
const url='http://127.0.0.1:'+server.address().port;
const {chromium}=createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE||'playwright-core');
const browser=await chromium.launch({channel:'msedge',headless:true});
const {env}=await import('../server/src/config/env.js');
env.corsOrigins.push(url);
try{
  const page=await browser.newPage({viewport:{width:390,height:844}});
  page.setDefaultTimeout(9000);
  await page.route('**/*',route=>route.request().url().startsWith(url+'/')?route.continue():route.abort());
  const email=randomBytes(8).toString('hex')+'@example.invalid';
  const field=name=>page.locator('input[name="'+name+'"]').first();
  const click=name=>page.getByRole('button',{name,exact:true}).first().click();
  page.on('response',r=>{if(r.url().includes('/api/')&&r.status()>=400)console.log('API response',r.status())});
  for(const register of [true,false]){
    await page.goto(url+(register?'/register':'/login'));
    await field('email').fill(email);
    await field('password').fill(password);
    await click(register?'Create account':'Sign in');
    await page.waitForURL(url+'/account');
    await field('name').waitFor();
    if(register){
      await field('name').fill('Synthetic Shopper');
      await field('phone').fill('9876543210');
      const saved=page.waitForResponse(r=>r.url().includes('/api/')&&['PATCH','PUT'].includes(r.request().method()));
      await click('Save profile');
      assert.ok((await saved).ok());
    }else assert.equal(await field('name').inputValue(),'Synthetic Shopper');
    await click('Log out');
    await page.waitForURL(url+'/');
    await page.goto(url+'/cart');
    await page.waitForURL(url+'/login');
    console.log(register?'Registration, profile and logout passed':'Login, saved profile and cart protection passed');
  }
}finally{await browser.close();server.close()}
