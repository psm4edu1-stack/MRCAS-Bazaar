import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import SmartImage from '../../components/common/SmartImage';
import ShopPage from './ShopPage';

function TextLink({ to, children }) {
  return (
    <Link to={to} className="inline-flex min-h-11 items-center gap-3 text-sm font-semibold text-cobalt hover:underline underline-offset-4">
      {children} <ArrowRight size={16} aria-hidden="true" />
    </Link>
  );
}

export default function HomePage() {
  const heroRef = useRef(null);
  useLayoutEffect(() => {
    const hero = heroRef.current;
    const story = hero.querySelector('.studio-story');
    // Finish the fade before the card reaches the sticky header, even after font reflow.
    const measure = () => {
      const end = Math.max(1, story.offsetTop);
      hero.style.setProperty('--story-start', Math.max(0, end - 100) + 'px');
      hero.style.setProperty('--story-end', end + 'px');
      hero.style.setProperty('--hero-end', hero.offsetHeight + 'px');
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(hero);
    observer.observe(story);
    return () => observer.disconnect();
  }, []);
  const { products, makers, services, dataMode } = useStore();
  const active = products.filter(p => p.status === 'active' && p.categorySlug !== 'services');
  const profiles = makers.filter(m => m.consentGiven === true).slice(0, 3);

  return (
    <>
      <section ref={heroRef} data-nav-section="/" aria-labelledby="studio-title" className="studio-hero">
        <img className="studio-backdrop" src="/images/hero/studio-craft-flatlay.png"
          alt="Teal yarn, terracotta thread, crocheted lace and a carved wooden printing block on charcoal stone" fetchPriority="high" />
        <div className="studio-story">
          <p className="eyebrow">A creative initiative by MRCAS</p>
          <h1 id="studio-title">Every Creation <br /><em>Has a Story.</em></h1>
          <p>Discover handmade pieces and creative services by students of Manikam Ramaswami College of Arts and Science, Madurai.</p>
          <div className="studio-actions">
            <Link to="/shop" className="brand-button primary">Shop <ArrowRight size={16} aria-hidden="true" /></Link>
            <Link to="/about" className="brand-button primary"> About Us <ArrowRight size={16} aria-hidden="true" /></Link>
          </div>
        </div>
        <Link className="studio-down" to="/shop" aria-label="Scroll to shop by category">
          <ChevronDown size={26} aria-hidden="true" />
        </Link>
      </section>

      <ShopPage />

      <div className="store-home">
      {services.length > 0 && (
        <section id="creative-services" data-nav-section="/services" aria-labelledby="creative-services-heading" className="bg-ice">
          <div className="home-section">
            <div className="home-heading">
              <h2 id="creative-services-heading">Creative services</h2>
              <TextLink to="/services">All services</TextLink>
            </div>
            <div className="grid grid-cols-2 gap-5 lg:grid-cols-4">
              {services.slice(0, 4).map(service => (
                <Link key={service.id || service.name} to={'/services?service=' + encodeURIComponent(service.name)}
                  className="group flex flex-col items-start">
                  <SmartImage src={service.image} alt={service.name} className="aspect-[4/3] w-full bg-porcelain object-contain" />
                  <h3 className="mt-4 mb-3 text-2xl font-semibold">{service.name}</h3>
                  <span className="mt-auto inline-flex items-center gap-2 text-sm font-semibold text-cobalt group-hover:underline">
                    Book service <ArrowRight size={15} />
                  </span>
                </Link>
              ))}
            </div>
          </div>
        </section>
      )}

      {profiles.length > 0 && (
        <section data-nav-section="/about" className="home-section">
          <div className="home-heading">
            <div>
              <h2>Meet the makers</h2>
              {dataMode !== 'supabase' && <p className="mt-2 text-xs text-charcoal">Sample student profiles</p>}
            </div>
            <TextLink to="/about#meet-makers-heading">All makers</TextLink>
          </div>
          <div className="grid gap-7 md:grid-cols-3">
            {profiles.map(maker => (
              <article key={maker.id} className="border-t border-sand pt-5">
                <div className="mb-3 flex items-center gap-4">
                  {maker.photoUrl && <img loading="lazy" src={maker.photoUrl} alt={maker.name} className="size-16 rounded-full object-cover" />}
                  <div>
                    <h3 className="text-2xl font-semibold">{maker.name}</h3>
                    <p className="text-xs text-cobalt">{maker.specialty}</p>
                  </div>
                </div>
                <p className="text-sm leading-relaxed text-charcoal">{maker.bio}</p>
                {active.some(item => item.makerId === maker.id) &&
                  <TextLink to={'/shop?maker=' + encodeURIComponent(maker.id)}>Shop their work</TextLink>}
              </article>
            ))}
          </div>
        </section>
      )}

      <section data-nav-section="/shop" className="grid items-center bg-ice md:grid-cols-2">
        <img src="/images/hero/pearl-waist-chain.jpg" width="1379" height="920" loading="lazy"
          className="w-full" alt="Scalloped pearl waist chain on a dress form" />
        <div className="p-7 sm:p-12 lg:p-16">
          <p className="eyebrow mb-4">Made to order</p>
          <h2>Have something special in mind?</h2>
          <p className="my-5 max-w-md leading-relaxed text-charcoal">Share a colour, a sketch or an occasion with our student makers and request a piece of your own.</p>
          <Link className="brand-button primary" to="/custom-order">Create a custom order <ArrowRight size={16} /></Link>
        </div>
      </section>

      <section data-nav-section="/about" className="home-section text-center">
        <h2>Crafted with creativity. Curated with care.</h2>
        <p className="mx-auto my-4 max-w-2xl leading-relaxed text-charcoal">MRCAS Bazaar is the student marketplace of Manikam Ramaswami College of Arts and Science, Madurai. Students design, photograph and share their work while learning to run a business together.</p>
        <TextLink to="/about">Discover our story</TextLink>
      </section>
      </div>
    </>
  );
}
