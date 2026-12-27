import { it, expect, vi } from 'vitest';
import request from 'supertest';
import { randomUUID } from 'node:crypto';
import app from '../src/app.js';
import { market } from '../src/store/market.js';
import { customerIdentity } from '../src/store/customerIdentity.js';

it('requires ownership proof, rejects duplicate email and expired cookies',async()=>{
  const agent=request.agent(app);
  const input={email:randomUUID()+'@example.invalid',password:randomUUID()};
  const send=(path,body)=>agent.post('/api/v1/customer/'+path).set('X-MRCAS','shop').send(body);
  await send('register',input).expect(200);
  await send('register',{...input,email:input.email.toUpperCase()}).expect(409);
  await send('logout',{}).expect(200);
  await send('login',{...input,password:randomUUID()}).expect(401);
  await send('login',input).expect(200);
  market().prepare('UPDATE sessions SET expires=0 WHERE shopper=(SELECT id FROM shoppers WHERE email=?)').run(input.email);
  await send('wishlist',{productId:'x'}).expect(401);
  await request(app).get('/api/v1/admin/products').set('Authorization','Bearer invalid').expect(401);
  await send('login',{email:"' OR 1=1",password:randomUUID()}).expect(400);
},30000);

it('only accepts a server-verified confirmed Auth identity',async()=>{
  const auth={getUser:vi.fn()};
  const client=customerIdentity(auth,'https://example.invalid/auth/callback');
  const user={id:randomUUID(),email:'Test@example.invalid'};
  auth.getUser.mockResolvedValueOnce({error:{status:401}}).mockResolvedValueOnce({data:{user}})
    .mockResolvedValueOnce({data:{user:{...user,email_confirmed_at:'2026-01-01'}}});
  expect(await client.verifiedUser('expired')).toBeNull();
  expect(await client.verifiedUser('unverified')).toBeNull();
  expect(await client.verifiedUser('confirmed')).toEqual({...user,email:'test@example.invalid'});
});

it('uses a fixed HTTPS recovery callback and keeps account existence private without mail',async()=>{
  const auth={resetPasswordForEmail:vi.fn().mockResolvedValue({error:{status:400}})};
  const redirect='https://example.invalid/auth/callback';
  expect(()=>customerIdentity(auth,'http://example.invalid/auth/callback')).toThrow();
  const reply=await customerIdentity(auth,redirect).recover('qa@example.invalid');
  expect(auth.resetPasswordForEmail).toHaveBeenCalledWith('qa@example.invalid',{redirectTo:redirect});
  expect(reply).toEqual({accepted:true});
});
