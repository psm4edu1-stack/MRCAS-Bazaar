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
    'src/utils/catalogue.js',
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

for name in ['HomePage','AccountPage','MakersPage','CustomOrderPage','InformationPage']:
    copy(pages + name + '.jsx')

s = original('ServicesPage')
s = s[:s.index('  const navigate=')] + '  const {blockedDates}=useStore();\n' + s[s.index('  const dialog='):]
s = s[:s.index('  const [form,')] + """  const [form,setForm]=useState({customerName:'',phone:'',email:'',eventDate:'',timeSlot:'',notes:''});
""" + s[s.index('  const today='):]
s = re.sub(r'    if\(!previewOnly && !user\) return navigate.*\n', '', s)
s = s[:s.index('    if(previewOnly)return;')] + '  }\n' + s[s.index('  return <dialog'):]
s = s.replace(', lock=useRef(false)', '').replace('    if(lock.current)return;\n','')
s = s.replace(',[busy,setBusy]=useState(false)', '').replace(' disabled={busy}', '').replace('if(!busy)close()', 'close()')
s = s.replace(',[receipt,setReceipt]=useState(null)', '').replace(",'Booking request received'", '')
s = s.replace('CheckCircle2,','').replace('useNavigate,','').replace("import {formatINR} from '../../utils/formatters';\n",'')
s = s[:s.index('          {previewOnly && step===3')] + r"""          {step===3 ? <details><summary>Review sample message</summary><p className="whitespace-pre-wrap wrap-anywhere">{[
            'MRCAS Bazaar appointment request: '+service.name,
            form.eventDate+' '+form.timeSlot+' IST',

          ].join('\n')}</p></details> :
            <button type="submit" className="market-action">Continue<ArrowRight size={16}/></button>}
""" + s[s.index('        </div>',s.index('          <button type="submit"')):]
s = s[:s.index('      {receipt?')] + '      <form' + s[s.index(' onSubmit={submit}'):]
s = s.replace('</form>}', '</form>').replace("receipt?'Request saved':",'')
s = s[:s.index('const price=')] + "const price=()=> 'Ask the team for pricing and duration';\n\n" + s[s.index('function Booking'):]
def anonymous(s):
 s=s.replace("customerName:'',phone:'',email:'',","").replace("timeSlot:'',notes:''","timeSlot:''")
 s=s[:s.index('      if(form.customerName.trim()')]+s[s.index('      if(blockedDates.some'):]
 s=s[:s.index('          <p className="sm:col-span-2 text-sm">Choose a preferred date')]+"""          <p className="sm:col-span-2 text-sm">Demo only. Choose a sample date and time in India. No appointment will be reserved.</p>
"""+s[s.index("          {field('eventDate'"):]
 s=s[:s.index('          <label className="market-label sm:col-span-2">Additional requirements')]+s[s.index('        </div>}',s.index('          <label className="market-label sm:col-span-2">Additional requirements')):]
 return s.replace("'Your details'","'Sample date and time'").replace('ServicesPage({previewOnly=false}', 'ServicesPage({previewOnly=true}')

save('ServicesPage', anonymous(s))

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
s = s.replace('Saved to your account.', 'Cart and wishlist are saved only in this browser.')
s = "import WhatsApp, {orderMessage} from '../../WhatsApp';\n" + s
s = s.replace(' Checkout is disabled for this demonstration.</p>', '</p><WhatsApp message={orderMessage(cart,cartSubtotal)}>Order on WhatsApp</WhatsApp>')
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

# UI verification can reuse the existing optimized images.
if '--ui-only' in sys.argv:
    sys.exit(0)
res = subprocess.run(['node', str(base / 'optimize-images.mjs')], cwd=base)
if res.returncode != 0:
    sys.exit(res.returncode)
