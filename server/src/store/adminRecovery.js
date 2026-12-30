import {z} from 'zod';
import {ROLE_META} from '../config/roles.js';

export function recoveryTarget(origin,allowed){
  try{
    const url=new URL(origin);
    if(url.protocol==='https:' && url.origin===origin && allowed.includes(origin))
      return origin+'/reset-password';
  }catch{}
  return null;
}

const active=row=>row?.is_active===true && Object.hasOwn(ROLE_META,row.role);

export async function requestReset(db,auth,email,redirectTo){
  const {data,error}=await db.from('admin_users').select('id,role,is_active').eq('email',email).maybeSingle();
  if(!error && active(data))await auth.resetPasswordForEmail(email,{redirectTo});
}

export const resetFields=z.object({
  token_hash:z.string().regex(/^[a-zA-Z0-9_-]{32,256}$/),
  password:z.string().min(12).max(128).refine(v=>v.trim().length>=12)
}).strict();

export async function finishReset(db,auth,sessions,{token_hash,password}){
  const {data,error}=await auth.verifyOtp({token_hash,type:'recovery'});
  const id=data?.user?.id;
  if(error || !id || !data.session?.access_token || data.session.user?.id!==id)return false;
  try{
    const row=await db.from('admin_users').select('id,role,is_active').eq('id',id).single();
    if(row.error || row.data?.id!==id || !active(row.data))return false;
    const verified=await auth.getUser(data.session.access_token);
    if(verified.error || verified.data?.user?.id!==id)return false;
    const revoked=await auth.signOut({scope:'others'});
    if(revoked.error)return false;
    sessions.revokeUser(id);
    const update=await auth.updateUser({password});
    if(update.error || update.data?.user?.id!==id)return false;
    sessions.revokeUser(id);
    return true;
  }finally{
    const result=await auth.signOut({scope:'local'});
    if(result.error)throw Error('Recovery session not closed');
  }
}
