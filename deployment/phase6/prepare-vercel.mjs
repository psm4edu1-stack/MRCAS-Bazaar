// Generate only in an isolated release checkout. Never overwrite owner files.
import {readFileSync,writeFileSync} from 'node:fs';
import {configureProxy} from './proxy.mjs';
const [app,stage]=process.argv.slice(2);
if(!['client','admin'].includes(app))throw Error('Choose client or admin.');
const template=JSON.parse(readFileSync(new URL(app+'.vercel.json',import.meta.url),'utf8'));
const config=configureProxy(template,process.env.BAZAAR_RENDER_ORIGIN,app,stage);
writeFileSync(new URL('../../'+app+'/vercel.json',import.meta.url),JSON.stringify(config,null,2)+'\n',{flag:'wx'});
