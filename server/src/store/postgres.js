import pg from 'pg';
import {env} from '../config/env.js';

// Only an explicit opt-in selects PostgreSQL. Never fall back after a connection error.
function configuredPool(){
  if(env.NODE_ENV==='test'||process.env.MARKET_POSTGRES!=='true') return null;
  const connectionString=process.env.MARKET_DATABASE_URL;
  if(!env.vpsPeer && (!connectionString || !/^postgres(ql)?:$/.test(new URL(connectionString).protocol) ||
     new URL(connectionString).search || !env.isSupabaseConfigured))
    throw Error('A dedicated PostgreSQL connection and Supabase catalogue are required.');
  const endpoint=env.vpsPeer
    ? {host:'/var/run/postgresql',port:5432,database:'mrcas_stage',user:'bazaar_api',ssl:false}
    : {connectionString,ssl:{rejectUnauthorized:true,ca:process.env.MARKET_CA_PEM?.replace(/\\n/g,'\n')}};
  const db=new pg.Pool({...endpoint,max:6,connectionTimeoutMillis:6000,idleTimeoutMillis:15000,
    statement_timeout:10000});
  db.on('error',()=>console.error('PostgreSQL connection interrupted.'));
  return db;
}
export const pool=configuredPool();
export async function transaction(fn,db=pool){
  const c=await db.connect();
  try{
    await c.query('BEGIN');
    const result=await fn(c);
    await c.query('COMMIT');
    return result;
  }catch(e){
    await c.query('ROLLBACK').catch(()=>{});
    throw e;
  }finally{c.release()}
}
export async function schedule(db=pool){
  const services=(await db.query('SELECT data FROM bazaar.styling ORDER BY id')).rows.map(r=>r.data);
  const blockedDates=(await db.query('SELECT * FROM bazaar.unavailable_dates')).rows;
  return {services,blockedDates};
}
