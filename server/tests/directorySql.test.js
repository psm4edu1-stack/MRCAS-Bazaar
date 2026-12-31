import {PGlite} from '@electric-sql/pglite';
import {readFileSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {it,expect} from 'vitest';

it('serializes grants, blocks self-demotion and stale writes, and audits revocation',async()=>{
  const db=new PGlite();
  const actor=randomUUID(),target=randomUUID();
  try{
    const schema=readFileSync(new URL('../../supabase/migrations/001_initial_schema.sql',import.meta.url),'utf8');
    await db.exec(`create role anon; create role authenticated; create role service_role;
      create schema auth; create table auth.users(id uuid primary key,email text);
      insert into auth.users values ('${actor}','root@example.invalid'),('${target}','tech@example.invalid');`);
    for(const name of ['admin_users','audit_logs']){
      const start=schema.indexOf('CREATE TABLE IF NOT EXISTS public.'+name+' (');
      await db.exec(schema.slice(start,schema.indexOf(');',start)+2));
    }
    await db.exec(readFileSync(new URL('../../supabase/proposals/admin-directory.sql',import.meta.url),'utf8'));
    await db.exec(`insert into public.admin_users(id,full_name,email,role,department)
      values ('${actor}','Owner','root@example.invalid','super_admin','CS');set role service_role`);
    const manage=(who,id,action,version)=>db.query('select public.manage_admin_access($1,$2,$3,$4,$5)',[who,id,action,version,
      JSON.stringify({full_name:'Technical',email:'tech@example.invalid',role:'cs_admin',department:'CS',view_only:false,status:'active'})]);
    await manage(actor,target,'CREATED',null);
    await expect(manage(actor,actor,'UPDATED',null)).rejects.toThrow(/Unauthorized/);
    await expect(manage(target,actor,'UPDATED',null)).rejects.toThrow(/Unauthorized/);
    await db.exec('reset role');
    const version=(await db.query('select access_version from admin_users where id=$1',[target])).rows[0].access_version;
    await manage(actor,target,'REVOKED',version);
    await expect(manage(actor,target,'UPDATED',version)).rejects.toThrow(/Stale/);
    expect((await db.query('select action from audit_logs')).rows).toHaveLength(2);
    await db.exec('set role authenticated');
    await expect(manage(actor,target,'CREATED',null)).rejects.toThrow(/permission denied/);
  }finally{await db.close()}
},30000);
