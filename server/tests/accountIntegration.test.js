import {serviceAddress} from './serviceAddressFixture.js';
import {it,expect} from 'vitest';
import request from 'supertest';
import {randomUUID} from 'node:crypto';
import app from '../src/app.js';
import {seedDemoFixture} from './demoFixture.js';
import {getDemoStore} from '../src/store/demoStore.js';
import {services,market} from '../src/store/market.js';
import {signDemoToken} from '../src/utils/demoToken.js';

it('keeps orders, appointments and designs scoped to the signed-in shopper',async()=>{
  seedDemoFixture();
  const store=getDemoStore();
  const a=request.agent(app), b=request.agent(app);
  const root='/api/v1/customer/';
  const send=(who,path,data,method='post')=>who[method](root+path).set('X-MRCAS','shop').send(data);
  const history=async who=>(await who.get(root+'history').expect(200)).body;
  const admin=signDemoToken(store.adminUsers.find(u=>u.role==='super_admin'));
  const patch=(path,data)=>request(app).patch('/api/v1/admin/'+path).set('Authorization','Bearer '+admin).send(data);
  await a.get(root+'history').expect(401);
  const account={email:'fixture-a@example.invalid',password:randomUUID()};
  await send(a,'register',{...account,password:'short'}).expect(400);
  const registration=await send(a,'register',account).expect(200);
  expect(registration.headers['set-cookie'][0]).toMatch(/HttpOnly.*SameSite=Lax/i);
  expect(JSON.stringify(registration.body)).not.toContain(account.password);
  await send(b,'register',account).expect(409);
  await send(b,'register',{email:'fixture-b@example.invalid',password:randomUUID()}).expect(200);
  const owner=registration.body.user.id;
  await send(a,'profile',{name:'Fixture A',phone:'9000000000'}).expect(200);
  await send(b,'profile',{name:'Fixture B',phone:'9000000001',id:owner}).expect(400);
  expect((await a.get(root+'session')).body.user.name).toBe('Fixture A');
  expect((await b.get(root+'session')).body.user.name).toBeUndefined();
  store.orders[0].shopperId=owner;
  expect((await history(a)).orders[0].orderNumber).toBe(store.orders[0].orderNumber);
  expect((await history(a)).orders[0]).not.toHaveProperty('phone');
  expect((await b.get(root+'history?shopperId='+owner)).body.orders).toHaveLength(0);
  for(const path of ['orders','bookings','custom-requests','products','makers']){
    await a.get('/api/v1/admin/'+path).expect(401);
  }
  const design={id:randomUUID(),customerName:'Fixture A',whatsappNumber:'9000000000',
    categoryLabel:store.categories.find(c=>c.isActive && c.slug==='accessories')?.name || store.categories[0].name,
    details:'Sample design for testing',quantity:2,budget:400,neededBy:'2099-11-15'};
  for(const bad of [{budget:-1},{quantity:1.5},{neededBy:'2001-01-01'},{referenceImageData:'disallowed'},{shopperId:owner}]){
    await send(a,'custom-requests',{...design,...bad}).expect(400);
  }
  await send(a,'custom-requests',design).expect(201);
  await send(a,'custom-requests',design).expect(200);
  await send(a,'custom-requests',{...design,id:randomUUID()}).expect(409);
  await send(b,'custom-requests',design).expect(409);
  await b.patch('/api/v1/admin/custom-requests/'+design.id).send({status:'Quoted'}).expect(401);
  await patch('custom-requests/'+design.id,{status:'Delivered'}).expect(409);
  await patch('custom-requests/'+design.id,{status:'Quoted',quotedPrice:400}).expect(200);
  expect((await history(a)).customRequests).toMatchObject([{status:'Quoted',quotedPrice:400}]);
  expect((await history(b)).customRequests).toEqual([]);
  const service=services()[0];
  const booking={id:randomUUID(),serviceAddress,serviceId:service.id,customerName:'Fixture A',
    phone:'9000000000',eventDate:'2099-11-01',timeSlot:'10:00',notes:''};
  await send(a,'bookings',{...booking,eventDate:'2000-02-01'}).expect(400);
  await send(a,'bookings',booking).expect(201);
  await send(b,'bookings',{...booking,id:randomUUID(),phone:'9000000001'}).expect(409);
  const path='bookings/'+booking.id;
  const edit={eventDate:'2099-11-02',timeSlot:'11:00',notes:'Updated'};
  await send(b,path,edit,'patch').expect(404);
  await send(b,path,{status:'Cancelled'},'patch').expect(404);
  await send(a,path,{status:'Confirmed'},'patch').expect(400);
  await send(a,path,{...edit,timeSlot:'26:00'},'patch').expect(400);
  await send(a,path,edit,'patch').expect(200);
  expect((await history(a)).bookings[0]).toMatchObject({notes:'Updated',serviceAddress});
  await send(a,path,{status:'Cancelled'},'patch').expect(200);
  await send(a,path,edit,'patch').expect(409);
  const second={...booking,id:randomUUID()};
  await send(a,'bookings',second).expect(201);
  await patch('bookings/'+second.id,{status:'Completed'}).expect(409);
  await patch('bookings/'+second.id,{status:'Confirmed'}).expect(200);
  await send(a,'bookings/'+second.id,edit,'patch').expect(409);
  expect((await history(b)).bookings).toEqual([]);
  expect((await history(a)).bookings[0].status).toBe('Confirmed');
  expect(market().prepare('SELECT count(*) n FROM design_requests').get().n).toBe(1);
  await send(a,'logout',{}).expect(200);
  await a.get(root+'history').expect(401);
  await send(a,'login',account).expect(200);
  expect((await history(a)).customRequests).toHaveLength(1);
},30000);
