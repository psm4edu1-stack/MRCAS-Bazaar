import {checkDelivery} from './shipping-check.mjs';
import { createRequire } from 'node:module';
import { mkdirSync } from 'node:fs';
import { existsSync, readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { preview } from 'vite';

const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_CORE);
const catalog = JSON.parse(readFileSync(new URL('./catalogue.json', import.meta.url), 'utf8'));
const overlay = new URL('./catalogue.expanded.json', import.meta.url);
if (existsSync(overlay)) catalog.products.push(...JSON.parse(readFileSync(overlay, 'utf8')).products);
const total = catalog.products.length;
const categoryCount = slug => catalog.products.filter(p=>p.categorySlug===slug).length;
const budget = catalog.products.filter(p=>p.price<=199);
const outDir = process.env.QA_SHOTS || '';
if (outDir) mkdirSync(outDir, { recursive: true });

const server = process.argv[2] ? null : await preview({ preview: { host: '127.0.0.1', port: 4186, strictPort: true } });
const base = process.argv[2] || 'http://127.0.0.1:4186';
const browser = await chromium.launch({ channel: 'msedge', headless: true });

async function shot(page, name) {
  if (!outDir) return;
  await page.screenshot({ path: `${outDir}/${name}.png` });
}

try {
  const ctx = await browser.newContext({ viewport: { width: 1440, height: 900 } });
  const p = await ctx.newPage();
  p.setDefaultTimeout(25000);
  p.setDefaultNavigationTimeout(60000);
  await p.route('https://fonts.googleapis.com/**', (r) => r.abort());
  await p.route('https://fonts.gstatic.com/**', (r) => r.abort());

  const errors = [];
  const badRequests = [];
  p.on('pageerror', (e) => errors.push('JS: ' + e.message));
  p.on('request', (req) => {
    const u = new URL(req.url());
    if (req.method() !== 'GET' || u.pathname.startsWith('/api/') || (![base, 'https://fonts.googleapis.com', 'https://fonts.gstatic.com'].includes(u.origin) && u.protocol !== 'data:')) {
      badRequests.push(req.method() + ' ' + req.url());
    }
  });
  p.on('response', (r) => {
    if (r.url().startsWith(base) && r.status() >= 400) errors.push(`HTTP ${r.status()} ${new URL(r.url()).pathname}`);
  });

  const go = (path) => p.goto(base + path, { waitUntil: 'load' });
  const l = (s) => p.locator(s);
  const click = (s) => l(s).first().click();
  const count = (n) => p.waitForFunction((n) => document.querySelectorAll('.shop .product').length === n, n);

  // 1. Home & slideshow & scroll-down
  await go('/');
  await l('#shop .product').first().waitFor();
  await click('#shop .save');
  await l('[aria-label="Wishlist 1"]').waitFor();
  await click('#shop .save');
  await l('[aria-label="Wishlist 0"]').waitFor();
  await click('#shop .card-actions .primary');
  await l('[aria-label="Cart 1"]').waitFor();
  await go('/cart');
  await p.getByText('Clear cart',{exact:true}).click();
  await l('[aria-label="Cart 0"]').waitFor();
  await go('/');
  await p.waitForTimeout(800);
  assert(await p.getByRole('heading',{name:'Handcrafted Products & Styling Services by the Students of MRCAS'}).isVisible());
  for (const href of await l('footer a[href^="/"]').evaluateAll(links=>links.map(a=>a.pathname+a.hash))) {
    await go(href);
    await l('main').waitFor();
    assert.equal(await p.getByText('Page not found').count(),0);
    if (href==='/makers') await l('main img').first().waitFor();
  }
  await go('/');
  await l('#shop .product').first().waitFor();
  const start = await l('.visible-photo').first().getAttribute('src');
  assert(start && start.endsWith('.webp'), `Expected WebP hero photo, got ${start}`);
  await shot(p, 'after-desktop-home');
  await p.waitForFunction((s) => document.querySelector('.visible-photo')?.getAttribute('src') !== s, start, { timeout: 10000 });
  await click('.playback');
  await click('.scroll-about');
  await p.waitForURL('**/about');

  await go('/shop');
  await count(total);
  await go('/makers');
  assert.equal(await l('.maker-teams article').count(),4);
  await go('/shop');
  await count(total);
  // 2. Responsive checks across 1440, 1024, 768, 390, 360
  for (const width of [1920, 1440, 1366, 1280, 1024, 768, 430, 390, 360, 320]) {
    await p.setViewportSize({ width, height: 850 });
    await p.waitForTimeout(150);
    const [scrollW, clientW, cols] = await p.evaluate(() => [
      document.documentElement.scrollWidth, document.documentElement.clientWidth,
      getComputedStyle(document.querySelector('.shop .products')).gridTemplateColumns.split(' ').length,
    ]);
    console.log(`Shop responsive ${width}px -> scrollW=${scrollW}, cols=${cols}`);
    assert.equal(scrollW, clientW, `Horizontal overflow at ${width}px`);
    assert.equal(cols, width > 970 ? 3 : width < 350 ? 1 : 2, `Wrong column count at ${width}px`);
  }

  // 3. Shop filters, search, sorting, and NO modal on product click
  await p.setViewportSize({ width: 1440, height: 900 });
  await go('/shop');
  await count(total);
  await p.waitForTimeout(300);
  await shot(p, 'after-desktop-shop');
  for(const slug of ['demo-accessories','demo-home-decor','demo-others']){
    const n=categoryCount(slug);
    if(!n) assert.equal(await l('#shop-category option[value="'+slug+'"]').count(), 0);
    else { await p.selectOption('#shop-category', slug); await count(n); }
  }
  await click('#shop-controls button'); await count(total);
  await p.fill('#shop-price', '199'); await count(budget.length);
  await p.selectOption('#shop-sort', 'price-asc');
  await p.waitForFunction(name => document.querySelector('.shop .product h3').innerText === name,
    [...budget].sort((a,b)=>a.price-b.price)[0].name);
  await p.selectOption('#shop-availability', 'out'); await count(budget.filter(p=>!(p.stockQty>0)).length);
  await click('#shop-controls button'); await count(total);
  await l('#shop-search').pressSequentially('cushion');
  await count(1);
  assert.equal(await l('#shop-search').inputValue(), 'cushion');
  await p.fill('#shop-search', 'crystal beaded'); await count(1);

  // Clicking wishlist button on card must NOT navigate
  await click('.shop .save');
  await l('.shop .save[aria-pressed=true]').waitFor();
  assert(new URL(p.url()).pathname.startsWith('/shop'), 'Wishlist click navigated away');

  // Opening a product card MUST navigate to /product/:slug (NO modal!)
  await click('.shop .product-title-link');
  await p.waitForURL('**/product/set-of-3-handmade-crystal-beaded-bracelets');
  assert.equal(await l('dialog[open]').count(), 0, 'Unexpected quick-view dialog opened!');
  await l('.pdp-title').waitFor();
  await p.waitForTimeout(500);

  // 4. Verify sticky gallery & scrolling behaviour + screenshots on desktop
  const pdpInfo = await p.evaluate(() => {
    const col = document.querySelector('.pdp-gallery-col');
    const sim = document.querySelectorAll('.pdp-similar-card');
    const simCols = getComputedStyle(document.querySelector('.pdp-similar-grid')).gridTemplateColumns.split(' ').length;
    const imgs = [...document.querySelectorAll('.pdp-main-img, .pdp-thumb img, .pdp-similar-card img')];
    return {
      position: getComputedStyle(col).position,
      simCount: sim.length,
      simCols,
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      brokenImgs: imgs.filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src),
    };
  });
  console.log('PDP check:', pdpInfo);
  assert.equal(pdpInfo.position, 'sticky');
  assert.equal(pdpInfo.simCount, 4);
  assert.equal(pdpInfo.simCols, 4);
  assert.equal(pdpInfo.overflow, false);
  assert.deepEqual(pdpInfo.brokenImgs, []);

  await shot(p, 'after-desktop-pdp-top');

  // Test gallery thumbnails & next/prev
  await click('.pdp-nav-btn.next');
  await l('.pdp-thumb[aria-pressed=true]').nth(0).waitFor({ state: 'attached' });
  assert.equal(await l('.pdp-counter').innerText(), '2 / 2');
  await click('.pdp-thumb >> nth=0');
  assert.equal(await l('.pdp-counter').innerText(), '1 / 2');
  await click('.pdp-main-img');
  await l('.pdp-lightbox[open]').waitFor();
  await click('.pdp-lightbox-img');
  await l('.pdp-lightbox-img[data-large=true]').waitFor();
  await l('.photo-pan').evaluate(el=>{
    const point=(x,id)=>new Touch({identifier:id,target:el,clientX:x,clientY:100});
    for(const [type,x] of [['touchstart',130],['touchmove',170]]){
      el.dispatchEvent(new TouchEvent(type,{bubbles:true,touches:[point(50,1),point(x,2)]}));
    }
  });
  await p.waitForFunction(()=>document.querySelector('.pdp-lightbox-img').style.width==='300%');
  await p.keyboard.press('ArrowRight');
  assert.equal(await l('.pdp-counter').innerText(),'2 / 2');
  await p.keyboard.press('Escape');
  await l('.pdp-lightbox[open]').waitFor({state:'detached'});
  assert(await l('.pdp-zoom-btn').evaluate(el=>el===document.activeElement));
  await l('.pdp-main-frame').evaluate(el=>{
    const point=x=>new Touch({identifier:1,target:el,clientX:x,clientY:100});
    el.dispatchEvent(new TouchEvent('touchstart',{bubbles:true,touches:[point(50)]}));
    el.dispatchEvent(new TouchEvent('touchend',{bubbles:true,changedTouches:[point(150)]}));
  });
  await p.waitForFunction(()=>document.querySelector('.pdp-counter').innerText==='1 / 2');
  await click('.pdp-thumb >> nth=0');

  // Scroll down inside PDP info to verify sticky gallery stays visible & then scrolls to Similar Products
  await p.evaluate(() => window.scrollTo(0, 320));
  await p.waitForTimeout(250);
  const stickyTop = await p.evaluate(() => document.querySelector('.pdp-gallery-col').getBoundingClientRect().top);
  console.log('Sticky gallery top at scrollY=320:', Math.round(stickyTop));
  assert(stickyTop > 90 && stickyTop < 170, `Expected sticky gallery pinned near navbar, got ${stickyTop}`);
  await shot(p, 'after-desktop-pdp-scrolled');

  await p.locator('#similar-heading').scrollIntoViewIfNeeded();
  await p.waitForTimeout(350);
  await shot(p, 'after-desktop-similar');

  // Navigate to a similar product & confirm gallery index resets and no overlap
  const simHref = await l('.pdp-similar-card .product-title-link').first().getAttribute('href');
  await click('.pdp-similar-card .product-title-link');
  await p.waitForURL('**' + simHref);
  await p.waitForTimeout(350);
  assert.equal(await p.evaluate(() => window.scrollY), 0, 'Should scroll to top on similar product click');

  // Test direct refresh on product URL
  await p.reload({ waitUntil: 'load' });
  await l('.pdp-title').waitFor();

  // 5. Include each generated preview and confirm no modal, overflow or broken image.
  for (const prod of catalog.products) {
    await go('/product/' + prod.slug);
    await l('.pdp-title').waitFor();
    const res = await p.evaluate(() => ({
      title: document.querySelector('.pdp-title')?.innerText,
      modal: document.querySelectorAll('dialog[open]').length,
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      broken: [...document.querySelectorAll('img')].filter((i) => i.complete && i.naturalWidth === 0).map((i) => i.src),
      simCount: document.querySelectorAll('.pdp-similar-card').length,
      dupSim: new Set([...document.querySelectorAll('.pdp-similar-card .product-title-link')].map((a) => a.getAttribute('href'))).size,
    }));
    assert.equal(res.title, prod.name);
    assert.equal(res.modal, 0);
    assert.equal(res.overflow, false, `Overflow on ${prod.slug}`);
    assert.deepEqual(res.broken, [], `Broken image on ${prod.slug}: ${res.broken}`);
    assert.equal(res.simCount, 4);
    assert.equal(res.dupSim, 4);
    console.log(`  OK /product/${prod.slug}`);
  }

  // 6. Test wishlist & cart persistence across reload + PDP Add to Cart
  await go('/product/set-of-3-handmade-crystal-beaded-bracelets');
  await click('.pdp-qty button[aria-label="Increase quantity"]');
  await click('.pdp-cart-btn');
  await l('[aria-label="Cart 2"]').waitFor();
  await p.reload({ waitUntil: 'load' });
  await l('[aria-label="Cart 2"]').waitFor();
  await go('/wishlist');
  await p.reload({ waitUntil: 'load' });
  await l('.saved-products .shopping-card').first().waitFor();
  await go('/cart');
  await click('[aria-label="Decrease quantity"]');
  await l('[aria-label="Cart 1"]').waitFor();
  await p.getByText('Clear cart', { exact: true }).click();
  await l('[aria-label="Cart 0"]').waitFor();

  // 7. Auth demo & all 4 services booking demos
  await go('/register');
  assert.equal(await l('input:not([readonly])').count(), 0);
  await click('[aria-label="Show password"]');
  await l('#password[type=text]').waitFor();

  await go('/services');
  for (let j = 0; j < 4; j++) {
    await l('.service-card button').nth(j).click();
    await click('dialog[open] [type=submit]');
    assert.equal(await l('dialog input[type=email]').count(),0);
    for(const [name,value] of Object.entries({customerName:'Test Student',phone:'9000000000',
      house:'10',street:'Sample Street',area:'Sample Area',city:'Madurai',pin:'625001'}))
      await p.fill('dialog input[name='+name+']',value);
    await p.selectOption('dialog select[name=state]','Tamil Nadu');
    await p.fill('input[type=date]', '2030-09-10');
    await p.fill('input[type=time]', '10:30');
    await click('dialog[open] [type=submit]');
    await l('dialog dl').waitFor();
    assert((await l('dialog dl').textContent()).includes('10, Sample Street, Sample Area, Madurai, Tamil Nadu, 625001'));
    const draft = l('dialog a[href^="https://wa.me/"]');
    const message = await draft.count() ? new URL(await draft.getAttribute('href')).searchParams.get('text') : await l('dialog details').textContent();
    assert.equal(await draft.count(),0);
    assert(!/Test Student|Test notes|test@example|9000000000/.test(message));
    assert.equal(await l('dialog [type=submit]').count(),0);
    await click('[aria-label="Close booking"]');
  }

  // 8. Mobile PDP & Home & responsiveness (390px and 360px)
  await p.setViewportSize({ width: 390, height: 844 });
  await go('/');
  await p.waitForTimeout(500);
  await shot(p, 'after-mobile-home');
  await go('/product/set-of-3-handmade-crystal-beaded-bracelets');
  await p.waitForTimeout(450);
  const mobilePdp = await p.evaluate(() => ({
    position: getComputedStyle(document.querySelector('.pdp-gallery-col')).position,
    overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    simCols: getComputedStyle(document.querySelector('.pdp-similar-grid')).gridTemplateColumns.split(' ').length,
  }));
  console.log('Mobile PDP (390px):', mobilePdp);
  assert.equal(mobilePdp.position, 'static');
  assert.equal(mobilePdp.overflow, false);
  assert.equal(mobilePdp.simCols, 2);
  await shot(p, 'after-mobile-pdp');

  // Test mobile hamburger menu
  await click('.menu');
  await l('nav.open').waitFor();
  await l('nav.open a').first().focus();
  await p.keyboard.press('Escape');
  await l('nav.open').waitFor({state:'hidden'});
  assert(await l('.menu').evaluate(e=>e===document.activeElement));
  await click('.menu');
  await click('.menu');

  // Check customer menu and clear isolated test data
  await click('[aria-label="Customer account"]');
  assert.equal(await p.getByText('Reset Demo Data').count(), 0);
  await p.evaluate(() => localStorage.clear());
  for (const path of ['/wishlist','/cart']) {
    await go(path);
    const button = l('main a.bg-midnight').first();
    assert.equal(await button.evaluate(el=>getComputedStyle(el).color), 'rgb(255, 255, 255)');
  }
  await click('footer a[href="/makers"]');
  await p.getByRole('heading',{name:'Meet the makers'}).waitFor();
  await go('/missing-page');
  await p.getByRole('heading',{name:'Page not found'}).waitFor();
  await click('main a[href="/shop"]');
  await count(total);
  await checkDelivery(p,catalog,go,l,click);
  assert.deepEqual(badRequests, [], `Disallowed requests: ${badRequests.join(', ')}`);
  assert.deepEqual(errors, [], `Page/HTTP errors: ${errors.join(', ')}`);
  console.log('ALL FUNCTIONAL, RESPONSIVE, AND SECURITY CHECKS PASSED!');
} finally {
  await browser.close();
  await server?.close();
}
