import {serviceAddress} from './serviceAddressFixture.js';
import {checkRestricted,roleDiagnostics} from '../src/scripts/checkRestrictedRuntime.mjs';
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
      INSERT INTO bazaar.styling VALUES ('srv-1','{"id":"srv-1","name":"Sample","isActive":true,"durationApproved":true,"priceApproved":true,"durationMinutes":30,"startingPrice":100,"availability":{"days":[0,1,2,3,4,5,6],"opens":"09:00","closes":"01:00"}}');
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
    await expect(checkRestricted({connection:{stream:{encrypted:true,authorized:false}},query})).rejects.toThrow('TLS');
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
    await db.exec(`
      CREATE TABLE bazaar.cod_orders(id text,shopper text,status text,collected_at timestamptz,total_paise bigint,items jsonb);
      INSERT INTO bazaar.shopper_profiles VALUES ('a','Fixture','9876543210');
      INSERT INTO bazaar.cod_orders VALUES ('1','a','Delivered',now(),31000,'[{"product":"one","unitPaise":12500,"qty":2}]');
    `);
    await db.exec('CREATE ROLE fixture_reader; GRANT USAGE ON SCHEMA bazaar TO fixture_reader; SET ROLE fixture_reader');
    expect(await roleDiagnostics(db)).toEqual({tables:7,rls_active:0,order_insert:false,booking_insert:false,booking_update:false});
    await db.exec('RESET ROLE');
    const report=(await asAdmin(request(app).get('/reports')).expect(200)).body;
    expect(report.summary).toMatchObject({totalOrders:1,collectedRevenue:310,grossRevenue:310});
    expect(report.byCategory.find(c=>c.unitsSold===2).revenue).toBe(250);
    const directory=await asAdmin(request(app).get('/customers')).expect(200);
    expect(directory.body.customers[0]).toMatchObject({name:'F',phone:'3210',totalSpent:310});
    expect(directory.text).not.toMatch(/Fixture|9876543210|example.invalid/);
    await asAdmin(request(app).get('/customers?page=0')).expect(400);
    await db.exec("INSERT INTO bazaar.shoppers SELECT 'guest'||i,'guest'||i||'@example.invalid','x','x' FROM generate_series(1,50) i");
    expect((await asAdmin(request(app).get('/customers')).expect(200)).body.hasNext).toBe(true);
    expect((await asAdmin(request(app).get('/customers?page=2')).expect(200)).body.customers).toHaveLength(2);
    const overview=await asAdmin(request(app).get('/overview')).expect(200);
    expect(overview.body.kpis).toMatchObject({totalOrders:1,totalRevenue:310,upcomingBookings:1});
    await request(app).get('/custom-requests').expect(401);
    await asAdmin(request(app).post('/orders/whatsapp')).send({}).expect(503);
    await expect(appointment('b1','b',{status:'Cancelled'})).rejects.toMatchObject({status:404});
    await expect(appointment('b1',null,{status:'Confirmed'})).rejects.toMatchObject({status:403});
    expect((await asAdmin(request(app).get('/custom-requests')).expect(200)).body.customRequests).toHaveLength(1);
    await asAdmin(request(app).patch('/custom-requests/r')).send({status:'Quoted'}).expect(200);
    expect((await query('SELECT data FROM bazaar.design_requests')).rows[0].data.status).toBe('Quoted');
    await request(app).get('/bookings').expect(401);
    expect((await asAdmin(request(app).get('/bookings')).expect(200)).body.bookings).toMatchObject([{serviceAddress}]);
    const requestSlot={serviceAddress,serviceId:'srv-1',phone:'9000000000',eventDate:'2099-01-01'};
    const {openTimes}=await import('../src/store/slots.js');
    const times=await openTimes(db,'srv-1',requestSlot.eventDate);
    expect(times).toContain('11:30');
    expect(times).not.toContain('11:15');
    expect(times).not.toContain('08:59');
    expect(await openTimes(db,'srv-1','2000-01-01')).toEqual([]);
    expect((await appointment('b1','a',{...requestSlot,timeSlot:'11:00'},true)).bookingNumber).toBe('MB-B1');
    await expect(appointment('b1','b',{status:'Cancelled'})).rejects.toMatchObject({status:404});
    for(const timeSlot of ['08:30','11:15','00:45'])
      await expect(appointment('conflict','b',{...requestSlot,timeSlot},true)).rejects.toMatchObject({status:409});
    await asAdmin(request(app).patch('/bookings/b1')).send({status:'Confirmed'}).expect(200);
    expect((await cloudSnapshot({id:'a'})).bookings[0].status).toBe('Confirmed');
    expect((await cloudSnapshot({id:'b'})).bookings).toEqual([]);
    expect((await query('SELECT status FROM bazaar.booking_events ORDER BY status')).rows)
      .toEqual([{status:'Confirmed'},{status:'Pending'}]);
    const late={serviceAddress,serviceId:'srv-1',phone:'9000000000',eventDate:'2099-01-02',timeSlot:'23:45'};
    const block={date:'2099-01-03',reason:'Closed'};
    await appointment('late','a',late,true);
    await asAdmin(request(app).post('/blocked-dates')).send(block).expect(409);
    await appointment('late','a',{status:'Cancelled'});
    await asAdmin(request(app).post('/blocked-dates')).send(block).expect(201);
    await expect(appointment('overlap','a',late,true)).rejects.toMatchObject({status:409});
    await appointment('boundary','a',{...late,timeSlot:'23:30'},true);
  }finally{
    vi.doUnmock('../src/store/postgres.js');
    await db.close();
  }
});
