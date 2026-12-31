import {serviceAddress} from './serviceAddressFixture.js';
import {it,expect,vi} from 'vitest';
import request from 'supertest';
import {randomUUID} from 'node:crypto';
import app from '../src/app.js';
import {services,market} from '../src/store/market.js';

vi.mock('../src/store/catalogue.js',async original=>({...await original(),
  catalogue:async()=>({products:[{id:'one',type:'ready',status:'active',stockQty:2}]})}));
const base='/api/v1/customer/';
const post=(agent,path,data={},method='post')=>agent[method](base+path).set('X-MRCAS','shop').send(data);
const session=async agent=>(await agent.get(base+'session').expect(200)).body;

it('protects mutations and isolates persistent cart, wishlist and bookings',async()=>{
  const a=request.agent(app),b=request.agent(app);
  const product={productId:'one'};
  const account={email:'one@example.invalid',password:randomUUID()};
  await a.post(base+'register').send(account).expect(403);
  for(const path of ['cart','wishlist','quantity'])await post(a,path,product).expect(401);
  await post(a,'bookings',{}).expect(401);
  await post(a,'register',account).expect(200);
  expect(market().prepare('SELECT password_hash FROM shoppers').get().password_hash).not.toBe(account.password);
  await post(a,'profile',{name:'QA Customer',phone:'9000000000'}).expect(200);
  expect((await session(a)).user.name).toBe('QA Customer');
  await post(a,'cart',product).expect(200);
  const {cartKey}=(await session(a)).cart[0];
  await post(a,'quantity',{cartKey,qty:3}).expect(409);
  await post(a,'quantity',{cartKey,qty:2}).expect(200);
  await post(a,'wishlist',product).expect(200);
  const booking={id:randomUUID(),serviceId:services()[0].id,eventDate:'2099-01-01',timeSlot:'11:00',
    serviceAddress,customerName:'Test User',phone:'9000000000',notes:''};
  for(const invalid of [undefined,{...serviceAddress,city:' '},{...serviceAddress,pin:'123'},{...serviceAddress,state:'invalid'}])
    await post(a,'bookings',{...booking,serviceAddress:invalid}).expect(400);
  await post(a,'bookings',{...booking,phone:'x'}).expect(400);
  await post(a,'bookings',booking).expect(201);
  await post(a,'bookings',booking).expect(200);
  await post(a,'bookings',{...booking,serviceAddress:{...serviceAddress,house:'99'}}).expect(409);
  await post(a,'bookings',{...booking,id:randomUUID()}).expect(409);
  await post(a,'bookings',{...booking,id:randomUUID(),phone:'9000000001'}).expect(409);
  await post(b,'register',{...account,email:'two@example.invalid'}).expect(200);
  expect((await session(b)).user.name).toBeUndefined();
  await post(b,'bookings',booking).expect(409);
  await post(b,'move',product).expect(409);
  await post(b,'wishlist',product).expect(200);
  await post(b,'move',product).expect(200);
  expect(await session(b)).toMatchObject({wishlist:[],cart:[{qty:1}]});
  await post(b,'cart',{},'delete').expect(200);
  await post(b,'cart/'+cartKey,{},'delete').expect(200);
  await post(b,'quantity',{cartKey,qty:1}).expect(404);
  expect(await session(b)).toMatchObject({cart:[],wishlist:[],bookings:[]});
  await post(a,'logout').expect(200);
  expect((await session(a)).user).toBeNull();
  await post(a,'login',{...account,password:randomUUID()}).expect(401);
  await post(a,'login',account).expect(200);
  expect(await session(a)).toMatchObject({cart:[{qty:2}],wishlist:['one'],bookings:[{status:'Pending'}]});
  await post(a,'cart/'+cartKey,{},'delete').expect(200);
  await post(a,'wishlist/one',{},'delete').expect(200);
  expect(await session(a)).toMatchObject({cart:[],wishlist:[]});
},30000);

it('keeps the mobile credential namespace private and disallows email impersonation',async()=>{
  const a=request.agent(app);
  const password=randomUUID(),phone='9876543211';
  const reserved={email:'phone.'+phone+'@MOBILE.MRCAS.INVALID',password};
  await post(a,'register',reserved).expect(400);
  const created=await post(a,'register',{fullName:'Demo Shopper',phone,password,confirmPassword:password,consent:true}).expect(200);
  expect(created.body.user).not.toHaveProperty('email');
  expect((await session(a)).user.phone).toBe(phone);
  await post(a,'logout',{}).expect(200);
  await post(a,'login',reserved).expect(400);
  await post(a,'login',{phone,password}).expect(200);
});
