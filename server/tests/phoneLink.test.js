import {it,expect,vi} from 'vitest';
import express from 'express';
import request from 'supertest';
import {randomUUID,scryptSync} from 'node:crypto';
import router from '../src/routes/customer.routes.js';

const fixture=vi.hoisted(()=>({query:vi.fn(),send:vi.fn(),verify:vi.fn()}));
vi.mock('../src/store/postgres.js',async original=>({
  ...await original(),pool:fixture,transaction:fn=>fn(fixture)
}));
vi.mock('../src/routes/phoneOtp.js',async original=>({
  ...await original(),smsProvider:()=>fixture
}));

const app=express().use(express.json()).use('/customer',router);
const phone='9000000001';
const post=(path,body={})=>request(app).post('/customer/otp/'+path).set('X-MRCAS','shop').send({phone,...body});

it('requires both proofs, burns failed tickets and rejects a password reset during linking',async()=>{
  const password=randomUUID(),salt=randomUUID(),id=randomUUID(),subject=randomUUID();
  const hash=scryptSync(password,salt,64,{N:131072,r:8,p:1,maxmem:192*1024*1024}).toString('hex');
  let changed=false,linked=false;
  fixture.send.mockResolvedValue(true);
  fixture.verify.mockResolvedValue(subject);
  fixture.query.mockImplementation(async(sql,args)=>{
    if(sql.startsWith('SELECT id, EXISTS'))return {rows:[{id,linked}]};
    if(sql.startsWith('SELECT salt'))return {rows:[{salt,password_hash:hash}]};
    if(sql.includes('AND password_hash='))return {rows:!changed&&args[1]===hash?[{id}]:[]};
    if(sql.startsWith('SELECT shopper FROM bazaar.phone_identities'))return {rows:[]};
    if(sql.includes('WHERE email=$1 FOR UPDATE'))return {rows:[{id}]};
    if(sql.startsWith('INSERT INTO bazaar.phone_identities'))linked=true;
    return {rows:[]};
  });
  vi.useFakeTimers({toFake:['Date']});
  try{
    async function issue(){
      vi.setSystemTime(Date.now()+61000);
      await post('request').expect(200);
      const {body}=await post('verify',{code:'123456'}).expect(200);
      expect(Object.keys(body).sort()).toEqual(['step','ticket']);
      expect(body.step).toBe('link');
      return body.ticket;
    }
    const first=await issue();
    await post('complete',{ticket:first,password:'wrong'}).expect(400);
    await post('complete',{ticket:first,password}).expect(400);
    const second=await issue();
    await post('complete',{ticket:second,phone:'9000000002',password}).expect(400);
    changed=true;
    await post('complete',{ticket:await issue(),password}).expect(400);
    expect(linked).toBe(false);
    changed=false;
    const ticket=await issue();
    const res=await post('complete',{ticket,password}).expect(200);
    expect(linked).toBe(true);
    expect(res.body.user.id).toBe(id);
    expect(res.headers['set-cookie'][0]).toMatch(/HttpOnly.*SameSite=Lax/);
    for(const secret of [ticket,password,hash,subject,salt])expect(res.text).not.toContain(secret);
    await post('complete',{ticket,password}).expect(400);
  }finally{vi.useRealTimers()}
});

it('throttles repeated requests even when previous sends succeeded',async()=>{
  let status;
  for(let i=0;i<19;i++){
    status=(await post('request')).status;
    if(status===429)break;
  }
  expect(status).toBe(429);
});
