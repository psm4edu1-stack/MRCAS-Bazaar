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
  const page=await browser.newPage();
  await page.route('**/*',r=>r.request().url().startsWith(url+'/')?r.continue():r.abort());
  page.on('pageerror',e=>console.error(e.message.slice(0,100)));
  await page.goto(url,{waitUntil:'domcontentloaded'});
  await page.waitForSelector('.hero-showcase',{timeout:15000});
  await page.evaluate(()=>document.fonts.ready);
  let failed=false;
  for(const width of [1920,1440,1366,1024,768,430,390,320]){
    await page.setViewportSize({width,height:width===1920?1080:width===1366||width===1024?768:width===320?568:900});
    await page.waitForTimeout(350);
    const issues=await page.evaluate(()=>{
      const rect=s=>document.querySelector(s).getBoundingClientRect();
      const mid=s=>rect(s).y+rect(s).height/2;
      const errors=[];
      if(document.querySelectorAll('.navbar-row').length!==1||document.querySelectorAll('.topline').length!==1)errors.push('navbar');
      for(const s of ['.navbar-row','.hero-copy','.hero-actions .secondary','.arch','.inset-photo','.playback']){
        const r=rect(s);
        if(r.x< -1||r.right>innerWidth+1||!r.width||document.querySelector(s).scrollWidth>r.width+2)errors.push(s);
      }
      if(rect('.playback').top<rect('.arch').bottom||rect('.inset-photo').right<=rect('.arch').left)errors.push('overlap');
      if(innerWidth>980){
        const y=mid('.hero-actions .primary');
        for(const s of ['.scroll-about','.hero-actions .secondary','.assistant-trigger'])if(Math.abs(mid(s)-y)>2)errors.push([s,mid(s),y]);
        if(rect('.hero-copy h1').height>parseFloat(getComputedStyle(document.querySelector('.hero-copy h1')).lineHeight)+1)errors.push('headline');
      }
      return errors;
    });
    console.log(width,issues);
    failed ||= !!issues.length;
  }
  await page.locator('.playback').click({timeout:5000});
  assert.equal(await page.locator('.playback').getAttribute('aria-label'),'Resume slideshow');
  assert.ok(!failed);
}finally{await browser.close();server.close()}
