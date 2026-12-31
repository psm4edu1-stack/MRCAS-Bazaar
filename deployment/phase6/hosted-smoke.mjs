import {renderOrigin} from './proxy.mjs';
import {pathToFileURL} from 'node:url';

export function previewSettings(api,sites){
  renderOrigin(api);
  if(sites.length!==2 || new Set(sites).size!==2 ||
     sites.some(s=>!/^https:\/\/[a-z0-9][a-z0-9-]*\.vercel\.app$/.test(s)))
    throw Error('Expected distinct HTTPS customer and admin Vercel origins');
  const [customer,admin]=sites;
  if(sites.some(s=>['https://mrcasbazaar.vercel.app','https://mrcas-bazaar.vercel.app'].includes(s) ||
      new URL(s).origin!==s || new URL(s).hostname.split('.')[0].length>63 || s.endsWith('-.vercel.app')))
    throw Error('Use protected preview origins only');
  const shared={BAZAAR_RENDER_ORIGIN:api,VITE_API_URL:'/api/v1'};
  return {
    client:{...shared},
    admin:{...shared,VITE_CUSTOMER_URL:customer},
    render:{CORS_ORIGIN:sites.join(','),ADMIN_RECOVERY_ORIGIN:admin},
    recoveryRedirect:admin+'/reset-password'
  };
}

export async function checkHosted(api,sites,get=fetch,{backendOnly=false}={}){
  previewSettings(api,sites);
  async function read(base,origin,path='health'){
    const response=await get(base+'/api/v1/'+path,{
      method:'GET',redirect:'error',credentials:'omit',cache:'no-store',
      signal:AbortSignal.timeout(65000),headers:origin?{Origin:origin}:{}
    });
    if(origin==='https://blocked.invalid'){
      if(response.status!==403 || response.headers.has('access-control-allow-origin'))
        throw Error('Unexpected cross-origin access');
      return;
    }
    const privateRoute=path==='customer/history'||path==='admin/orders';
    if(response.status!==(privateRoute?401:200) || !response.headers.get('content-type')?.startsWith('application/json'))
      throw Error('Expected API JSON, received HTTP '+response.status);
    if(origin && (response.headers.get('access-control-allow-origin')!==origin ||
       response.headers.get('access-control-allow-credentials')!=='true'))
      throw Error('Credentialed CORS mismatch');
    if(privateRoute){
      if(response.headers.has('set-cookie'))throw Error('Guest received a cookie on a private route');
      const denial=await response.json();
      if(typeof denial?.message!=='string'||Object.keys(denial).some(k=>!['message','success'].includes(k))||
          ('success' in denial && denial.success!==false))throw Error('Unexpected private response');
      return;
    }
    const data=await response.json();
    if(path==='assistant/status'){
      if(data?.success!==true || data.configured!==true || data.provider!=='gemini' ||
         data.mode!=='ai' || typeof data.model!=='string' || !data.model.trim())
        throw Error('Gemini configuration unverified');
      return;
    }
    if(path==='customer/session'){
      if(data?.user!==null || data.registrationClosed!==true || data.otpEnabled!==false ||
         ['cart','wishlist','bookings'].some(k=>!Array.isArray(data[k])||data[k].length) ||
         !/\bno-store\b/i.test(response.headers.get('cache-control')||'') ||
         response.headers.has('set-cookie'))throw Error('Guest session isolation or registration hold unverified');
      return;
    }
    if(path==='health'){
      if(data?.success!==true || data.service!=='mrcas-bazaar-api')throw Error('Backend unavailable');
    }else if(data?.success!==true || data.dataMode!=='supabase' ||
       !Array.isArray(data.products) || !data.products.length ||
       !Array.isArray(data.categories) || !data.categories.length ||
       data.previewFlags?.purchasesDisabled!==true || data.previewFlags?.submissionsDisabled!==true ||
       data.settings?.whatsappOrderingEnabled!==false || data.settings.whatsappNumber!=='')
      throw Error('Catalogue or submission hold unverified');
  }
  for(const site of sites){
    await read(api,site);
    if(!backendOnly)await read(site);
  }
  await read(api,'https://blocked.invalid');
  await read(api,sites[0],'storefront');
  for(const path of ['customer/session','customer/history','assistant/status','admin/orders']){
    const site=sites[path.startsWith('admin/')?1:0];
    await read(api,site,path);
    if(!backendOnly)await read(site,null,path);
  }
  if(!backendOnly)await read(sites[0],null,'storefront');
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    if(process.argv[2]==='--settings'){
      // Local formatting only. Do not read or serialize the rest of process.env.
      console.log(JSON.stringify(previewSettings(process.env.BAZAAR_RENDER_ORIGIN,process.argv.slice(3)),null,2));
    }else{
      const backendOnly=process.argv[2]==='--backend-only';
      await checkHosted(process.env.BAZAAR_RENDER_ORIGIN,process.argv.slice(backendOnly?3:2),fetch,{backendOnly});
      console.log(backendOnly?'Backend health, CORS and storefront hold passed. Proxies untested.':
        'Health, proxies, CORS, guest isolation and storefront hold passed');
    }
  }catch(e){
    console.error('Hosted verification incomplete:',e.name==='Error'?e.message:e.name);
    process.exitCode=1;
  }
}
