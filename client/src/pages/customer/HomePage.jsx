import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, ChevronLeft, ChevronRight } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import SmartImage from '../../components/common/SmartImage';

const CATEGORY_CARDS = [
  {
    name: 'Home Décor',
    slug: 'home-decor',
    to: '/shop/home-decor',
    image: '/images/jute-runner.svg',
  },
  {
    name: 'Accessories',
    slug: 'accessories',
    to: '/shop/accessories',
    image: '/images/kundan-bangles.svg',
  },
  {
    name: 'Others',
    slug: 'others',
    to: '/shop/others',
    image: '/images/handpainted-saree.svg',
  },
  {
    name: 'Services',
    slug: 'services',
    to: '/services',
    image: '/images/services-mehandi.svg',
  },
];

export default function HomePage() {
  const { offers } = useStore();
  const scrollRef = useRef(null);
  const [activeDot, setActiveDot] = useState(0);

  const handleTrackScroll = () => {
    const el = scrollRef.current;
    if (!el || !el.firstElementChild) return;
    const cardWidth = el.firstElementChild.getBoundingClientRect().width + 12;
    const index = Math.round(el.scrollLeft / Math.max(1, cardWidth));
    setActiveDot(Math.min(offers.length - 1, Math.max(0, index)));
  };

  const scrollOffers = (direction) => {
    const el = scrollRef.current;
    if (!el) return;
    const step = Math.max(260, el.clientWidth * 0.72);
    el.scrollBy({ left: direction * step, behavior: 'smooth' });
  };

  const scrollToOffer = (index) => {
    const el = scrollRef.current;
    if (!el || !el.children[index]) return;
    el.scrollTo({
      left: el.children[index].offsetLeft - 4,
      behavior: 'smooth',
    });
  };

  return (
    <div className="max-w-7xl mx-auto px-3 sm:px-6 lg:px-8 py-5 sm:py-8 space-y-8 sm:space-y-10 overflow-x-hidden">
      {/* 1. OFFERS SECTION (Positioned ABOVE Main Product/Category Section) */}
      <section aria-labelledby="offers-heading" className="space-y-3 sm:space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h1 id="offers-heading" className="text-lg sm:text-2xl font-bold text-navy-950">
              Offers
            </h1>
            <p className="text-xs sm:text-sm text-slate-500">
              Student-crafted deals &amp; campus specials
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => scrollOffers(-1)}
              className="hidden sm:inline-flex h-9 w-9 items-center justify-center rounded-full border border-slate-200 bg-white text-navy-900 hover:bg-navy-50 transition-colors"
              aria-label="Scroll offers left"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => scrollOffers(1)}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-navy-800/20 bg-navy-800 text-white hover:bg-navy-700 transition-colors shadow-xs"
              aria-label="Scroll offers right"
              title="More offers"
            >
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Horizontal Scrollable Offer Cards (Mobile shows 1 complete card + peek of next) */}
        <div className="relative">
          <div
            ref={scrollRef}
            onScroll={handleTrackScroll}
            className="flex gap-3 sm:gap-4 overflow-x-auto scroll-smooth snap-x snap-mandatory no-scrollbar pb-1 touch-pan-x"
          >
            {offers.map((offer) => (
              <Link
                key={offer.id}
                to={offer.to}
                className={`group shrink-0 snap-start w-[82%] sm:w-[60%] md:w-[46%] lg:w-[32%] rounded-2xl bg-gradient-to-br ${offer.accent} text-white p-4 sm:p-5 flex items-center justify-between gap-3 shadow-sm hover:shadow-md transition-all`}
              >
                <div className="space-y-2 min-w-0 flex-1">
                  <span className="inline-block px-2.5 py-0.5 rounded-full bg-white/15 text-white text-[10px] sm:text-[11px] font-semibold uppercase tracking-wider">
                    {offer.badge}
                  </span>
                  <h2 className="font-bold text-sm sm:text-base leading-snug line-clamp-2">
                    {offer.title}
                  </h2>
                  <p className="text-xs text-slate-200 line-clamp-2">{offer.subtitle}</p>
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-white pt-1 group-hover:underline">
                    {offer.cta} <ChevronRight className="h-3.5 w-3.5" />
                  </span>
                </div>

                <div className="h-20 w-20 sm:h-24 sm:w-24 rounded-xl overflow-hidden bg-white shrink-0 border border-white/20">
                  <SmartImage
                    src={offer.image}
                    alt={offer.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  />
                </div>
              </Link>
            ))}
          </div>

          {/* Pagination Dots */}
          <div className="flex items-center justify-center gap-1.5 pt-3">
            {offers.map((offer, idx) => (
              <button
                key={offer.id}
                type="button"
                onClick={() => scrollToOffer(idx)}
                aria-label={`Go to offer ${idx + 1}`}
                className={`h-2 rounded-full transition-all ${
                  activeDot === idx ? 'w-6 bg-navy-800' : 'w-2 bg-slate-300 hover:bg-slate-400'
                }`}
              />
            ))}
          </div>
        </div>
      </section>

      {/* 2. MAIN PRODUCT / CATEGORY SECTION (4 Square Cards: 4x1 Desktop, 2x2 Mobile) */}
      <section aria-labelledby="categories-heading" className="space-y-3 sm:space-y-4">
        <div className="flex items-center justify-between gap-2">
          <h2 id="categories-heading" className="text-lg sm:text-2xl font-bold text-navy-950">
            Shop by Category
          </h2>
          <Link
            to="/shop"
            className="text-xs sm:text-sm font-semibold text-navy-800 hover:underline inline-flex items-center gap-1"
          >
            View all <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-5">
          {CATEGORY_CARDS.map((cat) => (
            <Link
              key={cat.slug}
              to={cat.to}
              className="group bg-white border border-slate-200 rounded-2xl overflow-hidden hover:border-navy-700/50 hover:shadow-md transition-all flex flex-col"
            >
              <div className="aspect-square w-full bg-slate-100 overflow-hidden">
                <SmartImage
                  src={cat.image}
                  alt={cat.name}
                  fallbackLabel={cat.name}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                />
              </div>
              <div className="p-3 sm:p-4 text-center bg-white border-t border-slate-100">
                <h3 className="font-bold text-sm sm:text-base text-navy-950 group-hover:text-navy-700 truncate">
                  {cat.name}
                </h3>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </div>
  );
}
