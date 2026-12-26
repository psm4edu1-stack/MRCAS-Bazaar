import { expect, it, vi } from 'vitest';
import { requireCustomer } from '../src/middleware/requireCustomer.js';
import { supabasePublic } from '../src/config/supabase.js';

vi.mock('../src/config/supabase.js', () => ({
  supabasePublic:{ auth:{ getUser:vi.fn() } },
}));

it('rejects missing and unverified customer tokens, and accepts a verified user', async () => {
  const send = vi.fn();
  const response = { status:vi.fn(() => ({ json:send })) };
  const next = vi.fn();
  await requireCustomer({get:() => undefined},response,next);
  expect(response.status).toHaveBeenLastCalledWith(401);
  expect(supabasePublic.auth.getUser).not.toHaveBeenCalled();
  supabasePublic.auth.getUser.mockResolvedValueOnce({error:new Error('invalid')});
  await requireCustomer({get:() => 'Bearer invalid'},response,next);
  expect(response.status).toHaveBeenLastCalledWith(401);
  expect(next).not.toHaveBeenCalled();
  supabasePublic.auth.getUser.mockResolvedValueOnce({data:{user:{id:'verified-customer'}}});
  const req = { get:() => 'Bearer verified', body:{customerId:'another-customer'} };
  await requireCustomer(req,response,next);
  expect(req.customer).toEqual({id:'verified-customer'});
  expect(next).toHaveBeenCalledOnce();
});
