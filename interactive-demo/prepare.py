from pathlib import Path
from shutil import copyfile
import re, subprocess, sys

base = Path(__file__).resolve().parent
client = base.parent / 'client'

def copy(path):
    dest = base / path
    dest.parent.mkdir(parents=True, exist_ok=True)
    copyfile(client / path, dest)

for path in [
    'index.html',
    'src/index.css',
    'src/main.jsx',
    'src/context/ToastContext.jsx',
    'src/utils/formatters.js',
    'src/components/layout/useActiveNavigation.js',
    'src/components/common/SmartImage.jsx',
    'src/components/shop/CardGallery.jsx',
    'src/components/shop/ShopDiscovery.jsx',
    'src/components/shop/ProductCard.jsx',
]:
    copy(path)

pages = 'src/pages/customer/'
for name in ['CampusHero.css', 'bazaar.css', 'CampusHero.jsx', 'ShopPage.jsx', 'WishlistPage.jsx', 'ProductDetailPage.jsx', 'Creation.jsx']:
    copy(pages + name)

def original(name):
    return (client / pages / (name + '.jsx')).read_text(encoding='utf8')

def save(name, s):
    (base / pages / (name + '.jsx')).write_text(s, encoding='utf8')

s = original('HomePage').replace('wishlistCount,logout', 'wishlistCount,logout,reset').replace(
    '>Register</Link></>',
    '>Register</Link><button onClick={()=>{reset();setOpen("")}}>Reset Demo Data</button></>',
)
s = s.replace(
    '<Introduction/><ShopPage/>',
    '<Introduction/><p className="wrap text-sm py-3 text-center" role="note">Interactive college demonstration. Prices and stock are illustrative, subject to college approval. Shopping and bookings are simulated. No orders, appointments or payments are processed.</p><ShopPage/>',
)
save('HomePage', s)

s = original('ServicesPage')
s = s[:s.index('  const navigate=')] + '  const {blockedDates}=useStore();\n' + s[s.index('  const dialog='):]
s = s[:s.index('  const [form,')] + """  const [form,setForm]=useState({customerName:'Example Student',phone:'0000000000',email:'student@example.invalid',eventDate:'',timeSlot:'',notes:'Example only'});
""" + s[s.index('  const today='):]
s = s.replace('{...props}', '{...props} autoComplete="off" readOnly={!["date","time"].includes(type)}').replace('<textarea ', '<textarea readOnly ')
s = re.sub(r'    if\(!user\) return navigate.*\n', '', s)
s = s[:s.index('    lock.current=true;')] + '    setReceipt(true);setStep(4);\n  }\n' + s[s.index('  return <dialog'):]
s = s.replace('Request saved', 'Preview only').replace('Booking request received', 'Booking preview').replace(
    'Campus appointment. Final pricing and availability are confirmed by the styling team.',
    'Illustrative availability only. Use the sample details to preview a campus appointment.',
).replace(
    'All requests are pending until the styling team confirms availability.',
    'Preview only. No appointments will be reserved.',
).replace("!user?'Sign in to continue':step===3?'Confirm Booking'", "step===3?'Preview Booking'")
s = s[:s.index('<p role="status">{service.name}')] + """<p role="status">Booking demonstration completed. No actual appointment has been created.</p>
        """ + s[s.index('<button className="market-action" onClick={close}>'):]
s = s.replace('Your details', 'Sample details · illustrative availability')
save('ServicesPage', s)

s = original('AuthPage')
s = s[:s.index('export function Private')] + """export default function AuthPage({register=false}) {
  const [visible,setVisible]=useState(false);
  const [error,setError]=useState('');
  const state=null,busy=false,ready=false;
  const submit=e=>e.preventDefault();
""" + s[s.index('  return <div className="mx-auto'):]
s = s.replace(
    'Keep your favourite creations, cart and service requests together.',
    'Demonstration preview only. Sign-in, registration and password recovery are disabled.',
).replace(
    'name="email" required autoComplete="email"',
    'readOnly value="student@example.invalid" autoComplete="off"',
).replace(
    'name="password" required',
    'readOnly value="Example only"',
).replace(
    "autoComplete={register?'new-password':'current-password'}",
    'autoComplete="off"',
).replace('Use at least 12 characters.', 'Example only. No credentials are collected.')
save('AuthPage', s)

s = original('CartCheckoutPage')
s = s[:s.index('  const {')] + """  const {cart,cartSubtotal,updateCartQty,removeFromCart,clearCart}=useStore();
""" + s[s.index('  if (cart.length === 0)'):]
s = s[:s.index('        {demo && <div')] + """        <button className="underline" onClick={clearCart}>Clear cart</button>
      """ + s[s.index('      </div>', s.index('        </div>}') + 15):]
s = s[:s.index('          {demo && <form')] + """        </div>
        """ + s[s.index('<aside'):s.index('</aside>')] + """</aside>
      </div>
    </div>
  );
}
"""
s = s.replace('Saved to your account.', 'Cart and wishlist are saved only in this browser.').replace(
    'aria-label="Increase quantity"',
    'disabled={item.qty>=item.stockQty} aria-label="Increase quantity"',
)
save('CartCheckoutPage', s)

# Inject responsive hero preload into copied index.html (without altering client/index.html)
idx_path = base / 'index.html'
idx_html = idx_path.read_text(encoding='utf8')
preload_tags = (
    '    <link rel="preload" as="image" type="image/webp" media="(max-width: 800px) and (orientation: portrait)" href="/images/hero/studio-craft-flatlay-mobile.webp" fetchpriority="high" />\n'
    '    <link rel="preload" as="image" type="image/webp" media="not ((max-width: 800px) and (orientation: portrait))" href="/images/hero/studio-craft-flatlay.webp" fetchpriority="high" />\n'
    '    <link rel="preload" as="image" type="image/webp" href="/brand/mrcas-bazaar-logo-full.webp" fetchpriority="high" />\n'
)
if 'studio-craft-flatlay.webp' not in idx_html:
    idx_html = idx_html.replace('  </head>', preload_tags + '  </head>')
    idx_path.write_text(idx_html, encoding='utf8')

# Guard ResizeObserver against missing nodes inside useActiveNavigation
nav = base / 'src/components/layout/useActiveNavigation.js'
nav_text = nav.read_text(encoding='utf8')
if 'if(el)resize.observe(el);' not in nav_text:
    nav_text = nav_text.replace('resize.observe(el);', 'if(el)resize.observe(el);')
    nav.write_text(nav_text, encoding='utf8')

# Always regenerate optimized WebP image assets from the untouched backup / originals
res = subprocess.run(['node', str(base / 'optimize-images.mjs')], cwd=base)
if res.returncode != 0:
    sys.exit(res.returncode)
