"""Default offline audit. Rehearsal never consumes a remote connection string."""
import os,sys,json,sqlite3,uuid,subprocess,socket,tempfile,secrets,re,concurrent.futures,hashlib
from pathlib import Path
if not __debug__:raise RuntimeError('Python assertions required')
root=Path(sys.argv[1]).resolve()
assert root.parent==Path('server/data/stage9').resolve()
cloud=sorted(root.glob('cloud-*'))[-1]
def read(p):return json.loads(p.read_text(encoding='utf8'))
for folder,file in [(root,'local.json'),(cloud,'manifest.json')]:
 for name,d in read(folder/file).items():assert hashlib.sha256((folder/name).read_bytes()).hexdigest()==d
db=sqlite3.connect((root/'development.sqlite').as_uri()+'?mode=ro',uri=True)
db.row_factory=sqlite3.Row
assert db.execute('pragma integrity_check').fetchone()[0]=='ok' and not db.execute('pragma foreign_key_check').fetchall()
def rows(t,cols='*'):return [dict(r) for r in db.execute('select '+cols+' from '+t)]
customers=rows('shoppers','id,email')
emails=[r['email'].strip().lower() for r in customers]
assert len(set(emails))==len(emails) and all(re.fullmatch(r'[^@\s]+@[^@\s]+\.[^@\s]+',x) for x in emails)
ids=read(cloud/'identities.json')
print('email overlaps requiring review',sum((u.get('email') or '').lower() in emails for u in ids))
products=read(cloud/'products.json')
active=[p for p in products if p['status']=='active']
assert len(active)==9 and sum(p['stock_qty'] for p in active)==173 and sum(p['status']=='archived' for p in products)==8
assert all(p['stock_qty'] is None or p['stock_qty']>=0 for p in products)
media=read(cloud/'product_media.json')
assert len([m for m in media if m['product_id'] in {p['id'] for p in active}])==14
files=read(cloud/'objects.json')
assert len(files)==28
assert all(any(f['key']==m['storage_path']+ext for f in files) for m in media if m['storage_path'] for ext in ['.webp','-small.webp'])
print('catalogue and storage verified')
def convert(mapping):
 assert set(mapping)=={r['id'] for r in customers}
 assert len({uuid.UUID(v) for v in mapping.values()})==len(mapping)
 target={'members':[dict(legacy_id=k,owner=str(uuid.UUID(v))) for k,v in mapping.items()]}
 for source,t in [('shopper_profiles','profiles'),('cart_lines','lines'),('wishes','wishes'),('styling','styling'),('appointments','appointments'),('unavailable_dates','unavailable_dates'),('design_requests','design_requests')]:
  target[t]=rows(source)
  for r in target[t]:
   if 'shopper' in r:
    k=r.pop('shopper')
    r['owner']=mapping[k] if k is not None else None
   if 'product' in r:assert any(p['id']==r['product'] for p in products)
   for col in ['data','options']:
    if col in r:r[col]=json.loads(r[col])
   if t=='unavailable_dates':r['day']=r.pop('date')
   if t=='appointments':
    a=r['data']
    r.update(starts_at=a['eventDate']+'T'+a['timeSlot']+':00',duration_minutes=a.get('durationMinutes'))
 return target
def q(x):return "'"+str(x).replace("'","''")+"'"
def batch(t,items):
 if not items:return ''
 names=','.join(items[0])
 return ''.join("insert into bazaar."+t+"("+names+") select "+names+" from jsonb_populate_recordset(null::bazaar."+t+","+q(json.dumps(items[i:i+100]))+"::jsonb) on conflict do nothing;\n" for i in range(0,len(items),100))
def link(k,u,email):
 return "select bazaar.link("+q(k)+","+q(u)+"::uuid,"+q(email)+");"
def load(d,approved=None):
 return ''.join(link(r['legacy_id'],r['owner'],approved[r['legacy_id']] if approved is not None else r['owner']+'@test.invalid') for r in d['members'])+''.join(batch(k,v) for k,v in d.items() if k!='members')
uid=lambda:str(uuid.uuid4())
mapping={c['id']:uid() for c in customers}
data=convert(mapping)
print('source', {k:len(v) for k,v in data.items()})
if len(sys.argv)==2:sys.exit()
def reconcile(d):
 checks=[]
 for t,items in d.items():
  expected="convert_from(decode('"+json.dumps(items).encode().hex()+"','hex'),'UTF8')"
  checks.append("if (select count(*) from bazaar."+t+")<>"+str(len(items))+" or exists(select from (select to_jsonb(r)-'reference'-'status'-'imported_at' from bazaar."+t+" r except all select value from jsonb_array_elements("+expected+"::jsonb)) delta) then raise exception 'Reconciliation failed for "+t+"'; end if;")
 return 'do $validation$ begin '+ ' '.join(checks)+' end $validation$;'
if sys.argv[2:]==['--prepare-staging']:
 # Only emit an operator-reviewed file. No connection to the managed database.
 proof=read(root/'reviewed-map.json')
 assert proof['scope']=='staging' and proof['approved'] is True
 assert proof['source_sha256']==read(root/'local.json')['development.sqlite']
 host=proof['host']
 assert re.fullmatch(r'db\.[a-z0-9]+\.supabase\.co',host)
 assert all(m['media_url'].startswith('https://'+host[3:]+'/') for m in media if m['storage_path'])
 assert all(proof['proof_reviewed'].get(c['id']) is True for c in customers)
 mapping=proof['owners']
 approved={c['id']:c['email'].lower().strip() for c in customers}
 for k,u in mapping.items():
  assert [a['id'] for a in ids if (a.get('email') or '').strip().lower()==approved[k] and a.get('email_confirmed_at')]==[u]
  assert all(a['id']!=u for a in read(cloud/'admin_users.json'))
 mapped=convert(mapping)
 # Reject psql meta commands and delimiter injection in the generated validation block.
 def literal(obj):
  return "convert_from(decode('"+str(obj).encode().hex()+"','hex'),'UTF8')"
 q=literal
 script="\\set ON_ERROR_STOP on\nselect :'HOST'="+repr(host)+" and :'DBNAME'='postgres' and (select ssl from pg_stat_ssl where pid=pg_backend_pid()) as verified \\gset\n\\if :verified\nbegin;\n"
 script+=Path('supabase/proposals/008_market.sql').read_text(encoding='utf8')
 script+=load(mapped,approved)+reconcile(mapped)+"\n\\if :apply\ncommit;\n\\else\nrollback;\n\\endif\n\\else\n\\echo 'Refused mismatched connection'\n\\quit 3\n\\endif\n"
 with (root/'reviewed-staging.sql').open('x',encoding='utf8') as f:f.write(script)
 print('Private staging package prepared. No remote execution.')
 sys.exit()
assert sys.argv[2:]==['--rehearse'],'Remote execution disabled'
work=Path(tempfile.mkdtemp(dir=root))
cluster=work/'pg'
with socket.socket() as sock:
 sock.bind(('127.0.0.1',0))
 port=str(sock.getsockname()[1])
password=secrets.token_urlsafe(32)
env={k:v for k,v in os.environ.items() if not k.upper().startswith('PG')}
env.update(PGHOST='127.0.0.1',PGPORT=port,PGUSER='rehearsal',PGDATABASE='postgres',PGPASSWORD=password,PGCLIENTENCODING='UTF8')
def run(args,**kw):return subprocess.run(args,env=env,check=True,stdout=subprocess.DEVNULL,**kw)
with tempfile.NamedTemporaryFile(dir=work,delete_on_close=False) as token:
 token.write(password.encode())
 token.close()
 run(['initdb','-U','rehearsal','-D',str(cluster),'--auth=scram-sha-256','--locale=C','-E','UTF8','--pwfile='+token.name])
def ctl(*args):run(['pg_ctl','-D',str(cluster),'-w',*args])
def sql(s,fail=None):
 p=subprocess.run(['psql','-XqAt','-v','ON_ERROR_STOP=1','-v','VERBOSITY=sqlstate'],input=s.encode(),capture_output=True,env=env)
 err=p.stderr.decode(errors='replace')
 if fail:
  assert p.returncode and fail in err,('expected',fail,err[:90])
 else:assert not p.returncode,err[:90]
 return p.stdout.decode().strip()
def compare(d):
 for t,items in d.items():
  result=json.loads(sql("select coalesce(jsonb_agg(to_jsonb(r)-'reference'-'status'-'imported_at'),'[]') from bazaar."+t+" r"))
  sort=lambda x:sorted(json.dumps(i,sort_keys=True) for i in x)
  assert sort(result)==sort(items),t
  print(t,len(items),len(result),'matched')
def role(user):return 'set role authenticated; set request.jwt.claim.sub='+q(user)+';'
ctl('-o','-p '+port+' -h 127.0.0.1 -c log_min_error_statement=panic','-l',str(work/'db.log'),'start')
try:
 a,b,admin=uid(),uid(),uid()
 sql("""create role anon; create role authenticated; create schema auth;
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz);
 create function auth.uid() returns uuid language sql stable as $$select current_setting('request.jwt.claim.sub',true)::uuid$$;
 grant usage on schema auth to authenticated;
 create table public.admin_users(id uuid primary key,is_active boolean,role text);
 create table public.products(id uuid primary key,status text,product_type text,stock_qty int,deleted_at timestamptz);
 """+''.join("insert into auth.users values("+q(u)+","+q(u+'@test.invalid')+",now());" for u in [a,b,admin,*mapping.values()])+
 "insert into public.admin_users values("+q(admin)+",true,'super_admin');"+
 "insert into public.products select id,status,product_type,stock_qty,deleted_at from jsonb_populate_recordset(null::public.products,"+q(json.dumps(products))+");")
 schema=Path('supabase/proposals/008_market.sql').read_text(encoding='utf8')
 sql('begin;'+schema+load(data)+'rollback;')
 assert sql("select to_regnamespace('bazaar') is null")=='t'
 sql('begin;'+schema+'commit;')
 sql('begin;'+load(data)+'select 1/0;', '22012')
 assert sql('select count(*) from bazaar.members')=='0'
 for n in range(2):sql('begin;'+load(data)+reconcile(data)+'commit;')
 compare(data)
 print('rollback, failure recovery, idempotence passed')
 sql(link('bad',a,'wrong@test.invalid'),'P0001')
 sql(role(a)+link('bad',a,a+'@test.invalid'),'42501')
 sql(link('bad',admin,admin+'@test.invalid'),'P0001')
 sql("begin;update auth.users set email_confirmed_at=null where id="+q(a)+";"+link('bad',a,a+'@test.invalid'),'P0001')
 item=active[0]['id']
 def booking(owner,slot,phone):
  k=uid()
  return dict(id=k,owner=owner,service='qa',starts_at='2099-01-01T'+slot+':00',duration_minutes=60,data=dict(id=k,serviceId='qa',bookingNumber=k,whatsappNumber=phone,eventDate='2099-01-01',timeSlot=slot,status='Pending',durationMinutes=60))
 app=[booking(a,'10:00','1'),booking(b,'10:30','2')]
 fixtures=dict(members=[dict(legacy_id=u,owner=u) for u in (a,b)],profiles=[dict(owner=u,name='QA',phone='0') for u in (a,b)],lines=[dict(owner=u,id='line',product=item,qty=1,options={}) for u in (a,b)],wishes=[dict(owner=u,product=item) for u in (a,b)],styling=[dict(id='qa',data=dict(id='qa',name='Fixture',isActive=True))],appointments=app)
 sql('begin;'+load(fixtures)+'commit;')
 sql(link(a,b,b+'@test.invalid'),'P0001')
 for t in ['profiles','lines','wishes','appointments']:
  sql('set role anon;select * from bazaar.'+t,'42501')
  for u in [a,b]:assert sql(role(u)+'select owner from bazaar.'+t)==u
 assert int(sql('set role anon;select count(*) from bazaar.styling'))>=1
 sql(role(a)+"update public.admin_users set role='super_admin'",'42501')
 sql(role(a)+"update bazaar.profiles set owner="+q(b),'42501')
 sql(role(a)+"update bazaar.profiles set name='Updated'")
 assert sql(role(b)+"select name from bazaar.profiles")=='QA'
 sql(role(a)+"insert into bazaar.wishes values("+q(b)+","+q(item)+")",'42501')
 sql(batch('wishes',[dict(owner=a,product=uid())]),'23503')
 sql(batch('lines',[dict(owner=a,id='bad',product=item,qty=-1,options={'bad':1})]),'23514')
 put=lambda x:role(a)+"select bazaar.put_line('line',"+q(item)+",'{}',"+str(x)+",true)"
 sql(put(51),'P0001')
 sql(put(2))
 assert sql(role(a)+"select count(*) from bazaar.wishes")=='0'
 assert sql(role(b)+"select count(*) from bazaar.wishes")=='1'
 assert sql("select stock_qty from products where id="+q(item))==str(active[0]['stock_qty'])
 def confirm(u,r):return role(u)+"select bazaar.change_status("+q(r['id'])+",'Confirmed');"
 sql(confirm(a,app[0]),'P0001')
 def race(r):
  try:sql('begin;'+confirm(admin,r)+'select pg_sleep(0.4);commit;');return 1
  except AssertionError as e:
   if '23P01' not in str(e):raise
   return 0
 with concurrent.futures.ThreadPoolExecutor(2) as pool:assert sum(pool.map(race,app))==1
 assert sql(role(admin)+"select count(*) from bazaar.appointments where service='qa' and status='Confirmed'")=='1'
 print('RLS, cart, foreign keys, administrator and concurrent confirmations passed')
finally:
 ctl('-m','fast','stop')
