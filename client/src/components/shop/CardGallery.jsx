import {productPhotos} from '../../utils/catalogue';
import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import SmartImage from '../common/SmartImage';

export default function CardGallery({ product, onView, cardMode = true, linkState, onNavigate }) {
  const photos = productPhotos(product);
  const [index, setIndex] = useState(0);
  const start = useRef(null);
  const swiped = useRef(false);

  useEffect(() => {
    setIndex(0);
  }, [product.id]);

  const current = index % photos.length;
  const photo = photos[current] || {};
  const imgSrc = cardMode ? (photo.thumbnail || photo.url || photo.src || product.image) : (photo.url || photo.src || product.image);

  function finish(e) {
    if (!start.current || photos.length < 2) return;
    const dx = e.changedTouches[0].clientX - start.current.clientX;
    const dy = e.changedTouches[0].clientY - start.current.clientY;
    start.current = null;
    if (Math.abs(dx) > 32 && Math.abs(dx) > Math.abs(dy)) {
      swiped.current = true;
      setIndex((current + photos.length + Math.sign(-dx)) % photos.length);
    }
  }

  const move = (e, step) => {
    e.preventDefault();
    e.stopPropagation();
    setIndex((current + photos.length + step) % photos.length);
  };

  return (
    <div
      className="relative aspect-[4/3] bg-white overflow-hidden"
      onKeyDown={(e) => {
        if (['ArrowRight', 'ArrowLeft'].includes(e.key) && photos.length > 1) {
          e.preventDefault();
          setIndex((current + photos.length + (e.key === 'ArrowRight' ? 1 : -1)) % photos.length);
        }
      }}
    >
      <Link
        to={'/product/' + product.slug}
        state={linkState}
        tabIndex={onNavigate ? -1 : undefined}
        aria-label={`View ${product.name}`}
        className="block h-full touch-pan-y"
        onPointerDown={() => { swiped.current = false; }}
        onTouchStart={(e) => { start.current = e.touches[0]; }}
        onTouchEnd={finish}
        onClick={(e) => {
          if (swiped.current && e.detail) e.preventDefault();
          else if (onView) { e.preventDefault(); onView(); }
          else if (onNavigate) onNavigate(e);
          swiped.current = false;
        }}
      >
        <SmartImage
          key={imgSrc}
          src={imgSrc}
          alt={photo.alt || product.name}
          width={photo.width}
          height={photo.height}
          fallbackLabel={product.category}
          loading="lazy"
          decoding="async"
          className="absolute inset-0 w-full h-full object-contain transition-transform duration-300"
        />
      </Link>
      {photos.length > 1 && (
        <>
          {[-1, 1].map((step) => (
            <button
              key={step}
              type="button"
              aria-label={step < 0 ? 'Previous photo' : 'Next photo'}
              onClick={(e) => move(e, step)}
              className={
                'absolute top-1/2 -translate-y-1/2 size-8 grid place-items-center rounded-full bg-white/90 text-midnight shadow hover:bg-white ' +
                (step < 0 ? 'left-1.5' : 'right-1.5')
              }
            >
              {step < 0 ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
            </button>
          ))}
          <div className="absolute bottom-1.5 left-1/2 -translate-x-1/2 flex items-center rounded-full bg-white/95 shadow px-2 text-[11px] text-midnight">
            {photos.map((_, i) => (
              <button
                type="button"
                key={i}
                aria-label={'Show photo ' + (i + 1)}
                aria-pressed={i === current}
                className="py-1.5 px-1"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setIndex(i);
                }}
              >
                <span className={'block size-1.5 rounded-full ' + (i === current ? 'bg-midnight' : 'bg-sand')} />
              </button>
            ))}
            <span className="ml-1" aria-live="polite">{current + 1}/{photos.length}</span>
          </div>
        </>
      )}
    </div>
  );
}
