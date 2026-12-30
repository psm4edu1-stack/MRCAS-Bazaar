// No CLI or embedded host. Inject an approved two-instance test harness after authorization.
export async function checkRevocation({a,b,role,email,password,restart,request=fetch}) {
  if (!['super_admin','cdft_admin','viscom_admin','marketing_admin','accounts_admin'].includes(role) ||
      ![a,b].every(origin=>new URL(origin).protocol==='https:' && new URL(origin).origin===origin) ||
      a===b || typeof restart!=='function') throw Error('Two approved HTTPS instances and restart callback required');
  const call=async(origin,path,token,expected)=>{
    const login=path==='login';
    const response=await request(origin+'/api/v1/admin/auth/'+path,{
      redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000),
      method:path==='me'?'GET':'POST',
      headers:login?{'Content-Type':'application/json'}:{Authorization:'Bearer '+token},
      body:login?JSON.stringify({email,password,rememberMe:false}):undefined
    });
    if(response.status!==expected)throw Error(path+' unexpected HTTP '+response.status);
    if(expected===200 && path!=='logout'){
      const body=await response.json();
      if(body.authMode!=='supabase'||body.admin?.role!==role || (login&&!body.token))
        throw Error('Unexpected auth mode or role');
      return body.token;
    }
  };
  let first,other,removed=false;
  try{
    first=await call(a,'login',null,200);
    other=await call(b,'login',null,200);
    if(first===other)throw Error('Independent sessions required');
    await call(b,'me',first,200);
    await call(a,'logout',first,200);
    removed=true;
    await call(b,'me',first,401);
    await call(a,'me',other,200);
    await restart();
    await call(a,'me',first,401);
    await call(b,'me',other,200);
  }finally{
    try{if(first&&!removed)await call(a,'logout',first,200)}
    finally{if(other)await call(b,'logout',other,200)}
  }
  return {role,replay:401,afterRestart:401};
}
