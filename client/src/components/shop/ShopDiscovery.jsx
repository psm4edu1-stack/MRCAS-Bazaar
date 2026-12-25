import { Link } from 'react-router-dom';
import { Gem, House, Palette, Scissors, Sparkles, Tag } from 'lucide-react';

export const PRODUCT_CATEGORIES = [
  { name: 'Home Décor', slug: 'home-decor', Icon: House },
  { name: 'Accessories', slug: 'accessories', Icon: Gem },
  { name: 'Others', slug: 'others', Icon: Sparkles },
];

export const OFFERS_CATEGORY = { name: 'Offers', slug: 'offers', Icon: Tag };

export function CategoryNav({ categories = PRODUCT_CATEGORIES, activeCategory, selectCategory, onCustom }) {
  return (
    <nav aria-label="Product categories" className="category-strip">
      <ul className="grid grid-cols-3 items-start gap-x-1 gap-y-2 min-[420px]:grid-cols-[1fr_auto_1fr_1fr_auto_1fr] sm:flex sm:flex-wrap sm:justify-center sm:gap-5 md:gap-9 xl:gap-14">
        {[
          ...categories,
          { name: 'Custom Order', slug: 'custom-order', Icon: Palette },
          { name: 'Services', slug: 'services', Icon: Scissors },
          OFFERS_CATEGORY,
        ].map(({ name, slug, Icon = Sparkles }) => {
          const active = activeCategory?.slug === slug;
          const className = 'group flex flex-col items-center gap-2.5 w-full sm:min-w-[68px] text-center pb-3';
          const content = (
            <>
              <Icon aria-hidden="true" className="size-7 sm:size-8 text-midnight group-hover:text-gold group-focus-visible:text-gold transition-colors duration-200" strokeWidth={1.5} />
              <span className="text-[11px] sm:text-sm font-medium sm:tracking-wide text-espresso">{name}</span>
              <span aria-hidden="true" className={`h-[2px] w-8 rounded-full bg-gold transition-opacity group-hover:opacity-100 ${active ? 'opacity-100' : 'opacity-0'}`} />
            </>
          );
          return (
            <li key={slug} className="min-w-11 sm:shrink-0">
              {slug === 'services' ? <Link to="/services" className={className}>{content}</Link> : (
                <button type="button" className={className} aria-current={active ? 'page' : undefined}
                  onClick={slug === 'custom-order' ? onCustom : () => selectCategory(active ? '' : slug)}>
                  {content}
                </button>
              )}
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
