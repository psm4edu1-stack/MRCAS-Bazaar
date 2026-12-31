import {createClient} from '@supabase/supabase-js';
import {randomBytes,randomUUID} from 'node:crypto';
import {mobileKey} from '../store/shopperIdentity.js';
import {apiTransport} from '../config/apiKeys.js';

export function mobile(value) {
  if(typeof value!=='string'||value.length>18)return null;
  const digits=value.trim().replace(/^\+91/,'').replace(/[ -]/g,'');
  return /^[6-9]\d{9}$/.test(digits)?digits:null;
}

// Use a separate customer Auth project. Never exchange administrator credentials.
export function smsProvider(env) {
  const {CUSTOMER_OTP_ENABLED:enabled,CUSTOMER_OTP_URL:url,CUSTOMER_OTP_PUBLISHABLE_KEY:key}=process.env;
  if(enabled!=='true'||!/^https:\/\/[a-z0-9]{20}\.supabase\.co$/.test(url)||
      url===env.SUPABASE_URL||!/^sb_publishable_[\w-]{20,}$/.test(key))return null;
  const auth=()=>createClient(url,key,{auth:{persistSession:false,autoRefreshToken:false,detectSessionInUrl:false},
    global:{fetch:apiTransport(key,(input,init)=>fetch(input,{...init,signal:AbortSignal.timeout(8000),redirect:'error'}))}}).auth;
  return {
    async send(phone){
      const {error}=await auth().signInWithOtp({phone,options:{shouldCreateUser:true,channel:'sms'}});
      return !error;
    },
    async verify(phone,token){
      const client=auth();
      const {error,data}=await client.verifyOtp({phone,token,type:'sms'});
      if(error||!data.session)return null;
      await client.signOut({scope:'local'});
      const user=data.user;
      return user?.phone_confirmed_at && user.phone?.replace(/^\+/,'')===phone.slice(1)?user.id:null;
    }
  };
}

// Single process only. Provider-side expiry and throttling remain mandatory.
export function challenges(provider,now=Date.now) {
  const pending=new Map();
  return {
    async request(phone) {
      const time=now();
      for(const [key,v] of pending)if(v.expires<=time)pending.delete(key);
      const old=pending.get(phone);
      if(pending.size>=2000||old?.busy||old?.sent+60000>time)return false;
      const item={sent:time,expires:time+300000,left:5,busy:true};
      pending.set(phone,item);
      try {item.ready=await provider.send('+91'+phone);return item.ready}
      finally {item.busy=false}
    },
    async verify(phone,token) {
      const item=pending.get(phone);
      if(!item?.ready||item.busy||item.expires<=now()||item.left<=0||!/^\d{6}$/.test(token))return null;
      item.left--;
      item.busy=true;
      try {
        const id=await provider.verify('+91'+phone,token);
        if(!id||item.expires<=now()||pending.get(phone)!==item)return null;
        pending.delete(phone);
        return id;
      } finally {item.busy=false}
    }
  };
}

export async function bindPhone(c,phone,subject,proof,name) {
  const email=mobileKey(phone);
  const existing=(await c.query('SELECT shopper FROM bazaar.phone_identities WHERE phone=$1 AND subject=$2',[phone,subject])).rows[0];
  if(existing)return {id:existing.shopper,email};
  const prior=(await c.query('SELECT id FROM bazaar.shoppers WHERE email=$1 FOR UPDATE',[email])).rows[0];
  if(prior&&prior.id!==proof)return null;
  const id=prior?.id||randomUUID();
  if(!prior){
    await c.query('INSERT INTO bazaar.shoppers(id,email,salt,password_hash) VALUES($1,$2,$3,$4)',
      [id,email,randomBytes(24).toString('hex'),randomBytes(64).toString('hex')]);
    await c.query('INSERT INTO bazaar.shopper_profiles(shopper,name,phone) VALUES($1,$2,$3)',[id,name,phone]);
  }
  await c.query('INSERT INTO bazaar.phone_identities(shopper,subject,phone) VALUES($1,$2,$3)',[id,subject,phone]);
  return {id,email};
}
