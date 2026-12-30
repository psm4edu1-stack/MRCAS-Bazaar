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
  for(const width of [1920,1440,1366,1024,768,430,390,373,320]){
    await page.setViewportSize({width,height:width===1920?1080:width===1366?608:width===373?520:width===1024?768:width===320?568:900});
    await page.waitForTimeout(350);
    if(process.env.QA_SHOTS)await page.screenshot({path:process.env.QA_SHOTS+'/'+width+'.jpg',quality:85});
    const issues=await page.evaluate(()=>{
      const rect=s=>document.querySelector(s).getBoundingClientRect();
      const mid=s=>rect(s).y+rect(s).height/2;
      const errors=[];
      if(innerWidth===1366){
        for(const [s,w,h] of [['.arch',415,305],['.inset-photo',240,160]]){
          const r=rect(s);
          if(Math.abs(r.width-w)>15||Math.abs(r.height-h)>15)errors.push([s,r.width,r.height]);
        }
      }
      if(document.documentElement.scrollWidth>innerWidth)errors.push('horizontal overflow');
      if(rect('.hero-copy').top<rect('.playback').bottom)errors.push('pause overlaps copy');
      if(document.querySelectorAll('.navbar-row').length!==1||document.querySelectorAll('.topline').length!==1)errors.push('navbar');
      for(const s of ['.navbar-row','.hero-copy','.hero-actions .secondary','.arch','.inset-photo','.playback']){
        const r=rect(s);
        if(r.x< -1||r.right>innerWidth+1||!r.width||document.querySelector(s).scrollWidth>r.width+2)errors.push(s);
      }
      if(rect('.playback').top<rect('.arch').bottom||rect('.inset-photo').right<=rect('.arch').left)errors.push('overlap');
      if(innerWidth>980){
        if(rect('.hero-actions .primary').bottom>innerHeight)errors.push('actions clipped');
        if(rect('.hero-copy').bottom>rect('.hero-actions').top)errors.push('actions overlap');
        const center=s=>rect(s).left+rect(s).width/2;
        if(Math.abs(center('.scroll-about')-innerWidth/2)>2)errors.push('scroll center');
        if(Math.abs(center('.hero-actions')-center('.hero-showcase'))>3)errors.push('action center');
        if(rect('.hero-copy h1').height>parseFloat(getComputedStyle(document.querySelector('.hero-copy h1')).lineHeight)+1)errors.push('headline');
      }
      return errors;
    });
    if(width===373){
      // The chat launcher yields to overlapping slideshow controls on short displays.
      await page.mouse.wheel(0,220);
      await page.waitForTimeout(400);
    }
    if(width!==320){
      await page.locator('.assistant-trigger').click({trial:true,timeout:6000});
    }
    if(width===373)await page.evaluate(()=>scrollTo(0,0));
    if(width===320){
      await page.locator('.scroll-about').scrollIntoViewIfNeeded();
      await page.locator('.assistant-trigger').click({trial:true,timeout:8000});
      await page.evaluate(()=>scrollTo(0,0));
    }
    console.log(width,issues);
    failed ||= !!issues.length;
  }
  await page.locator('.playback').click({timeout:5000});
  assert.equal(await page.locator('.playback').getAttribute('aria-label'),'Resume slideshow');
  assert.ok(!failed);
  await page.setViewportSize({width:1366,height:768});
  await page.goto(url+'/shop');
  const cards=page.locator('#shop .product');
  await cards.first().waitFor();
  assert.equal(await page.locator('#shop .products').evaluate(el=>getComputedStyle(el).gridTemplateColumns.split(' ').length),3);
  assert.equal(await page.locator('.filter-panel').evaluate(el=>getComputedStyle(el).position),'sticky');
  for(const width of [320,373,390,768,1024,1366,1440]){
    await page.setViewportSize({width,height:width===373?520:768});
    await page.evaluate(()=>document.fonts.ready);
    if(process.env.QA_SHOTS && width===373){
      await cards.first().scrollIntoViewIfNeeded();
      await page.screenshot({path:process.env.QA_SHOTS+'/cards.jpg'});
    }
    const result=await cards.evaluateAll(nodes=>{
      const heights=new Set();
      for(const card of nodes){
        const box=card.querySelector('.photo-wrap>div').getBoundingClientRect();
        const title=card.querySelector('h3');
        if(Math.abs(box.width-box.height)>1||title.offsetHeight>parseFloat(getComputedStyle(title).lineHeight)*2+1)return 'ratio/title';
        heights.add(card.offsetHeight);
        if(card.scrollWidth>card.clientWidth+1)return 'card overflow';
      }
      if(document.documentElement.scrollWidth>innerWidth||heights.size!==1)return 'grid';
      return getComputedStyle(nodes[0].parentElement).gridTemplateColumns.split(' ').length;
    });
    console.log('shop',width,result);
    assert.equal(result,width>=1024?3:2);
  }
  const category=page.locator('#shop-category');
  await category.selectOption({index:1});
  await page.waitForURL(/shop\//);
  await cards.first().waitFor();
  const term=(await cards.first().locator('h3').innerText()).trim().split(' ')[0];
  await page.locator('#shop-search').fill(term);
  await page.waitForURL(u=>u.searchParams.get('q')===term);
  await page.locator('#shop-sort').selectOption('price-asc');
  await page.locator('#shop-min').fill('1');
  await page.waitForURL(u=>u.searchParams.has('minPrice')&&u.searchParams.has('sort'));
  const previous=page.url();
  await cards.first().locator('a').first().click();
  await page.waitForURL(/\/product\//);
  await page.getByText('Customer Ratings & Reviews',{exact:true}).waitFor();
  await page.locator('.pdp-back-btn').click();
  await page.waitForURL(previous);
  assert.equal(await page.locator('#shop-search').inputValue(),term);
  await page.setViewportSize({width:390,height:844});
  const toggle=page.locator('.filter-toggle');
  await toggle.waitFor();
  const before=await toggle.getAttribute('aria-expanded');
  await toggle.click();
  assert.notEqual(await toggle.getAttribute('aria-expanded'),before);
  console.log('Customer shop, filters, product and return navigation passed');
}finally{await browser.close();server.close()}
