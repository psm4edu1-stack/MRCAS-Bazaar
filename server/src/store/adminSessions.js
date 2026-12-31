import { createHash, randomBytes } from 'node:crypto';
import { z } from 'zod';

// One instance only. No provider credentials in the browser. A restart signs everyone out.
const digest = value => createHash('sha256').update(value).digest('hex');
const claims = z.object({
  sub:z.string().uuid(), session_id:z.string().uuid(), exp:z.number().int().positive(),
  role:z.literal('authenticated'), aud:z.literal('authenticated'),
});

function identity(session, id) {
  // Only accept tokens returned directly by the configured Auth server.
  const parts=session.access_token.split('.');
  if(parts.length!==3 || !session.refresh_token) throw Error('Invalid session');
  const parsed=claims.parse(JSON.parse(Buffer.from(parts[1],'base64url')));
  if(parsed.sub!==id || parsed.exp*1000<=Date.now() || parsed.session_id==='00000000-0000-0000-0000-000000000000')
    throw Error('Invalid session');
  return parsed;
}

export function sessionStore() {
  const sessions=new Map();
  function remove(key,entry){
    if(sessions.get(key)===entry) sessions.delete(key);
    clearTimeout(entry.timer);
    entry.refresh=null;
  }
  function issue(session,id,version){
    const {session_id,exp}=identity(session,id);
    if(sessions.size>=256) throw Error('Session capacity');
    const token=randomBytes(32).toString('hex');
    const key=digest(token);
    const expires=Math.min(exp*1000,Date.now()+3600000);
    const entry={id,version,sid:session_id,expires,refresh:session.refresh_token,tail:Promise.resolve()};
    entry.timer=setTimeout(()=>remove(key,entry),expires-Date.now()).unref();
    sessions.set(key,entry);
    return token;
  }
  async function verify(token,auth){
    if(!/^[a-f0-9]{64}$/.test(token))return null;
    const key=digest(token);
    const entry=sessions.get(key);
    if(!entry)return null;
    // Serialize single-use refresh tokens. Never reuse a previous positive result.
    const valid=()=>sessions.get(key)===entry && entry.expires>Date.now();
    const check=entry.tail.then(async()=>{
      if(!valid())return null;
      try {
        const {data,error}=await auth.refreshSession({refresh_token:entry.refresh});
        if(error || !valid())throw Error();
        const session=data.session;
        const fresh=identity(session,entry.id);
        if(fresh.session_id!==entry.sid)throw Error();
        entry.refresh=session.refresh_token;
        const verified=await auth.getUser(session.access_token);
        if(verified.error || verified.data?.user?.id!==entry.id || !valid() || fresh.exp*1000<=Date.now())throw Error();
        return {id:entry.id,version:entry.version,access:session.access_token,valid,revoke:()=>remove(key,entry)};
      }catch{remove(key,entry);return null}
    });
    entry.tail=check.then(()=>undefined);
    return check;
  }
  function revokeUser(id){
    for(const [key,entry] of sessions)if(entry.id===id)remove(key,entry);
  }
  return {issue,verify,revokeUser};
}
export const adminSessions=sessionStore();
