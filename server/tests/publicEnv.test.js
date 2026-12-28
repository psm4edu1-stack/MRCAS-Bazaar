import {it,expect} from 'vitest';
import {publicEnvGuard} from '../../publicEnvGuard.mjs';

it('keeps Phase 6 server credentials out of both browser apps',()=>{
  const check=env=>()=>publicEnvGuard.configResolved({env});
  for(const key of ['RAZORPAY_KEY_SECRET','RAZORPAY_WEBHOOK_SECRET','RESEND_API_KEY',
    'MARKET_DATABASE_URL','MARKET_CA_PEM','SUPABASE_SERVICE_ROLE_KEY']){
    expect(check({['VITE_'+key]:'synthetic'})).toThrow('Remove private credentials');
  }
  expect(check({VITE_RAZORPAY_TEST:'true',VITE_API_URL:'/api/v1'})).not.toThrow();
});
