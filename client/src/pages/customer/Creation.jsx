import {Price} from './Guide';
import {optionLimit,remainingStock,stockLimit} from '../../utils/catalogue';
import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../../context/StoreContext';
import CardGallery from '../../components/shop/CardGallery';

export default function Creation({ product: p, similar=false }) {
  const { cart, addToCart, isWishlisted, toggleWishlist, reviews } = useStore();
  const score=reviews?.find(r=>r.product===String(p.id));
  const location = useLocation();
  const [saving, setSaving] = useState(false);

  const navigate = useNavigate();
  const linkState = similar ? location.state : { fromShop: '/shop' };
  function saveShopContext(event) {
    if (!location.pathname.startsWith('/shop') || event.button !== 0 ||
        event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    navigate('/product/'+p.slug, {state:{
      fromShop: location.pathname + location.search,
      returnY: window.scrollY,
      filtersOpen: document.getElementById('shop-controls')?.dataset.open === 'true'
    }});
  }
  const saved = isWishlisted(p.id);
  const choose = p.colours?.length > 1 || p.sizes?.length > 1;

  const remaining = choose ? remainingStock(p,cart) : optionLimit(p,cart,p.colours?.[0],p.sizes?.[0]);

  async function add() {
    if (!remaining || saving) return;
    setSaving(true);
    try {
      await addToCart(p, {
        qty: 1,
        selectedColour: p.colours?.[0] || '',
        selectedSize: p.sizes?.[0] || '',
      });
    } finally {
      setSaving(false);
    }
  }

  function handleWishlist(e) {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(p.id);
  }

  return (
    <article className={'product shopping-card'+(similar?' pdp-similar-card':'')}>
      <div className="photo-wrap">
        <CardGallery product={p} linkState={linkState} onNavigate={saveShopContext} />
        {!p.readOnly && (
          <button
            type="button"
            className="save"
            aria-label={'Wishlist ' + p.name}
            aria-pressed={saved}
            onClick={handleWishlist}
          >
            {saved ? '♥' : '♡'}
          </button>
        )}
      </div>
      <div className="product-info">
        <h3 title={p.name}>
          <Link to={'/product/' + p.slug} state={linkState} onClick={saveShopContext} className="product-title-link">
            {p.name}
          </Link>
        </h3>
        {score&&<small>★ {score.average.toFixed(1)} ({score.count})</small>}
        <div className="card-price">
          <span className="price"><Price item={p}/></span>
        </div>
        {!stockLimit(p)&&<span className="card-stock">Out of stock</span>}
        <div className="card-actions">
          <Link className="button secondary" to={'/product/'+p.slug} state={linkState} onClick={saveShopContext}>View Details</Link>
          <button type="button" className="button primary" aria-busy={saving}
            disabled={p.readOnly || !remaining || saving}
            onClick={() => choose ? navigate('/product/' + p.slug, { state: linkState }) : add()}>
            {saving ? 'Adding...' : !stockLimit(p) ? 'Unavailable' : !remaining ? 'Cart at limit' : 'Add to Cart'}
          </button>
        </div>
      </div>
    </article>
  );
}
