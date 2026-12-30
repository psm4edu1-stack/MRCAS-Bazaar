import {it,expect,vi} from 'vitest';
import {finishReset,requestReset,recoveryTarget,resetFields} from '../src/store/adminRecovery.js';
const origin='https://admin.example.invalid';
const fields={token_hash:'a'.repeat(64),password:'Synthetic fixture only'};
function fixture(){
  const user={id:'fixture',is_active:true,role:'super_admin'};
  const row={data:user};
  const db={from:()=>db,select:()=>db,eq:()=>db,single:async()=>row,maybeSingle:async()=>row};
  const sessions={revokeUser:vi.fn()};
  const auth={
    resetPasswordForEmail:vi.fn(),
    verifyOtp:vi.fn().mockResolvedValueOnce({data:{user,session:{user,access_token:'fixture'}}}).mockResolvedValue({error:{}}),
    getUser:vi.fn(async()=>({data:{user}})),
    updateUser:vi.fn(async()=>({data:{user}})),
    signOut:vi.fn(async()=>({}))
  };
  return {auth,sessions,db,row};
}
it('accepts only an approved exact HTTPS admin origin',()=>{
  expect(recoveryTarget(origin,[origin])).toBe(origin+'/reset-password');
  for(const url of [undefined,'http://localhost',origin+'/other',origin+'.other'])expect(recoveryTarget(url,[origin])).toBeNull();
});
it('requests email only for active admins',async()=>{
  const {auth,db,row}=fixture();
  for(const data of [null,{is_active:false,role:'super_admin'},{is_active:true,role:'shopper'}]){
    row.data=data;
    await requestReset(db,auth,'fixture@example.invalid',origin);
  }
  expect(auth.resetPasswordForEmail).not.toHaveBeenCalled();
  row.data={role:'marketing_admin',is_active:true};
  await requestReset(db,auth,'fixture@example.invalid',origin+'/reset-password');
  expect(auth.resetPasswordForEmail).toHaveBeenCalledWith('fixture@example.invalid',{redirectTo:origin+'/reset-password'});
});
it('rejects injected user IDs, weak passwords and malformed links',()=>{
  for(const extra of [{id:'other'},{password:'short'},{token_hash:'bad'}])
    expect(resetFields.safeParse({...fields,...extra}).success).toBe(false);
});
it('uses a single recovery token, revokes sessions, then rejects replay',async()=>{
  const {db,auth,sessions}=fixture();
  expect(await finishReset(db,auth,sessions,fields)).toBe(true);
  expect(auth.verifyOtp).toHaveBeenCalledWith({token_hash:fields.token_hash,type:'recovery'});
  expect(auth.signOut.mock.calls).toEqual([[{scope:'others'}],[{scope:'local'}]]);
  expect(sessions.revokeUser).toHaveBeenCalledWith('fixture');
  expect(await finishReset(db,auth,sessions,fields)).toBe(false);
  expect(auth.updateUser).toHaveBeenCalledTimes(1);
});
it('rejects deactivation, account mismatch and provider revocation failure',async()=>{
  for(const mode of ['inactive','identity','revocation']){
    const {db,auth,sessions,row}=fixture();
    if(mode==='inactive')row.data.is_active=false;
    if(mode==='identity')auth.getUser.mockResolvedValue({data:{user:{id:'other'}}});
    if(mode==='revocation')auth.signOut.mockResolvedValueOnce({error:{}});
    expect(await finishReset(db,auth,sessions,fields)).toBe(false);
    expect(auth.updateUser).not.toHaveBeenCalled();
    expect(auth.signOut).toHaveBeenLastCalledWith({scope:'local'});
  }
});

it('binds reset completion to the trusted origin and masks email lookup outcomes',async()=>{
  const {default:express}=await import('express');
  const {default:request}=await import('supertest');
  const {auth,db}=fixture();
  const {env}=await import('../src/config/env.js');
  vi.stubEnv('ADMIN_RECOVERY_ORIGIN',origin);
  vi.doMock('../src/config/env.js',()=>({env:{...env,isSupabaseConfigured:true,corsOrigins:[origin]}}));
  vi.doMock('../src/config/supabase.js',()=>({supabaseAdmin:db,supabasePublic:{},isolatedAdminAuth:()=>auth}));
  try{
    const app=express().use(express.json()).use((await import('../src/routes/auth.routes.js')).default);
    const send=()=>request(app).post('/forgot-password').send({email:'fixture@example.invalid'}).expect(200);
    const first=await send();
    auth.resetPasswordForEmail.mockResolvedValueOnce({error:{status:429}});
    expect((await send()).body).toEqual(first.body);
    const finish=site=>request(app).post('/reset-password').set('Origin',site).send(fields);
    await finish(origin+'.other').expect(400);
    expect(auth.verifyOtp).not.toHaveBeenCalled();
    await finish(origin).expect(200);
    await finish(origin).expect(400);
    expect(auth.updateUser).toHaveBeenCalledTimes(1);
  }finally{
    vi.unstubAllEnvs();
    vi.doUnmock('../src/config/env.js');
    vi.doUnmock('../src/config/supabase.js');
  }
});
