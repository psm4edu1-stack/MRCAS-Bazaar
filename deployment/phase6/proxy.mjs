import {readFileSync} from 'node:fs';
import {join} from 'node:path';

export function renderOrigin(value){
  if(!/^https:\/\/[a-z0-9][a-z0-9-]*\.onrender\.com$/.test(value))throw Error('Set the confirmed Render HTTPS origin without a path.');
  return value;
}

export function configureProxy(template,origin,app,stage){
  if(!['client','admin'].includes(app)||!['preview','production'].includes(stage))throw Error('Invalid release target.');
  const config=structuredClone(template);
  const [api,spa]=config.rewrites;
  if(api.source!=='/api/v1/:path*'||api.destination!=='https://phase6-api.invalid/api/v1/:path*'||spa.destination!=='/index.html')
    throw Error('Unexpected routing template.');
  api.destination=renderOrigin(origin)+'/api/v1/:path*';
  if(app==='client'&&stage==='production'){
    config.headers[0].headers=config.headers[0].headers.filter(h=>h.key!=='X-Robots-Tag');
    config.headers.push({source:'/(account|login|register|cart|wishlist|checkout|order-confirmation|track-order|forgot-password|reset-password)(/.*)?',
      headers:[{key:'X-Robots-Tag',value:'noindex, nofollow'}]});
  }
  return config;
}

export function verifyHostedBuild(dir,app,env){
  if(!['production','preview'].includes(env.VERCEL_ENV))return;
  const production=env.VERCEL_ENV==='production';
  if(env.VITE_API_URL!=='/api/v1')throw Error('Hosted API must be same-origin.');
  if(production && env[app==='admin'?'VITE_CUSTOMER_URL':'VITE_SITE_URL']!=='https://mrcasbazaar.vercel.app')
    throw Error('Missing approved production customer URL.');
  if(!production && app==='admin' && !/^https:\/\/[a-z0-9.-]+$/.test(env.VITE_CUSTOMER_URL||''))
    throw Error('Missing HTTPS preview customer URL.');
  const file=JSON.parse(readFileSync(join(dir,'vercel.json'),'utf8'));
  const template=JSON.parse(readFileSync(join(dir,'../deployment/phase6',app+'.vercel.json'),'utf8'));
  const expected=configureProxy(template,env.BAZAAR_RENDER_ORIGIN,app,env.VERCEL_ENV);
  if(JSON.stringify(file)!==JSON.stringify(expected))throw Error('Run the reviewed proxy preparation step for this target.');
}
