import {it,expect,vi,afterEach} from 'vitest';
import request from 'supertest';
import {seedDemoFixture} from './demoFixture.js';
import {getDemoStore} from '../src/store/demoStore.js';
import {signDemoToken} from '../src/utils/demoToken.js';

const query=vi.hoisted(()=>vi.fn());
vi.mock('../src/store/postgres.js',async original=>({...await original(),pool:{query}}));
seedDemoFixture();
const app=(await import('../src/app.js')).default;
const admin='/api/v1/admin/reviews';
const publicPath='/api/v1/reviews';
const user='/api/v1/customer/reviews';
const auth=(req,role)=>req.set('Authorization','Bearer '+signDemoToken(getDemoStore().adminUsers.find(u=>u.role===role)));
afterEach(()=>{vi.unstubAllEnvs();query.mockReset()});

it('closes legacy anonymous reviews and protects customer mutations',async()=>{
  vi.stubEnv('PRODUCT_REVIEWS_ENABLED','true');
  vi.stubEnv('DISABLE_SUBMISSIONS','false');
  await request(app).post(publicPath).send({}).expect(403);
  await request(app).post(user).send({}).expect(403);
  await request(app).post(user).set('X-MRCAS','shop').send({}).expect(401);
  await request(app).get(user).expect(401);
  expect(query).not.toHaveBeenCalled();
});
it('rejects unauthenticated, non-moderator, disabled and forged decisions',async()=>{
  vi.stubEnv('PRODUCT_REVIEWS_ENABLED','true');
  await request(app).get(admin).expect(401);
  await auth(request(app).get(admin),'accounts_admin').expect(403);
  const patch=()=>auth(request(app).patch(admin+'/11111111-1111-4111-8111-111111111111'),'marketing_admin');
  const choice={version:1,status:'published',reason:'Relevant feedback'};
  vi.stubEnv('DISABLE_SUBMISSIONS','true');
  await patch().send(choice).expect(503);
  vi.stubEnv('DISABLE_SUBMISSIONS','false');
  await patch().send({...choice,rating:5}).expect(400);
  await patch().send({...choice,body:'Replacement'}).expect(400);
  expect(query).not.toHaveBeenCalled();
  query.mockResolvedValueOnce({rows:[{ok:true}]});
  await patch().send(choice).expect(200);
  expect(query).toHaveBeenCalledTimes(1);
});
it('paginates published ratings using parameterized queries only',async()=>{
  vi.stubEnv('PRODUCT_REVIEWS_ENABLED','true');
  await request(app).get(publicPath).query({id:'p',sort:'invalid'}).expect(400);
  query.mockResolvedValueOnce({rows:[{rating:1,n:11}]}).mockResolvedValueOnce({rows:[{rating:1,body:'',updated:'2026-12-31'}]});
  const res=await request(app).get(publicPath).query({id:'p',sort:'lowest',stars:1,page:1}).expect(200);
  expect(res.body.counts).toEqual([11,0,0,0,0]);
  expect(query.mock.calls[1][1]).toEqual(['p',1,10]);
  expect(query.mock.calls[1][0]).toContain('FROM bazaar.published_reviews');
});
