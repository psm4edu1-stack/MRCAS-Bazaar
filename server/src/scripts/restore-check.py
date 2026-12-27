"""Restore to a new protected directory only. No application files overwritten."""
import hashlib,json,sqlite3,sys,tempfile,zipfile
from pathlib import Path
if not __debug__:raise RuntimeError('Assertions required')
root=Path(sys.argv[1]).resolve()
assert root.parent==Path('server/data/stage9').resolve()
out=Path(tempfile.mkdtemp(prefix='restored-',dir=root))
def check(folder,manifest):
 for name,digest in json.loads((folder/manifest).read_text()).items():
  path=(folder/name).resolve()
  assert path.is_relative_to(folder) and hashlib.sha256(path.read_bytes()).hexdigest()==digest
check(root,'local.json')
with zipfile.ZipFile(root/'source.zip') as z:
 for entry in z.namelist():
  assert (out/entry).resolve().is_relative_to(out)
 z.extractall(out)
check(out,root/'files.json')
src=sqlite3.connect((root/'development.sqlite').as_uri()+'?mode=ro',uri=True)
db=sqlite3.connect(out/'server/data/development.sqlite')
src.backup(db)
assert db.execute('pragma integrity_check').fetchone()[0]=='ok' and not db.execute('pragma foreign_key_check').fetchall()
assert list(db.iterdump())==list(src.iterdump())
db.close()
src.close()
print('Verified separate local restore',out.name)