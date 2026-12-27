import CampusHero from './CampusHero';
import {useState,useEffect} from 'react';
import {Link,useLocation,matchPath} from 'react-router-dom';
import {Heart,ShoppingCart,User,Menu,X,Pause,Play,ArrowRight} from 'lucide-react';
import {useStore} from '../../context/StoreContext';
import ShopPage from './ShopPage';
import ServicesPage from './ServicesPage';
import Creation from './Creation';
import './bazaar.css';

const links=[['/','Home'],['/about','About'],['/shop','Shop'],['/services','Services'],['/contact','Contact']];
export function Header({headerRef,activePath}){
  const {user,cartCount,wishlistCount,logout}=useStore();
  const [open,setOpen]=useState('');
  const location=useLocation();
  useEffect(()=>setOpen(''),[location]);
  useEffect(()=>{
    if (!open) return;
    const dismiss = event => {
      if (!headerRef.current?.contains(event.target)) setOpen('');
    };
    document.addEventListener('pointerdown', dismiss);
    document.addEventListener('focusin', dismiss);
    return ()=>{
      document.removeEventListener('pointerdown', dismiss);
      document.removeEventListener('focusin', dismiss);
    };
  },[open,headerRef]);
  const toggle=name=>setOpen(open===name?'':name);
  return <header ref={headerRef} onKeyDown={e=>{if(e.key==='Escape' && open){
    e.currentTarget.querySelector('button[aria-expanded=true]')?.focus();
    setOpen('');
  }}}>
    <a className="skip" href="#main">Skip to main content</a>
    <Announcement/>
    <div className="nav wrap">
      <Link className="brand" to="/"><img src="/brand/mrcas-bazaar-logo-full.webp" alt="MRCAS Bazaar" width="480" height="185" loading="eager" decoding="sync"/></Link>
      <button className="icon menu" aria-label="Toggle navigation" aria-controls="primary-navigation" aria-expanded={open==='nav'} onClick={()=>toggle('nav')}>{open==='nav'?<X/>:<Menu/>}</button>
      <nav id="primary-navigation" aria-label="Primary navigation" className={open==='nav'?'open':''}>{links.map(([url,label])=>
        <Link key={url} to={url} className={activePath===url?'active':''} aria-current={activePath===url?'location':undefined}>{label}</Link>)}</nav>
      <div className="tools">
        <Link to="/wishlist" className="icon icon-badged" aria-label={'Wishlist '+wishlistCount}><Heart strokeWidth={1.85}/><small className="nav-badge" data-badge="wishlist">{wishlistCount}</small></Link>
        <Link to="/cart" className="icon icon-badged" aria-label={'Cart '+cartCount}><ShoppingCart strokeWidth={1.85}/><small className="nav-badge" data-badge="cart">{cartCount}</small></Link>
        <button className="icon" aria-label="Customer account" aria-expanded={open==='account'} onClick={()=>toggle('account')}><User strokeWidth={1.85}/></button>
        {open==='account' && <div className="account-menu">{user?<><Link to="/account">Profile &amp; bookings</Link><button onClick={logout}>Sign out</button></>:<><Link to="/login">Sign in</Link><Link to="/register">Register</Link></>}</div>}
      </div>
    </div>
  </header>
}

const messages=[
  'Manikam Ramaswami College of Arts and Science',
  'MRCAS Bazaar',
  'STUDENT-MADE. COMMUNITY-INSPIRED.',
  'Discover creativity. Support student talent.',
  'Explore unique handcrafted products and professional student styling services, where creativity meets entrepreneurship.'
];

function Announcement(){
  const [paused,setPaused]=useState(false);
  return <div className="topline" role="region" aria-label="Announcements">
    <div className="news-window" role="group" aria-label="College news" tabIndex={0}>
      <div className="news-track" data-paused={paused}>
        {[0,1].map(copy=><div key={copy} aria-hidden={copy===1}>
          {messages.map(message=><span key={message}>{message}</span>)}
        </div>)}
      </div>
    </div>
    <button aria-label={paused?'Resume announcements':'Pause announcements'} onClick={()=>setPaused(!paused)}>
      {paused?<Play size={15}/>:<Pause size={15}/>}
    </button>
  </div>;
}

// Campus photograph: https://mrcas.edu.in/wp-content/uploads/2024/02/life-at-MRCAS.jpg
function MakersIntro(){
  return (
    <section id="about" data-nav-section="/about" className="wrap about">
      <picture>
        <source media="(max-width: 720px)" srcSet="/bazaar/life-at-MRCAS-mobile.webp" type="image/webp"/>
        <img className="campus-photo" src="/bazaar/life-at-MRCAS.webp" width="1280" height="437" loading="lazy" decoding="async"
          alt="Students walking past a red-roofed building on the Manikam Ramaswami College of Arts and Science campus"/>
      </picture>
      <div>
        <p className="eyebrow">ABOUT MRCAS BAZAAR</p>
        <h2>Meet the Makers</h2>
        <p>Behind each creation is a student at Manikam Ramaswami College of Arts &amp; Science. From embroidered accessories to hand-decorated homeware, the Bazaar gives students a place to share their craft and learn how to run a marketplace.</p>
        <Link className="button secondary" to="/makers">Meet the Makers <ArrowRight size={16} aria-hidden="true"/></Link>
      </div>
    </section>
  );
}

function Collection({id,title,items}){
  if (!items.length) return null;
  return <section className="wrap bazaar-section collection" id={id} aria-labelledby={id+'-heading'}>
    <div className="collection-heading">
      <h2 id={id+'-heading'}>{title}</h2>
      {id==='featured' && <Link className="text-btn" to="/shop">View All Products <ArrowRight size={16} aria-hidden="true"/></Link>}
    </div>
    <div className="products">{items.map(product=><Creation key={product.id} product={product}/>)}</div>
  </section>;
}

function Discover(){
  const {products,categories,backendError,dataMode}=useStore();
  const available=products.filter(p=>p.status==='active' && p.categorySlug!=='services' &&
    (p.type!=='ready' || Number(p.stockQty)>0));
  const gifts=available.filter(p=>Number(p.price)>0 && Number(p.price)<199);
  // Prefer editorial picks, then fill from catalogue order without repeating gifts when possible.
  const featured=[
    ...available.filter(p=>p.featured),
    ...available.filter(p=>!p.featured && !gifts.includes(p)),
    ...gifts.filter(p=>!p.featured)
  ].slice(0,4);
  const groups=categories.filter(c=>!c.parentId && !['custom-order','services','offers'].includes(c.slug))
    .map(c=>({category:c,product:available.find(p=>p.categorySlug===c.slug)}))
    .filter(group=>group.product);

  return <>
    <section id="categories" className="wrap bazaar-section" data-nav-section="/shop">
      <h2>Shop by Category</h2>
      {!groups.length && <p role="status">{backendError?'Catalogue unavailable. Retrying...':dataMode==='connecting'?'Loading catalogue...':'No products available.'}</p>}
      <div className="category-cards">
        {groups.map(({category,product})=>{
          const photo=product.images?.[0];
          return <Link key={category.slug} to={'/shop/'+category.slug}>
            <img src={photo?.thumbnail || photo?.url || product.image} loading="lazy" decoding="async" alt={product.name}/>
            <span>{category.name}</span><ArrowRight aria-hidden="true" size={20}/>
          </Link>;
        })}
      </div>
    </section>
    <Collection id="featured" title="Featured Products" items={featured}/>
    <Collection id="gifts" title="Gifts Under &#8377;199" items={gifts}/>
  </>;
}

const questions=[
  ['What is MRCAS Bazaar?', 'MRCAS Bazaar is a student marketplace at Manikam Ramaswami College of Arts & Science. It brings handmade products and student styling services together.'],
  ['Who creates the products?', 'Students at MRCAS create the accessories and home decor in the collection.'],
  ['How can I browse products?', 'Choose a category or open Shop to see all products. Use the filters to search by name, price or availability. Open a product card for more photos and product information.'],
  ['What styling services are available?', 'Students offer Mehendi, Nail Art, Hair-do and Saree Pre-pleating. Choose Explore to see a service and preview an appointment.'],
  ['How does the demo work?', 'Try the wishlist, add products to your cart or review an appointment request. The demo does not send orders, take payments or reserve appointments.']
];

function Ordering(){
  return <section id="ordering" className="wrap bazaar-section">
    <h2>How to Order</h2>
    <ol className="order-steps">
      <li><h3>Explore products</h3><p>Browse a category or search the full shop.</p></li>
      <li><h3>Add to your cart</h3><p>Choose your items and check the quantities and total in your cart.</p></li>
      <li><h3>Review your order</h3><p>When ordering opens, use the approved channel shown in the cart to submit your order.</p></li>
    </ol>
  </section>;
}

function Reviews(){
  const {reviews}=useStore();
  const verified=reviews.filter(r=>r.approved===true && r.verifiedPurchase===true && r.text?.trim());
  if(!verified.length) return null;
  return <section className="wrap bazaar-section" id="reviews">
    <h2>Customer Reviews</h2>
    {verified.map(review=><blockquote key={review.id}>{review.text}</blockquote>)}
  </section>;
}

function Questions(){
  return <section id="questions" className="wrap bazaar-section">
    <h2>Common Questions</h2>
    {questions.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}
  </section>;
}

export function Footer(){
  const {pathname}=useLocation();
  return <footer id={pathname==='/contact'?undefined:'contact'}>
    <div className="footer-grid wrap">
      <div><h3>MRCAS Bazaar</h3><p>Where Student Creativity Meets Entrepreneurship.</p>
        <h4>College contact</h4>
        <p>Manikam Ramaswami College of Arts &amp; Science<br/>Pamban Swamy Nagar, Thiruparankundram, Madurai 625005, Tamil Nadu, India</p>
        <a href="tel:+919363486088">+91 93634 86088</a>
        <a href="mailto:info@mrcas.edu.in">info@mrcas.edu.in</a>
        <a href="https://mrcas.edu.in/contact-mrcas/" target="_blank" rel="noopener noreferrer">Official college contact page</a>
      </div>
      <div><h4>Explore</h4>{links.map(([url,label])=><Link key={url} to={url}>{label}</Link>)}</div>
      <div><h4>Community</h4><Link to="/makers">Meet the makers</Link><Link to="/custom-order">Custom requests</Link></div>
      <div><h4>Customer</h4><Link to="/#ordering">How to Order</Link><Link to="/#questions">Common Questions</Link><Link to="/account">Account</Link><Link to="/track-order">Track order</Link><Link to="/policies">Policies</Link></div>
    </div>
    <div className="wrap footer-bottom">&copy; MRCAS Bazaar. Online payments disabled.</div>
  </footer>;
}

export default function HomePage(){
  const {pathname}=useLocation();
  const shop=matchPath('/shop/:categorySlug?',pathname);
  return <>
    <CampusHero/>
    <p className="wrap demo-notice" role="note">Interactive college demonstration. Prices and stock are illustrative, subject to college approval. Orders, payments and appointment submissions are disabled.</p>
    {shop ? <ShopPage/> : <Discover/>}
    <MakersIntro/>
    <ServicesPage previewOnly/>
    <Ordering/>
    <Reviews/>
    <Questions/>
    <Footer/>
  </>;
}
