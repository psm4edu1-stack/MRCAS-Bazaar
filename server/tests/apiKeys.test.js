import {it,expect} from 'vitest';
import {createClient} from '@supabase/supabase-js';
import {resolveKeys,apiTransport} from '../src/config/apiKeys.js';

const pub='sb_publishable_'+'a'.repeat(32);
const secret='sb_secret_'+'b'.repeat(32);
const pair={SUPABASE_PUBLISHABLE_KEY:pub,SUPABASE_SECRET_KEY:secret};
const jwt=role=>'header.'+Buffer.from(JSON.stringify({role})).toString('base64url')+'.signature';
it('resolves a single modern or transitional pair',()=>{
  expect(resolveKeys(pair)).toEqual(pair);
  expect(resolveKeys({SUPABASE_ANON_KEY:pub,SUPABASE_SERVICE_ROLE_KEY:secret})).toEqual(pair);
  expect(resolveKeys({SUPABASE_ANON_KEY:jwt('anon'),SUPABASE_SERVICE_ROLE_KEY:jwt('service_role')}).SUPABASE_SECRET_KEY).toBe(jwt('service_role'));
});
it('rejects partial, malformed, conflicting and wrong-role keys',()=>{
  for(const values of [{...pair,SUPABASE_SECRET_KEY:pub},{...pair,SUPABASE_PUBLISHABLE_KEY:secret},
    {...pair,SUPABASE_ANON_KEY:pub},{...pair,SUPABASE_SECRET_KEY:''},{...pair,SUPABASE_SECRET_KEY:jwt('service_role')},
    {SUPABASE_ANON_KEY:jwt('authenticated'),SUPABASE_SERVICE_ROLE_KEY:jwt('anon')}])
    expect(()=>resolveKeys(values)).toThrow(/Supabase/);
});
it('keeps the SDK API key out of bearer headers for catalogue, Storage and Auth',async()=>{
  for(const key of [pub,secret]){
    const requests=[];
    const db=createClient('https://test.supabase.co',key,{
      auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
      global:{fetch:apiTransport(key,async(url,options)=>{
        requests.push(options.headers);
        return new Response('[]',{headers:{'Content-Type':'application/json'}});
      })}
    });
    await db.from('products').select('id').limit(1);
    await db.storage.from('fixture').list();
    await db.auth.resetPasswordForEmail('fixture@example.invalid');
    await db.auth.getUser('synthetic-user-token');
    expect(requests.length).toBe(4);
    for(const headers of requests)expect(headers.get('apikey')).toBe(key);
    for(const headers of requests.slice(0,3))expect(headers.has('authorization')).toBe(false);
    expect(requests[3].get('authorization')).toBe('Bearer synthetic-user-token');
  }
});
