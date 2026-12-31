import {serviceAddress} from './serviceAddressFixture.js';
import {it,expect,vi} from 'vitest';
import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import request from 'supertest';
import express from 'express';
import {seedDemoFixture} from './demoFixture.js';
import {getDemoStore} from '../src/store/demoStore.js';
import {signDemoToken} from '../src/utils/demoToken.js';

it('uses the same private records for shoppers and authorized admins',async()=>{
  const db=new PGlite();
  try{
    await db.exec(readFileSync(new URL('../sql/base.sql',import.meta.url),'utf8'));
    await db.exec(`
      CREATE TABLE bazaar.booking_events(appointment text,actor text,status text);
      INSERT INTO bazaar.shoppers VALUES ('a','a@example.invalid','x','x'),('b','b@example.invalid','x','x');
      INSERT INTO bazaar.design_requests VALUES ('r','a','{"id":"r","status":"New"}');
      INSERT INTO bazaar.styling VALUES ('srv-1','{"id":"srv-1","name":"Sample","isActive":true,"durationMinutes":30,"startingPrice":100}');
    `);
    // Rehearse adoption over a pre-address record without mutating its historical email.
    await db.exec(`INSERT INTO bazaar.appointments VALUES ('legacy','a','srv-1',
      '{"id":"legacy","serviceId":"srv-1","eventDate":"2098-01-01","timeSlot":"10:00","status":"Confirmed","whatsappNumber":"9000000000","email":"legacy@example.invalid"}')`);
    const migration=readFileSync(new URL('../sql/booking_address.sql',import.meta.url),'utf8');
    await db.exec(migration);
    await db.exec(migration);
    await db.exec(`UPDATE bazaar.appointments SET data=data||'{"status":"Completed"}' WHERE id='legacy'`);
    expect((await db.query("SELECT data FROM bazaar.appointments WHERE id='legacy'")).rows[0].data)
      .toMatchObject({email:'legacy@example.invalid',status:'Completed'});
    await db.exec("DELETE FROM bazaar.appointments WHERE id='legacy'");
    const query=db.query.bind(db);
    const pool={query,connect:async()=>({query,release(){}})};
    vi.doMock('../src/store/postgres.js',async original=>{
      const pg=await original();
      return {pool,transaction:fn=>pg.transaction(fn,pool),schedule:()=>pg.schedule(pool)};
    });
    seedDemoFixture();
    const admin=(await import('../src/routes/admin.routes.js')).default;
    const {appointment,cloudSnapshot}=await import('../src/routes/cloudCustomer.js');
    await appointment('b1','a',{serviceAddress,serviceId:'srv-1',phone:'9000000000',eventDate:'2099-01-01',timeSlot:'11:00'},true);
    const app=express().use(express.json()).use(admin);
    const auth=signDemoToken(getDemoStore().adminUsers.find(u=>u.role==='super_admin'));
    const asAdmin=req=>req.set('Authorization','Bearer '+auth);
    await request(app).get('/custom-requests').expect(401);
    await asAdmin(request(app).post('/orders/whatsapp')).send({}).expect(503);
    await expect(appointment('b1','b',{status:'Cancelled'})).rejects.toMatchObject({status:404});
    await expect(appointment('b1',null,{status:'Confirmed'})).rejects.toMatchObject({status:403});
    expect((await asAdmin(request(app).get('/custom-requests')).expect(200)).body.customRequests).toHaveLength(1);
    await asAdmin(request(app).patch('/custom-requests/r')).send({status:'Quoted'}).expect(200);
    expect((await query('SELECT data FROM bazaar.design_requests')).rows[0].data.status).toBe('Quoted');
    await request(app).get('/bookings').expect(401);
    expect((await asAdmin(request(app).get('/bookings')).expect(200)).body.bookings).toMatchObject([{serviceAddress}]);
    await asAdmin(request(app).patch('/bookings/b1')).send({status:'Confirmed'}).expect(200);
    expect((await cloudSnapshot({id:'a'})).bookings[0].status).toBe('Confirmed');
    expect((await cloudSnapshot({id:'b'})).bookings).toEqual([]);
    expect((await query('SELECT status FROM bazaar.booking_events ORDER BY status')).rows)
      .toEqual([{status:'Confirmed'},{status:'Pending'}]);
  }finally{
    vi.doUnmock('../src/store/postgres.js');
    await db.close();
  }
});
