import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkHosted,previewSettings} from './hosted-smoke.mjs';
const api='https://fixture.onrender.com';
const sites=['https://shop-fixture.vercel.app','https://admin-fixture.vercel.app'];
function fixture(fault){
  return async (url,{headers:{Origin},method,redirect,credentials})=>{
    assert.deepEqual([method,redirect,credentials],['GET','error','omit']);
    if(Origin==='https://blocked.invalid')return new Response(null,{status:fault==='cors'?200:403});
    if(fault==='spa'&&url.startsWith(sites[0]))return new Response('<html>');
    const headers=Origin?{'access-control-allow-origin':Origin,'access-control-allow-credentials':'true'}:{};
    if(url.endsWith('/assistant/status'))return Response.json({
      success:true,configured:true,provider:fault==='provider'?'none':'gemini',mode:'ai',model:'fixture'
    },{headers});
    if(url.endsWith('/customer/session'))return Response.json({
      user:null,cart:[],wishlist:[],bookings:fault==='leak'?[{}]:[],
      registrationClosed:fault!=='signup',otpEnabled:false
    },{headers:{...headers,'cache-control':fault==='cache'?'public':'private, no-store'}});
    if(url.endsWith('/customer/history')||url.endsWith('/admin/orders')){
      const allowed=url.endsWith('/'+fault);
      return Response.json({message:'Sign in',...(fault==='payload'?{orders:[]}:{})},
        {headers,status:allowed?200:401});
    }
    return Response.json(url.endsWith('/health')?{success:true,service:'mrcas-bazaar-api'}:{
      success:true,dataMode:'supabase',products:[{}],categories:fault==='categories'?[]:[{}],
      previewFlags:{purchasesDisabled:true,submissionsDisabled:fault!=='writes'},
      settings:{whatsappOrderingEnabled:false,whatsappNumber:''}
    },{headers});
  };
}
test('read-only staging path',()=>checkHosted(api,sites,fixture()));
for(const fault of ['spa','cors','writes'])
  test('reject '+fault,()=>assert.rejects(checkHosted(api,sites,fixture(fault)),/Expected API JSON|cross-origin|submission hold/));
test('reject arbitrary destinations',()=>assert.rejects(checkHosted(api,[sites[0],'http://localhost'],fixture()),/Vercel/));

test('backend-only verification never contacts frontend hosts',async()=>{
  const requests=[];
  await checkHosted(api,sites,(url,options)=>{
    requests.push(url);
    return fixture()(url,options);
  },{backendOnly:true});
  assert.deepEqual(requests,[...Array(3).fill(api+'/api/v1/health'),api+'/api/v1/storefront',
    ...['customer/session','customer/history','assistant/status','admin/orders'].map(p=>api+'/api/v1/'+p)]);
});
test('backend-only mode rejects enabled submissions before previews',()=>
  assert.rejects(checkHosted(api,sites,fixture('writes'),{backendOnly:true}),/submission hold/));
test('a successful proxy cannot mask an unhealthy direct backend',()=>
  assert.rejects(checkHosted(api,sites,(url,opts)=>url===api+'/api/v1/health'
    ?new Response(null,{status:503}):fixture()(url,opts)),/HTTP 503/));

for(const fault of ['leak','signup','cache','customer/history','admin/orders','payload']){
  test('reject guest access regression: '+fault,()=>
    assert.rejects(checkHosted(api,sites,fixture(fault)),/isolation|Expected API JSON|Unexpected private response/));
}

test('reject missing catalogue categories',()=>assert.rejects(checkHosted(api,sites,fixture('categories')),/Catalogue/));
test('distinguish fallback from configured Gemini',()=>assert.rejects(checkHosted(api,sites,fixture('provider')),/Gemini/));

test('preview settings separate browser variables from backend recovery and CORS',()=>{
  const settings=previewSettings(api,sites);
  assert.deepEqual(settings.client,{VITE_API_URL:'/api/v1',BAZAAR_RENDER_ORIGIN:api});
  assert.deepEqual(settings.admin,{...settings.client,VITE_CUSTOMER_URL:sites[0]});
  assert.deepEqual(settings.render,{CORS_ORIGIN:sites.join(','),ADMIN_RECOVERY_ORIGIN:sites[1]});
  assert.equal(settings.recoveryRedirect,sites[1]+'/reset-password');
});
test('reject missing, duplicate, wildcard, credential-bearing and known production targets',()=>{
  for(const origin of [undefined,sites[0],'https://*.vercel.app','https://user@fixture.vercel.app',
      'https://mrcasbazaar.vercel.app','https://mrcas-bazaar.vercel.app',sites[1]+'/reset-password'])
    assert.throws(()=>previewSettings(api,[sites[0],origin]));
  assert.throws(()=>previewSettings('https://user@fixture.onrender.com',sites));
});
