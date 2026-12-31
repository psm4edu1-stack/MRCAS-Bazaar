// Disposable, local-only admin API for the existing Vite isolated profile.
import http from 'node:http';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
if(process.env.NODE_ENV==='production'||process.env.RENDER||process.env.MARKET_POSTGRES==='true')throw Error('Local review only');
process.env.NODE_ENV='test';
const password=readFileSync(0,'utf8').trim();
if(password.length<12||password.length>128)throw Error('Choose a disposable 12-128 character test password.');
const {seedDemoFixture}=await import('../server/tests/demoFixture.js');
const {createInitialDemoState,hashPassword}=await import('../server/src/store/demoStore.js');
const state=createInitialDemoState();
state.adminUsers.push({id:randomUUID(),role:'cs_admin',fullName:'Technical reviewer',department:'CS',isActive:true});
for(const u of state.adminUsers){
  u.email=u.role+'@example.invalid';
  u.passwordHash=hashPassword(u.role==='super_admin'?password:randomUUID());
}
seedDemoFixture(JSON.stringify(state));
const api=(await import('../server/src/app.js')).default;
const origin='http://127.0.0.1:5184';
http.createServer((req,res)=>{
  if(req.headers.host!=='127.0.0.1:5080'||req.headers.origin&&req.headers.origin!==origin||
    !['GET','HEAD'].includes(req.method)&&req.headers.origin!==origin||
    !req.url.startsWith('/api/v1/admin/'))return res.writeHead(403).end();
  delete req.headers.origin; // already checked against the single local Vite origin
  api(req,res);
}).listen(5080,'127.0.0.1',()=>console.log('Synthetic admin API ready for '+origin));
