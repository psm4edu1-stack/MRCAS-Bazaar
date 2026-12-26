import { useLayoutEffect, useRef } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronDown } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import MakersPage from './MakersPage';
import ServicesSection from './ServicesPage';
import ShopPage from './ShopPage';

export default function HomePage() {
  const { submissionsDisabled } = useStore();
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

      <section id="store-about" data-nav-section="/about" aria-label="About MRCAS Bazaar">
        <MakersPage />
      </section>

      <ShopPage />

      <div className="store-home">
      <ServicesSection embedded />

      <section className="grid items-center bg-ice md:grid-cols-2">
        <img src="/images/hero/pearl-waist-chain.jpg" width="1379" height="920" loading="lazy"
          className="w-full" alt="Scalloped pearl waist chain on a dress form" />
        <div className="p-7 sm:p-12 lg:p-16">
          <h2>Have something special in mind?</h2>
          <p className="my-5 max-w-md leading-relaxed text-charcoal">
            {submissionsDisabled
              ? 'Custom order requests are temporarily unavailable during this preview. Explore our student-made collection above.'
              : 'Share a colour, a sketch or an occasion with our student makers and request a piece of your own.'}
          </p>
          {submissionsDisabled ? (
            <span className="inline-flex items-center px-5 py-3 rounded-lg bg-sand/70 text-midnight/75 text-sm font-semibold cursor-not-allowed">
              Custom orders unavailable in preview
            </span>
          ) : (
            <Link className="brand-button primary" to="/custom-order">Create a custom order <ArrowRight size={16} /></Link>
          )}
        </div>
      </section>


      </div>
    </>
  );
}
