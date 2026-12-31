// Export only reviewed staging constants. Never read the developer's .env.
import {readFileSync,writeFileSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {parseEnv} from 'node:util';

export function stagingImport(template,blueprint){
  const values=parseEnv(template);
  const fixed={
    NODE_VERSION:'>=24.16.0 <25', NODE_ENV:'production', MARKET_POSTGRES:'true',
    ALLOW_DEMO_MODE:'false', DISABLE_PURCHASES:'true', DISABLE_SUBMISSIONS:'true',
    PAYMENT_MODE:'cod', COD_CHECKOUT_ENABLED:'false', RESET_TEST_ENABLED:'false',
    PRIVATE_PHOTOS_ENABLED:'false'
  };
  const entries=[...blueprint.replaceAll('\r','').matchAll(/^      - key: (\w+)\n        value: (.+)$/gm)];
  if(entries.length!==Object.keys(fixed).length || new Set(entries.map(m=>m[1])).size!==entries.length)
    throw Error('Review changed Render constants before export');
  for(const [,name,raw] of entries){
    if(!Object.hasOwn(fixed,name)||values[name]!==fixed[name]||JSON.parse(raw)!==fixed[name])
      throw Error('Render staging safety settings differ');
  }
  fixed.SUPABASE_URL='https://mkhhridvddijgsgshcam.supabase.co';
  return Object.entries(fixed).map(([name,value])=>
    name+'='+(value.includes(' ')?JSON.stringify(value):value)+'\n').join('');
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  const cwd=fileURLToPath(new URL('../../',import.meta.url));
  const path='server/.env.render.staging';
  execFileSync('git',['check-ignore','-q','--',path],{cwd});
  const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
  const data=stagingImport(read('../../docs/phase6.env.example'),read('render.yaml'));
  writeFileSync(new URL('../../'+path,import.meta.url),data,{flag:'wx',mode:0o600});
  console.log('Created staging defaults only. Five private or site-specific inputs remain.');
}
