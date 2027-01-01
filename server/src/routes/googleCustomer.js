import {randomBytes, randomUUID, createHash, timingSafeEqual} from 'node:crypto';
import {pool, transaction} from '../store/postgres.js';
import {env} from '../config/env.js';

const origin='https://mrcasbazaar.com';
const redirect_uri=origin+'/api/v1/customer/google/callback';
const random=()=>randomBytes(32).toString('base64url');
const challenge=value=>createHash('sha256').update(value).digest('base64url');
const ttl=300000;
const pending=new Map();
const config=()=>process.env;
export function googleEnabled(){
  const e=config();
  return Boolean(pool && e.CUSTOMER_GOOGLE_ENABLED==='true' && e.GOOGLE_CLIENT_ID &&
    e.GOOGLE_CLIENT_SECRET && (!env.isProduction || (e.BAZAAR_SITE==='client' && env.corsOrigins.includes(origin))));
}

// Browser proof is separate from URL state. A restart invalidates unfinished flows.
function issue(res,flags,record){
  const now=Date.now();
  for(const [key,value] of pending)if(value.until<=now)pending.delete(key);
  if(pending.size>=2000)throw Error();
  const secret=random();
  pending.set(challenge(secret),{...record,until:now+ttl});
  res.cookie('__Host-google',secret,{...flags,secure:true,maxAge:ttl});
}
function consume(req,res,flags){
  const secret=req.headers.cookie?.split(/;\s*/).find(v=>v.startsWith('__Host-google='))?.split('=')[1];
  if(!secret)return;
  const key=challenge(secret), flow=pending.get(key);
  pending.delete(key);
  res.clearCookie('__Host-google',{...flags,secure:true});
  if(flow?.until>Date.now())return flow;
}

async function googleUser(code,verifier){
  const {GOOGLE_CLIENT_ID:client_id,GOOGLE_CLIENT_SECRET:client_secret}=config();
  const options={redirect:'error',signal:AbortSignal.timeout(10000)};
  const token=await fetch('https://oauth2.googleapis.com/token',{...options,method:'POST',
    body:new URLSearchParams({client_id,client_secret,code,redirect_uri,code_verifier:verifier,grant_type:'authorization_code'})});
  if(!token.ok)throw Error();
  const {access_token,token_type}=await token.json();
  if(!access_token||token_type!=='Bearer')throw Error();
  const result=await fetch('https://openidconnect.googleapis.com/v1/userinfo',{
    ...options,headers:{Authorization:'Bearer '+access_token}});
  if(!result.ok)throw Error();
  const user=await result.json();
  if(typeof user.sub!=='string'||!user.sub||user.email_verified!==true||typeof user.email!=='string')throw Error();
  return user;
}

export function installGoogle(router,{limit,closed,cookie,flags,digest,lifetime,hashPassword}){
  const failed=res=>res.status(400).json({message:'Unable to continue. Please try again.'});
  const permitted=req=>googleEnabled()&&req.get('Origin')===origin;
  router.post('/google/start',limit,async(req,res)=>{
    const {mode,password}=req.body||{};
    if(!permitted(req)||!['login','link','recover'].includes(mode))return failed(res);
    try{
      let proof;
      if(mode==='link'){
        if(!req.shopper||typeof password!=='string'||password.length>128)return failed(res);
        const {rows:[row]}=await pool.query('SELECT salt,password_hash FROM bazaar.shoppers WHERE id=$1',[req.shopper.id]);
        const hash=await hashPassword(password,row.salt);
        if(!timingSafeEqual(hash,Buffer.from(row.password_hash,'hex')))return failed(res);
        proof=row.password_hash;
      }
      const state=random(),verifier=random();
      issue(res,flags,{state,verifier,mode,proof,id:req.shopper?.id,session:req.sessionDigest});
      const params=new URLSearchParams({client_id:config().GOOGLE_CLIENT_ID,redirect_uri,response_type:'code',
        scope:'openid email profile',prompt:'select_account',state,code_challenge:challenge(verifier),code_challenge_method:'S256'});
      res.json({url:'https://accounts.google.com/o/oauth2/v2/auth?'+params});
    }catch{return failed(res)}
  });

  router.get('/google/callback',limit,async(req,res)=>{
    res.set('Referrer-Policy','no-referrer');
    const flow=consume(req,res,flags);
    try{
      if(!googleEnabled()||!flow?.state||flow.state!==req.query.state||typeof req.query.code!=='string'||
          flow.session!==req.sessionDigest||flow.id!==req.shopper?.id)throw Error();
      const {sub,name,email}=await googleUser(req.query.code,flow.verifier);
      const token=random();
      const account=await transaction(async c=>{
        const {rows:[linked]}=await c.query('SELECT id,email,password_hash FROM bazaar.google_identities JOIN bazaar.shoppers ON shopper=id WHERE subject=$1',[sub]);
        if(flow.mode==='recover')return linked;
        let id=linked?.id;
        if(flow.mode==='link'){
          const locked=await c.query('SELECT id FROM bazaar.shoppers WHERE id=$1 AND password_hash=$2 FOR UPDATE',[flow.id,flow.proof]);
          const live=await c.query('SELECT shopper FROM bazaar.sessions WHERE digest=$1 AND shopper=$2 AND expires>$3 FOR UPDATE',[flow.session,flow.id,Date.now()]);
          if(linked||!locked.rows.length||!live.rows.length)throw Error();
          id=flow.id;
        }else if(!linked){
          if(closed()||flow.id)throw Error();
          // Never claim a legacy email account. Require explicit password-based linking.
          if((await c.query('SELECT id FROM bazaar.shoppers WHERE email=$1',[email.toLowerCase()])).rows.length)throw Error();
          id=randomUUID();
          await c.query('INSERT INTO bazaar.shoppers VALUES($1,$2,$3,$4)',
            [id,id+'@google.mrcas.invalid',random(),randomBytes(64).toString('hex')]);
          await c.query('INSERT INTO bazaar.shopper_profiles(shopper,name,phone) VALUES($1,$2,$3)',
            [id,String(name||'Customer').slice(0,100),'']);
        }
        if(!linked)await c.query('INSERT INTO bazaar.google_identities(subject,shopper) VALUES($1,$2)',[sub,id]);
        await c.query('DELETE FROM bazaar.sessions WHERE digest=$1 OR expires<=$2',[flow.session||'',Date.now()]);
        await c.query('INSERT INTO bazaar.sessions VALUES($1,$2,$3)',[digest(token),id,Date.now()+lifetime]);
        return {id};
      });
      if(flow.mode==='recover'){
        if(!account||account.email.endsWith('@google.mrcas.invalid'))throw Error();
        issue(res,flags,{reset:account.id,proof:account.password_hash});
        return res.redirect(303,'/reset-password?google=1');
      }
      res.cookie(cookie,token,{...flags,maxAge:lifetime}).redirect(303,'/account');
    }catch{
      const page=flow?.mode==='recover'?'/forgot-password':flow?.mode==='link'?'/account':'/login';
      res.redirect(303,page+'?google=failed');
    }
  });

  router.post('/google/reset',limit,async(req,res)=>{
    if(!permitted(req))return failed(res);
    const flow=consume(req,res,flags);
    const {password,confirmation}=req.body||{};
    if(!flow?.reset||typeof password!=='string'||password.length<12||password.length>128||password!==confirmation)return failed(res);
    try{
      const salt=random(),hash=await hashPassword(password,salt);
      await transaction(async c=>{
        const changed=await c.query('UPDATE bazaar.shoppers SET salt=$1,password_hash=$2 WHERE id=$3 AND password_hash=$4 RETURNING id',
          [salt,hash.toString('hex'),flow.reset,flow.proof]);
        if(!changed.rows.length)throw Error();
        await c.query('DELETE FROM bazaar.sessions WHERE shopper=$1',[flow.reset]);
        await c.query('DELETE FROM bazaar.password_resets WHERE shopper=$1',[flow.reset]);
      });
      res.json({message:'Password updated. Sign in again.'});
    }catch{return failed(res)}
  });
}
