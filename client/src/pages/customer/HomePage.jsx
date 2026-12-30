import {Guide,Steps} from './Guide';
import CampusHero from './CampusHero';
import {useState,useEffect} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {Heart,ShoppingCart,User,Menu,X,Pause,Play,ArrowRight} from 'lucide-react';
import {useStore} from '../../context/StoreContext';
import ShopPage from './ShopPage';
import ServicesPage from './ServicesPage';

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
        <h2>A marketplace with meaning.</h2>
        <p>Behind each creation is a student at Manikam Ramaswami College of Arts &amp; Science. From embroidered accessories to hand-decorated homeware, the Bazaar gives students a place to share their craft and learn how to run a marketplace.</p>
        <p className="demo-notice" role="note">Cash on Delivery only. Online payments (UPI / cards) and customized product orders are not offered. Final prices and delivery availability are confirmed before dispatch.</p>
      </div>
    </section>
  );
}

const questions=[
  ['What is MRCAS Bazaar?', 'MRCAS Bazaar is a student marketplace at Manikam Ramaswami College of Arts & Science. It brings handmade products and student styling services together.'],
  ['Who creates the products?', 'Students at MRCAS create the accessories and home decor in the collection.'],
  ['How can I browse products?', 'Choose a category or open Shop to see all products. Use the filters to search by name, price or availability. Open a product card for more photos and product information.'],
  ['What styling services are available?', 'Students offer Mehendi, Nail Art, Hair-do and Saree Pre-pleating. Choose Explore to view a service and submit a campus booking request.'],
  ['How do I pay for an order?', 'Cash on Delivery (COD) is the only payment method. You can place an order directly on the website or send a prepared order draft via WhatsApp.']
];

function Ordering(){
  return <section id="ordering" className="wrap bazaar-section"><h2>How to Order</h2><Steps/></section>;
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
      <div><h4>Community</h4><Link to="/makers">Meet the makers</Link></div>
      <div><h4>Quick Links</h4><Guide/><Link to="/#questions">Common Questions</Link><Link to="/account">Account</Link><Link to="/track-order">Track order</Link><Link to="/policies">Policies</Link></div>
    </div>
    <div className="wrap footer-bottom">&copy; MRCAS Bazaar &middot; Cash on Delivery only. No online payments.</div>
  </footer>;
}

export default function HomePage(){
  return <>
    <CampusHero/>
    <MakersIntro/>
    <ShopPage/>
    <Ordering/>
    <ServicesPage/>
    <section id="makers" className="wrap bazaar-section"><h2>Meet the Makers</h2><Link className="button secondary" to="/makers">Explore student makers <ArrowRight size={16}/></Link></section>
    <Questions/>
    <Footer/>
  </>;
}
