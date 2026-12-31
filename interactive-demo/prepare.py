from pathlib import Path
from shutil import copyfile
import subprocess, sys

base = Path(__file__).resolve().parent
client = base.parent / 'client'

def copy(path):
    dest = base / path
    dest.parent.mkdir(parents=True, exist_ok=True)
    copyfile(client / path, dest)

# Only these presentation files are interchangeable. Keep the reviewed static
# auth, checkout, gallery, navigation and booking variants independent of live APIs.
for path in [
    'src/index.css',
    'src/main.jsx',
    'src/context/ToastContext.jsx',
    'src/utils/formatters.js',
    'src/utils/catalogue.js',
    'src/components/shop/CardGallery.jsx',
    'src/components/shop/ShopDiscovery.jsx',
    'src/components/shop/ProductCard.jsx',
    'src/pages/customer/InformationPage.jsx',
    'src/pages/customer/MakersPage.jsx',
    'src/pages/customer/WishlistPage.jsx',
]:
    copy(path)

# UI verification can reuse the existing optimized images.
if '--ui-only' in sys.argv:
    sys.exit(0)
res = subprocess.run(['node', str(base / 'optimize-images.mjs')], cwd=base)
if res.returncode != 0:
    sys.exit(res.returncode)
