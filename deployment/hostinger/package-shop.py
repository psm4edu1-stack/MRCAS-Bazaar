"""Build a storefront-only ZIP from an immutable commit. Run at repository root."""
from hashlib import sha256
from pathlib import Path
import io
import json
import re
import subprocess
import zipfile

def git(*args):
    return subprocess.check_output(["git", *args])

commit = git("rev-parse", "HEAD").decode().strip()
fixed = {
    "package.json", "package-lock.json", "brand.css", "shopping.css",
    "shopping.mjs", "shipping.mjs", "publicEnvGuard.mjs",
    "deployment/phase6/proxy.mjs", "deployment/hostinger/build.mjs",
    "deployment/hostinger/start.js", "client/index.html", "client/vite.config.js",
    "client/package.json", "client/package-lock.json", "server/package.json",
    "server/package-lock.json"
}
paths = [*sorted(fixed), "server/src", "client/src", "client/public"]
source = git("archive", "--format=zip", commit, "--", *paths)
out = Path("release-artifacts") / ("mrcas-shop-" + commit[:12] + ".zip")
out.parent.mkdir(exist_ok=True)
files = {}
with zipfile.ZipFile(io.BytesIO(source)) as archive:
    for item in archive.infolist():
        name = item.filename
        if item.is_dir() or name.startswith(("server/src/scripts/", "server/src/preview/")) or name == "server/src/staging.js":
            continue
        if name not in fixed and not re.fullmatch(
            r"(?:client/src|server/src|client/public)/[\w./ -]+\.(?:m?js|jsx|css|sql|webp|png|jpe?g|svg)", name):
            raise ValueError(name)
        if ".." in name.split("/") or "/." in name or (item.external_attr >> 16) & 0o170000 == 0o120000:
            raise ValueError(name)
        data = archive.read(item)
        # Production imports demoStore helpers, but must never ship demo account fixtures.
        if name == "server/src/store/demoStore.js":
            start = data.index(b"export function createInitialDemoState()")
            end = data.index(b"let memoryStore =", start)
            data = data[:start] + b"export function createInitialDemoState(){throw Error('Demo disabled')}\n" + data[end:]
            if b"passwordHash: hashPassword(" in data:
                raise ValueError("Unexpected demo fixture")
        if re.search(rb"-----BEGIN [A-Z ]*PRIVATE KEY|GOCSPX-[\w-]{15,}|AIza[\w-]{32,}|sb_secret_[\w-]{16,}|postgres(?:ql)?://[^/\s]+:[^/\s]+@|sk-(?:proj-)?[\w-]{32,}|eyJ[\w-]{20,}\.[\w-]{20,}\.[\w-]{20,}", data):
            raise ValueError("Review possible credential in " + name)
        files[name] = data
required = fixed | {"server/src/server.js", "server/src/routes/googleCustomer.js",
                    "server/src/services/aiAssistant.js", "client/src/pages/customer/GoogleButton.jsx"}
if required - files.keys():
    raise ValueError(required - files.keys())
meta = json.loads(files["package.json"])
if meta["scripts"]["start"] != "node deployment/hostinger/start.js" or meta["scripts"]["build"] != "node deployment/hostinger/build.mjs":
    raise ValueError("Unexpected entry point")
with zipfile.ZipFile(out, "x", compression=zipfile.ZIP_DEFLATED) as z:
    z.comment = commit.encode()
    for name, data in sorted(files.items()):
        z.writestr(zipfile.ZipInfo(name), data, compress_type=zipfile.ZIP_DEFLATED)
with zipfile.ZipFile(out) as z:
    if z.testzip() or {n:z.read(n) for n in z.namelist()} != files:
        raise ValueError("Archive verification failed")
print(out.resolve(), len(files), out.stat().st_size, sha256(out.read_bytes()).hexdigest())
