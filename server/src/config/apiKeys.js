// Validate key placement, never authenticate a user by decoding an API key.
export function apiKey(value,role,legacy=false){
  const pattern=role==='anon'?/^sb_publishable_[\w-]{16,}$/:/^sb_secret_[\w-]{16,}$/;
  if(typeof value==='string' && pattern.test(value))return value;
  if(legacy && typeof value==='string' && /^[\w-]+\.[\w-]+\.[\w-]+$/.test(value)){
    try{
      const claims=JSON.parse(Buffer.from(value.split('.')[1],'base64url'));
      if(claims.role===role && !claims.sub)return value;
    }catch{}
  }
  throw Error('Invalid Supabase API key configuration.');
}

export function resolveKeys(config){
  const pub=config.SUPABASE_PUBLISHABLE_KEY;
  const secret=config.SUPABASE_SECRET_KEY;
  const modern=Boolean(pub||secret);
  if(modern && (config.SUPABASE_ANON_KEY||config.SUPABASE_SERVICE_ROLE_KEY))
    throw Error('Configure one Supabase key pair only.');
  return {
    SUPABASE_PUBLISHABLE_KEY:apiKey(modern?pub:config.SUPABASE_ANON_KEY,'anon',!modern),
    SUPABASE_SECRET_KEY:apiKey(modern?secret:config.SUPABASE_SERVICE_ROLE_KEY,'service_role',!modern)
  };
}

// supabase-js may supply its API key as a fallback bearer. Preserve genuine user tokens.
export function apiTransport(key,send=globalThis.fetch){
  return (input,init={})=>{
    const headers=new Headers(init.headers??input?.headers);
    if(key.startsWith('sb_') && headers.get('authorization')==='Bearer '+key){
      headers.delete('authorization');
      headers.set('apikey',key);
    }
    return send(input,{...init,headers});
  };
}
