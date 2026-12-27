import sqlite3,zipfile,hashlib,json,os,sys,datetime,subprocess
from pathlib import Path
base=Path('server/data/stage9')
root=base/datetime.datetime.now(datetime.timezone.utc).strftime('%Y%m%dT%H%M%SZ')
root.mkdir(parents=True)
if os.name=='nt':
 user=subprocess.check_output(['whoami'],text=True).strip()
 subprocess.run(['icacls',str(root),'/inheritance:r','/grant:r',user+':(OI)(CI)F'],check=True,stdout=subprocess.DEVNULL)
else: root.chmod(0o700)
print(root,flush=True)
sha=lambda b:hashlib.sha256(b).hexdigest()
manifest={}
with zipfile.ZipFile(root/'source.zip','x',zipfile.ZIP_DEFLATED) as z:
 for path,dirs,files in os.walk('.'):
  dirs[:]=[d for d in dirs if d not in ('.git','node_modules','dist','node-compile-cache','stage9','catalogue-backups') and not d.startswith(('bazaar-test-','mrcas-tests-'))]
  for f in files:
   p=Path(path)/f
   if '.sqlite' in f or f.endswith('.log'):continue
   b=p.read_bytes()
   manifest[p.as_posix()]=sha(b)
   z.writestr(p.as_posix(),b)
with zipfile.ZipFile(root/'source.zip') as z:
 assert all(sha(z.read(k))==v for k,v in manifest.items())
(root/'files.json').write_text(json.dumps(manifest))
def connect(p):return sqlite3.connect(p.resolve().as_uri()+'?mode=ro',uri=True)
for file in Path('server/data').rglob('*.sqlite'):
 if base in file.parents:continue
 dest=root/file.relative_to('server/data')
 dest.parent.mkdir(exist_ok=True,parents=True)
 src=connect(file)
 db=sqlite3.connect(dest)
 src.backup(db)
 src.close()
 def verify(c):
  assert c.execute('pragma integrity_check').fetchall()==[('ok',)]
  assert not c.execute('pragma foreign_key_check').fetchall()
  return {t:c.execute('select count(*) from "'+t.replace('"','""')+'"').fetchone()[0] for t, in c.execute("select name from sqlite_schema where type='table'")}
 counts=verify(db)
 restored=sqlite3.connect(':memory:')
 db.backup(restored)
 assert verify(restored)==counts and list(db.iterdump())==list(restored.iterdump())
 db.close()
 if file.parent==Path('server/data'):
  print(counts)
  for table in ['styling','appointments']:
   print(table,[list(json.loads(r[0])) for r in restored.execute('select data from '+table+' limit 1')])
 dest.with_suffix('.counts.json').write_text(json.dumps(counts))
 restored.close()
(root/'local.json').write_text(json.dumps({p.relative_to(root).as_posix():sha(p.read_bytes()) for p in root.rglob('*') if p.is_file()}))
print('source verified',len(manifest))