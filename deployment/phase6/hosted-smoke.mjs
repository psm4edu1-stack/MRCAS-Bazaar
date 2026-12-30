import {renderOrigin} from './proxy.mjs';
import {pathToFileURL} from 'node:url';

export async function checkHosted(api,sites,get=fetch){
  renderOrigin(api);
  if(sites.length!==2 || new Set(sites).size!==2 ||
     sites.some(s=>!/^https:\/\/[a-z0-9][a-z0-9-]*\.vercel\.app$/.test(s)))
    throw Error('Expected distinct HTTPS customer and admin Vercel origins');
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
    if(response.status!==200 || !response.headers.get('content-type')?.startsWith('application/json'))
      throw Error('Expected API JSON, received HTTP '+response.status);
    if(origin && (response.headers.get('access-control-allow-origin')!==origin ||
       response.headers.get('access-control-allow-credentials')!=='true'))
      throw Error('Credentialed CORS mismatch');
    const data=await response.json();
    if(path==='health'){
      if(data?.success!==true || data.service!=='mrcas-bazaar-api')throw Error('Backend unavailable');
    }else if(data?.success!==true || data.dataMode!=='supabase' || !data.products?.length ||
       data.previewFlags?.purchasesDisabled!==true || data.previewFlags?.submissionsDisabled!==true ||
       data.settings?.whatsappOrderingEnabled!==false || data.settings.whatsappNumber!=='')
      throw Error('Catalogue or submission hold unverified');
  }
  for(const site of sites){
    await read(api,site);
    await read(site);
  }
  await read(api,'https://blocked.invalid');
  await read(sites[0],null,'storefront');
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  try{
    await checkHosted(process.env.BAZAAR_RENDER_ORIGIN,process.argv.slice(2));
    console.log('Health, proxy routes, CORS and storefront hold passed');
  }catch(e){
    console.error('Hosted verification incomplete:',e.name==='Error'?e.message:e.name);
    process.exitCode=1;
  }
}
