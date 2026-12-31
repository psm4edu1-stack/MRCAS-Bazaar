import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {preview} from 'vite';

export async function checkDelivery(p,catalog,go,l,click){
  await p.evaluate(ids=>localStorage.setItem('mrcas:interactive:v1',JSON.stringify({
    cart:ids.map(id=>({id,qty:1})), wishlist:[]
  })),catalog.products.slice(0,2).map(p=>p.id));
  await go('/cart');
  await l('aside > h2').waitFor();
  const order = l('aside a[href^="https://wa.me/"]');
  assert(await l('aside .wa-preview').isDisabled());
  await l('#delivery-state').selectOption('Kerala');
  assert((await l('aside').innerText()).includes('Shipping charges: ₹100'));
  await l('#delivery-state').selectOption('Tamil Nadu');
  for (const [key,value] of Object.entries({name:'Fixture',phone:'9000000000',house:'1',street:'Main',area:'Park',city:'City',pin:'600001'}))
    await l('#delivery-'+key).fill(value);
  const item=catalog.products[0];
  const subtotal=item.price+catalog.products[1].price;
  const money=n=>new Intl.NumberFormat('en-IN',{style:'currency',currency:'INR',minimumFractionDigits:0}).format(n);
  assert((await l('aside').innerText()).includes('Total payable: '+money(subtotal+60)));
  const increase=l('button[aria-label="Increase quantity"]').first();
  await increase.click();
  assert((await l('aside').innerText()).includes('Total payable: '+money(subtotal+item.price+60)));
  await l('button[aria-label="Decrease quantity"]').first().click();
  for(const width of [320,390,768,1440,1920]){
    await p.setViewportSize({width,height:900});
    assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),'Cart overflow at '+width);
  }
  await click('aside .wa-preview');
  const message = await l('aside dialog[open] .draft').innerText();
  for (const item of catalog.products.slice(0,2)) assert(message.includes(item.name));
  assert.equal(message.match(/Quantity: 1/g).length,2);
  assert(message.includes('Product Subtotal: '+(await l('aside > h2').innerText()).replace('Selected subtotal ','')));
  assert.equal(await order.count(),0);
  for (const text of ['Hello MRCAS Bazaar!','State: Tamil Nadu','Shipping Charges: ₹60','Total Payable: ₹','Kindly confirm my order.']) assert(message.includes(text));
  assert(!/reference|token|requestId/i.test(message));
  assert((await l('aside').innerText()).includes('Delivery only'));
  assert(!(await p.evaluate(()=>JSON.stringify(localStorage))).includes('9000000000'));
  assert(!/pick.?up|razorpay|\bupi\b|qr code/i.test(await l('aside').innerText()));

}

if(import.meta.main){
  const require=createRequire(import.meta.url);
  const catalog=require('./catalogue.json');
  const {chromium}=require(process.env.PLAYWRIGHT_CORE);
  const server=await preview({preview:{host:'127.0.0.1',port:4196,strictPort:true}});
  let browser;
  try {
    browser=await chromium.launch({channel:'msedge',headless:true});
    const p=await browser.newPage();
    const origin='http://127.0.0.1:4196';
    const failures=[];
    p.on('pageerror',e=>failures.push(e.message));
    await p.route('**/*',route=>{
      const url=new URL(route.request().url());
      if(url.origin===origin&&!url.pathname.startsWith('/api'))return route.continue();
      if(!['fonts.googleapis.com','fonts.gstatic.com'].includes(url.hostname))failures.push(url.hostname);
      return route.abort();
    });
    const go=path=>p.goto(origin+path);
    const l=selector=>p.locator(selector);
    await go('/');
    await checkDelivery(p,catalog,go,l,selector=>l(selector).click());
    assert.deepEqual(failures,[]);
    console.log('Checkout rates, quantity, responsive layout and unsent WhatsApp draft passed');
  } finally {
    await browser?.close();
    await server.close();
  }
}
