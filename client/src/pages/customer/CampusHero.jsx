import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronDown, Pause, Play } from 'lucide-react';
import './CampusHero.css';
import {useStore} from '../../context/StoreContext';
import {deal,listed} from '../../../../shopping.mjs';

// Reuse the optimized 600px card WebPs (no duplicate showcase JPEGs) and optimized service WebPs.
const showcaseToPhoto = { 1: 6, 2: 7, 3: 14, 4: 3, 5: 1, 6: 2, 7: 4, 8: 5, 9: 8, 10: 9, 11: 13, 12: 11, 13: 12, 14: 10 };
const product = (number, alt) => ({ src: `/photos/${showcaseToPhoto[number]}-small.webp`, alt });
const service = (name, alt) => ({ src: `/bazaar/${name}.webp`, alt: alt + ' styling example' });

const arch = [
  product(3, 'Gold-tone pearl jewellery set'),
  product(9, 'Blue stone necklace and matching earrings'),
  service('mehendi', 'Mehendi'),
  product(5, 'Embroidered denim accessories'),
  product(12, 'Multi-layer pearl waist chain'),
  product(7, 'Fabric coasters with embroidered details'),
  service('hair-do', 'Hair'),
  product(14, 'Denim jewellery with yellow stones'),
  product(2, 'Crystal beaded bracelets'),
];
const inset = [
  product(11, 'Swan and peacock cushion covers'),
  product(8, 'Hand-embroidered fabric coasters'),
  product(4, 'Three decorative rings'),
  service('saree', 'Saree pre-pleating'),
  product(1, 'Handmade bracelet set'),
  product(10, 'Wire-wrapped blue stone jewellery'),
  product(6, 'Denim necklace and accessories'),
  service('nail-art', 'Nail art'),
  product(13, 'Pearl waist chain with decorative centrepiece'),
];

// Keep each pair together until both images have decoded.
function Showcase({ paused, onToggle, slides }) {
  const [available, setAvailable] = useState(slides);
  const [current, setCurrent] = useState(null);
  const [previous, setPrevious] = useState(null);
  const [decoded, setDecoded] = useState([]);
  const [due, setDue] = useState(false);
  const next = available[(available.indexOf(current) + 1) % available.length];

  useEffect(() => {
    if (paused || !current) return;
    const timer = setTimeout(() => setDue(true), 3500);
    return () => clearTimeout(timer);
  }, [paused, current]);

  // Switch both frames together only when their next images are ready.
  useEffect(() => {
    if (!next || next === current || (current && (paused || !due))) return;
    if (!next.every((photo) => decoded.includes(photo))) return;
    setPrevious(current);
    setCurrent(next);
    setDue(false);
    setDecoded(available.length === 2 && current ? current : []);
  }, [current, next, decoded, due, paused, available]);

  useEffect(() => {
    if (!previous) return;
    const timer = setTimeout(() => setPrevious(null), 800);
    return () => clearTimeout(timer);
  }, [previous]);

  function skip(photo) {
    setAvailable((list) => list.filter((pair) => !pair.includes(photo)));
  }

  const layers = [previous, current, next].filter((pair, i, list) => pair && list.indexOf(pair) === i);
  return (
    <div className="hero-showcase" role="group" aria-label="Student products and styling examples">
      {['arch', 'inset-photo'].map((shape, index) => (
        <div key={shape} className={'photo-frame ' + shape}>
          {!available.length && <span>Photos unavailable</span>}
          {layers.map((pair, layerIdx) => {
            const photo = pair[index];
            const isFirst = !current && pair === next;
            return (
              <img
                key={`${shape}-${layerIdx}-${photo.src}`}
                src={photo.src}
                alt={pair === current ? photo.alt : ''}
                className={pair === current ? 'visible-photo' : pair === previous ? 'last-photo' : 'queued-photo'}
                loading={isFirst || pair === current ? 'eager' : 'lazy'}
                decoding={isFirst ? 'sync' : 'async'}
                onError={() => skip(photo)}
                onLoad={(event) => {
                  const img = event.currentTarget;
                  img.decode().then(
                    () => setDecoded((list) => (list.includes(photo) ? list : [...list, photo])),
                    () => skip(photo)
                  );
                }}
              />
            );
          })}
        </div>
      ))}
      <button
        className="hero-circle playback"
        aria-label={paused ? 'Resume slideshow' : 'Pause slideshow'}
        onClick={onToggle}
      >
        {paused ? <Play size={18} /> : <Pause size={18} />}
      </button>
    </div>
  );
}

export default function CampusHero() {
  const {products}=useStore();
  const ready=products.filter(p=>listed(p)&&p.stockQty>0);
  const offers=ready.filter(p=>deal(p));
  const picks=ready.filter(p=>p.featured);
  const highlights=(offers.length?offers:picks.length?picks:ready).map(p=>({
    src:p.images?.[0]?.thumbnail||p.images?.[0]?.url||p.image,alt:p.name
  })).filter(p=>p.src);
  const photos=[...arch,...inset];
  const slides=photos.map((photo,i)=>{
    const options=highlights.filter(h=>h.src.replace(/-(small|thumb)\./,'.')!==photo.src.replace(/-(small|thumb)\./,'.'));
    return [photo,options[i%options.length]||arch.find(p=>p.src!==photo.src && p.src.startsWith("/photos/"))];
  });
  const [paused, setPaused] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const preference = matchMedia('(prefers-reduced-motion: reduce)');
    const change = () => setPaused(preference.matches);
    preference.addEventListener('change', change);
    return () => preference.removeEventListener('change', change);
  }, []);
  return (
    <section id="home" data-nav-section="/" className="hero">
      <div className="wrap hero-inner">
        <div className="hero-right">
          <Showcase key={JSON.stringify(highlights)} slides={slides} paused={paused} onToggle={() => setPaused(!paused)} />
          <div className="hero-copy">
            <h1>Handcrafted Products &amp; Styling Services</h1>
            <h2>By the Students of MRCAS</h2>
            <p>Supporting student creativity and entrepreneurship.</p>
          </div>
          <div className="hero-actions actions">
            <Link className="button primary" to="/shop">Shop Now</Link>
            <Link className="button secondary" to="/services">Explore Services</Link>
          </div>
        </div>
      </div>
      <Link className="hero-circle scroll-about" to="/about" aria-label="Scroll down to About">
        <ChevronDown />
      </Link>
    </section>
  );
}
