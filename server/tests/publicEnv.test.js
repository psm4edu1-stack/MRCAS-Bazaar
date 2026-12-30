import {it,expect} from 'vitest';
import {publicEnvGuard} from '../../publicEnvGuard.mjs';

it('permits blank college settings and only same-origin static QR paths',()=>{
  const validate=env=>()=>publicEnvGuard.configResolved({env,command:'build',mode:'production'});
  expect(validate({VITE_UPI_ID:'',VITE_UPI_QR_PATH:'',VITE_WHATSAPP_NUMBER:''})).not.toThrow();
  expect(validate({VITE_UPI_QR_PATH:'/assets/approved.png'})).not.toThrow();
  for(const path of ['//outside.invalid/a.png','/../a.png','/a.svg','/a.png?tracking=1','data:image/png']){
    expect(validate({VITE_UPI_QR_PATH:path})).toThrow();
  }
  expect(validate({VITE_UPI_ID:'invalid'})).toThrow();
  expect(validate({VITE_WHATSAPP_NUMBER:'unapproved'})).toThrow();
});

it('pins production builds to the API proxy without changing local modes',()=>{
  const build={command:'build',mode:'production'};
  expect(publicEnvGuard.config({},build).define['import.meta.env.VITE_API_URL']).toBe('"/api/v1"');
  expect(publicEnvGuard.config({},{...build,mode:'readonly'})).toBeUndefined();
  const check=env=>()=>publicEnvGuard.configResolved({...build,env});
  expect(check({VITE_API_URL:'/api/v1',VITE_CUSTOMER_URL:'https://shop.example.invalid',VITE_RAZORPAY_TEST:'false'})).not.toThrow();
  for(const env of [{VITE_API_URL:'https://other.example.invalid'}, {VITE_RAZORPAY_TEST:'true'},
    {VITE_CUSTOMER_URL:'http://localhost:5173'}, {VITE_SITE_URL:'https://user:synthetic@example.invalid'},
    {VITE_SUPABASE_SECRET_KEY:'synthetic'}, {VITE_SUPABASE_PUBLISHABLE_KEY:'synthetic'}, {VITE_UNKNOWN:'synthetic'}, {VITE_SUPABASE_ANON_KEY:'sb_secret_synthetic'}]){
    expect(check(env)).toThrow();
  }
});

it('keeps Phase 6 server credentials out of both browser apps',()=>{
  const check=env=>()=>publicEnvGuard.configResolved({env});
  for(const key of ['RAZORPAY_KEY_SECRET','RAZORPAY_WEBHOOK_SECRET','RESEND_API_KEY',
    'MARKET_DATABASE_URL','MARKET_CA_PEM','SUPABASE_SERVICE_ROLE_KEY']){
    expect(check({['VITE_'+key]:'synthetic'})).toThrow('Remove private credentials');
  }
  expect(check({VITE_RAZORPAY_TEST:'true',VITE_API_URL:'/api/v1'})).not.toThrow();
});
