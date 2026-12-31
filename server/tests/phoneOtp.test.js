import {it,expect,vi} from 'vitest';
import {mobile,challenges} from '../src/routes/phoneOtp.js';

it('normalizes only Indian mobiles',()=>{
  expect(mobile('+91 90000-00001')).toBe('9000000001');
  for(const bad of ['+1919000000001','0000000000','987654321','91+9000000001',null])expect(mobile(bad)).toBeNull();
});

it('bounds requests, expires codes and consumes verification once',async()=>{
  let time=0;
  const provider={send:vi.fn(async()=>true),verify:vi.fn(async()=>null)};
  const otp=challenges(provider,()=>time);
  const phone='9000000001';
  expect(await otp.request(phone)).toBe(true);
  expect(provider.send).toHaveBeenCalledWith('+91'+phone);
  expect(await otp.request(phone)).toBe(false);
  for(let i=0;i<7;i++)expect(await otp.verify(phone,'111111')).toBeNull();
  expect(provider.verify).toHaveBeenCalledTimes(5);
  time+=60000;
  await otp.request(phone);
  time+=300001;
  provider.verify.mockResolvedValue('subject');
  expect(await otp.verify(phone,'123456')).toBeNull();
  await otp.request(phone);
  expect(await Promise.all([otp.verify(phone,'123456'),otp.verify(phone,'123456')])).toEqual(['subject',null]);
  expect(await otp.verify(phone,'123456')).toBeNull();
});
