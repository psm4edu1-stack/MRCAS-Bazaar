import {it,expect,vi,afterEach} from 'vitest';
import {randomUUID} from 'node:crypto';
import {sessionStore} from '../src/store/adminSessions.js';

const id=randomUUID(), sid=randomUUID();
function session(extra={},refresh='first'){
  const claims={sub:id,session_id:sid,exp:Math.floor(Date.now()/1000)+120,role:'authenticated',aud:'authenticated',...extra};
  return {access_token:'test.'+Buffer.from(JSON.stringify(claims)).toString('base64url')+'.sig',refresh_token:refresh};
}
const fixture=()=>{
  const store=sessionStore(), token=store.issue(session(),id);
  const auth={refreshSession:vi.fn(async()=>({data:{session:session({},'next')}})),getUser:vi.fn(async()=>({data:{user:{id}}}))};
  return {store,token,auth};
};
afterEach(()=>vi.useRealTimers());
it('denies raw JWTs and handles from a previous instance',async()=>{
  const {store,token,auth}=fixture();
  expect(await store.verify(session().access_token,auth)).toBeNull();
  expect(await sessionStore().verify(token,auth)).toBeNull();
  expect(auth.refreshSession).not.toHaveBeenCalled();
});
it('serializes refresh rotation and checks the live user every time',async()=>{
  const {store,token,auth}=fixture();
  const results=await Promise.all([store.verify(token,auth),store.verify(token,auth)]);
  expect(results.map(v=>v.id)).toEqual([id,id]);
  expect(auth.refreshSession.mock.calls.map(([arg])=>arg.refresh_token)).toEqual(['first','next']);
  expect(auth.getUser).toHaveBeenCalledTimes(2);
  results[0].revoke();
  expect(results[1].valid()).toBe(false);
  expect(await store.verify(token,auth)).toBeNull();
});
it.each(['revoked','wrong sub','wrong sid','expired','logout elsewhere','wrong user','network'])('closes the session on %s',async reason=>{
  const {store,token,auth}=fixture();
  if(reason==='revoked')auth.refreshSession.mockResolvedValueOnce({error:true});
  if(reason==='wrong sub')auth.refreshSession.mockResolvedValueOnce({data:{session:session({sub:randomUUID()})}});
  if(reason==='wrong sid')auth.refreshSession.mockResolvedValueOnce({data:{session:session({session_id:randomUUID()})}});
  if(reason==='expired')auth.refreshSession.mockResolvedValueOnce({data:{session:session({exp:1})}});
  if(reason==='logout elsewhere')auth.getUser.mockResolvedValueOnce({error:true});
  if(reason==='wrong user')auth.getUser.mockResolvedValueOnce({data:{user:{id:randomUUID()}}});
  if(reason==='network')auth.refreshSession.mockRejectedValueOnce(Error('offline'));
  expect(await store.verify(token,auth)).toBeNull();
  expect(await store.verify(token,auth)).toBeNull();
  expect(auth.refreshSession).toHaveBeenCalledTimes(1);
});
it('never extends the original JWT deadline',async()=>{
  vi.useFakeTimers();
  const {store,token,auth}=fixture();
  vi.advanceTimersByTime(90000);
  expect((await store.verify(token,auth)).id).toBe(id);
  vi.advanceTimersByTime(31000);
  expect(await store.verify(token,auth)).toBeNull();
});

it('uses real Supabase SDK requests against a synthetic provider, rejecting remote session removal',async()=>{
  const {createClient}=await import('@supabase/supabase-js');
  const store=sessionStore(), handle=store.issue(session(),id);
  const calls=[];
  let revoked=false;
  const auth=()=>createClient('https://example.invalid','synthetic-anon',{
    auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
    global:{fetch:async(input,init)=>{
      const url=new URL(input);
      const refresh=url.pathname==='/auth/v1/token';
      calls.push([url.pathname,url.searchParams.get('grant_type')]);
      if(revoked)return Response.json({message:'Session removed',code:'session_not_found'},{status:403});
      if(refresh)return Response.json({...session({},'rotated'),expires_in:120,token_type:'bearer',user:{id}});
      return Response.json({id});
    }}
  }).auth;
  expect((await store.verify(handle,auth()))?.id).toBe(id);
  revoked=true;
  expect(await store.verify(handle,auth())).toBeNull();
  expect(calls).toEqual([['/auth/v1/token','refresh_token'],['/auth/v1/user',null],['/auth/v1/token','refresh_token']]);
});

it('invalidates every local handle for a reset administrator',async()=>{
  const {store,token,auth}=fixture();
  const second=store.issue(session(),id);
  store.revokeUser(id);
  for(const handle of [token,second])expect(await store.verify(handle,auth)).toBeNull();
  expect(auth.refreshSession).not.toHaveBeenCalled();
});
