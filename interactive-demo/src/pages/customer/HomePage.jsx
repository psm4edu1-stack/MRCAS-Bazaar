import CampusHero from './CampusHero';
import {useState,useEffect} from 'react';
import {Link,useLocation} from 'react-router-dom';
import {Heart,ShoppingCart,User,Menu,X,Pause,Play} from 'lucide-react';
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
function Introduction(){
  return <>
    <CampusHero/>
    <section id="about" data-nav-section="/about" className="wrap about">
      <picture>
        <source media="(max-width: 720px)" srcSet="/bazaar/life-at-MRCAS-mobile.webp" type="image/webp"/>
        <img className="campus-photo" src="/bazaar/life-at-MRCAS.webp" width="1280" height="437" loading="lazy" decoding="async"
          alt="Students walking past a red-roofed building on the Manikam Ramaswami College of Arts and Science campus"/>
      </picture>
<div>
<p className="eyebrow">ABOUT MRCAS BAZAAR</p>
<h2>A marketplace with<br/>
<em>meaning.</em>
</h2>
<p>MRCAS Bazaar celebrates the creativity, entrepreneurial spirit and professional talents of students at Manikam Ramaswami College of Arts & Science.</p>
<p>Our platform brings student-created products and skill-based services together, creating opportunities to showcase abilities, gain practical business experience and connect with the community.</p>
<div className="pillrow">
<span>Creativity & innovation</span>
<span>Skill development</span>
<span>Digital transformation</span>
</div>
</div>
</section>
</>}
export function Footer(){
  return <footer><div className="footer-grid wrap">
      <div><h3>MRCAS Bazaar</h3>Where Student Creativity Meets Entrepreneurship.</div>
      <div><h4>Explore</h4>{links.map(([url,label])=><Link key={url} to={url}>{label}</Link>)}</div>
      <div><h4>Community</h4><Link to="/makers">Meet the makers</Link><Link to="/custom-order">Custom requests</Link></div>
      <div><h4>Customer</h4><Link to="/account">Account</Link><Link to="/track-order">Track order</Link></div>
    </div><div className="wrap footer-bottom">© MRCAS Bazaar. Online payments disabled.</div></footer>;
}
export default function HomePage(){
  return <><Introduction/><p className="wrap text-sm py-3 text-center" role="note">Interactive college demonstration. Prices and stock are illustrative, subject to college approval. Requests require team confirmation. No online payments.</p><ShopPage/><ServicesPage/>
    <section id="contact" className="contact">
<div className="wrap contact-inner">
<div>
<p className="eyebrow">GET IN TOUCH</p>
<h2>Connect with the<br/>
<em>MRCAS community.</em>
</h2>
<p>Manikam Ramaswami College of Arts & Science</p>
</div>
<div className="contact-card">
<h3>MRCAS Bazaar</h3>
<p>
<strong>College contact</strong>
<br/>Pamban Swamy Nagar, Thiruparankundram, Madurai – 625005, Tamil Nadu, India</p>
<p>
<a href="tel:+919363486088">+91 93634 86088</a>
<br/>
<a href="mailto:info@mrcas.edu.in">info@mrcas.edu.in</a>
</p>
<a className="text-btn" href="https://mrcas.edu.in/contact-mrcas/" target="_blank" rel="noopener noreferrer">Official college contact page</a>

</div>
</div>
</section>
    <Footer/>
  </>
}
