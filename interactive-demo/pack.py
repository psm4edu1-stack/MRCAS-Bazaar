"""Package an allowlisted static Build Output API v3 tree, never the project."""
import json, re, hashlib, shutil, time
from pathlib import Path

if not __debug__:
    raise RuntimeError('Assertions required')

base = Path(__file__).resolve().parent
dist = base / 'dist'
catalog = json.loads((base / 'catalogue.json').read_text(encoding='utf8'))
assert len(catalog['products']) == 9 and len(catalog['categories']) == 3
assert sorted((p['price'], p['stockQty']) for p in catalog['products']) == sorted([
    (150, 88), (249, 10), (129, 15), (299, 10), (199, 15), (299, 10), (399, 5), (349, 10), (249, 10)
])
assert sum(len(p['images']) for p in catalog['products']) == 14

expected = {
    'index.html',
    'brand/mrcas-bazaar-icon.png',
    'brand/mrcas-bazaar-logo-full.webp',
    'images/hero/studio-craft-flatlay.webp',
    'images/hero/studio-craft-flatlay-mobile.webp',
    'bazaar/life-at-MRCAS.webp',
    'bazaar/life-at-MRCAS-mobile.webp',
    'bazaar/hair-do.webp',
    'bazaar/mehendi.webp',
    'bazaar/nail-art.webp',
    'bazaar/saree.webp',
}
for i in range(1, 15):
    expected.update([f'photos/{i}.webp', f'photos/{i}-small.webp', f'photos/{i}-thumb.webp'])
for ext in ('js', 'css'):
    asset, = (dist / 'assets').glob('index-*.' + ext)
    expected.add('assets/' + asset.name)

actual = {p.relative_to(dist).as_posix() for p in dist.rglob('*') if p.is_file()}
assert actual == expected, f"Mismatch!\nExtra: {actual - expected}\nMissing: {expected - actual}"

manifest = {}
for name in sorted(expected):
    path = dist / name
    assert path.resolve().is_relative_to(dist.resolve())
    b = path.read_bytes()
    assert not re.search(
        rb'(?i)(supabase|sb_secret_|sb_publishable_|service_role|password_hash|/api/|/admin/|sqlite|postgres://|PRIVATE KEY|eyJ[A-Za-z0-9_-]{25}\.|\[Demo\]|127\.0\.0\.1)',
        b,
    ), name
    if name.endswith('.js'):
        assert b.count(b'localhost') == b.count(b'http://localhost"') == 2  # Router URL parsing fallbacks, no network
        assert not re.search(
            rb'[\w.-]+@[\w.-]+\.[a-zA-Z]{2,}',
            b.replace(b'student@example.invalid', b'').replace(b'info@mrcas.edu.in', b''),
        )
    manifest[name] = hashlib.sha256(b).hexdigest()

headers = {
    'Content-Security-Policy': "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data:; connect-src 'none'; form-action 'none'; object-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'X-Robots-Tag': 'noindex, nofollow',
}

config = {
    'version': 3,
    'routes': [
        {'src': '/(.*)', 'headers': headers, 'continue': True},
        {
            'src': '/assets/(.*)',
            'headers': {'Cache-Control': 'public, max-age=31536000, immutable'},
            'continue': True,
        },
        {
            'src': '/(photos|bazaar|brand|images)/(.*)',
            'headers': {'Cache-Control': 'public, max-age=604800, stale-while-revalidate=2592000'},
            'continue': True,
        },
        {'handle': 'filesystem'},
        {
            'src': '/(.*)',
            'headers': {'Cache-Control': 'public, max-age=0, must-revalidate'},
            'dest': '/index.html',
        },
    ],
}

out = base / 'publish/.vercel/output'
if out.exists():
    assert out.resolve() == base / 'publish/.vercel/output' and not out.is_symlink()
    # Preserve earlier output outside the upload directory for rollback.
    out.rename(base / ('previous-output-' + str(time.time_ns())))

out.mkdir(parents=True)
shutil.copytree(dist, out / 'static')
(out / 'config.json').write_text(json.dumps(config, indent=2), encoding='utf8')
assert all(hashlib.sha256((out / 'static' / k).read_bytes()).hexdigest() == v for k, v in manifest.items())
(base / 'manifest.json').write_text(json.dumps(manifest, indent=2), encoding='utf8')
print(len(expected), 'static files verified and packed cleanly!')
