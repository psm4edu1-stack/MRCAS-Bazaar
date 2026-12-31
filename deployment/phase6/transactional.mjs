import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {candidate} from './prepare.mjs';

function part(name){
  const sql=readFileSync(new URL('../../server/sql/'+name+'.sql',import.meta.url),'utf8')
    .replaceAll('\r','').replace(/^(BEGIN|COMMIT);$/gm,'');
  if(/^\s*(BEGIN|COMMIT|ROLLBACK);/im.test(sql))throw Error('Nested transaction');
  return sql;
}
export function additions(which){
  if(which==='commerce')return part('cod_orders_channel')+part('commerce_access');
  if(which==='booking')return part('booking_access')+part('booking_address');
  throw Error('Expected commerce or booking');
}
export function rehearsal(which){
  const fresh=which==='fresh';
  const prefix=fresh?candidate().replace(/ROLLBACK;$/,''):"BEGIN; SET LOCAL lock_timeout='5s'; SET LOCAL statement_timeout='60s';";
  if(/^\s*(COMMIT|ROLLBACK);/im.test(prefix))throw Error('Unexpected transaction boundary');
  return [prefix,'SET LOCAL search_path=pg_catalog,extensions,public;',
    fresh?additions('commerce')+additions('booking'):additions(which),'ROLLBACK;',''].join('\n').replaceAll('\r','');
}
if(import.meta.main){
  const sql=rehearsal(process.argv[2]);
  console.error('UTF-8 SHA256',createHash('sha256').update(sql).digest('hex'));
  process.stdout.write(sql);
}
