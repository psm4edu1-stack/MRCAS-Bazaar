import {it,expect} from 'vitest';
import {publicEnvGuard} from '../../publicEnvGuard.mjs';

it('pins production builds to the API proxy without changing local modes',()=>{
  const build={command:'build',mode:'production'};
  expect(publicEnvGuard.config({},build).define['import.meta.env.VITE_API_URL']).toBe('"/api/v1"');
  expect(publicEnvGuard.config({},{...build,mode:'readonly'})).toBeUndefined();
  const check=env=>()=>publicEnvGuard.configResolved({...build,env});
  expect(check({VITE_API_URL:'/api/v1',VITE_CUSTOMER_URL:'https://shop.example.invalid',VITE_RAZORPAY_TEST:'false'})).not.toThrow();
  for(const env of [{VITE_API_URL:'https://other.example.invalid'}, {VITE_RAZORPAY_TEST:'true'},
    {VITE_CUSTOMER_URL:'http://localhost:5173'}, {VITE_SITE_URL:'https://user:synthetic@example.invalid'},
    {VITE_UNKNOWN:'synthetic'}, {VITE_SUPABASE_ANON_KEY:'sb_secret_synthetic'}]){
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
