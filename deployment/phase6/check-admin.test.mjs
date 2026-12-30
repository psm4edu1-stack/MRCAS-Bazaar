import {test} from 'node:test';
import assert from 'node:assert/strict';
import {checkRevocation} from './check-admin.mjs';
for (const role of ['super_admin','cdft_admin','viscom_admin','marketing_admin','accounts_admin']) {
  test('synthetic two-instance revocation '+role,async()=>{
    const sessions=new Set();
    let restarted=false;
    const request=async(url,{headers})=>{
      if(url.endsWith('/login')){
        const token='fixture'+sessions.size;
        sessions.add(token);
        return Response.json({admin:{role},authMode:'supabase',token});
      }
      const id=headers.Authorization.slice(7);
      if(!sessions.has(id))return new Response(null,{status:401});
      if(url.endsWith('/logout'))sessions.delete(id);
      return Response.json({admin:{role},authMode:'supabase'});
    };
    const result=await checkRevocation({role,a:'https://a.invalid',b:'https://b.invalid',
      request,restart:async()=>{restarted=true}});
    assert.equal(result.afterRestart,401);
    assert(restarted && !sessions.size);
  });
}
