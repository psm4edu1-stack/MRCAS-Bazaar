import {Guide,Steps} from './Guide';
import CampusHero from './CampusHero';
import {Link,useLocation} from 'react-router-dom';
import {ArrowRight} from 'lucide-react';
import ShopPage from './ShopPage';
import ServicesPage from './ServicesPage';

import './bazaar.css';

const links=[['/','Home'],['/about','About'],['/shop','Shop'],['/services','Services'],['/contact','Contact']];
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
