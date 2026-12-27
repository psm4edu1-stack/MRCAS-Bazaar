import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../../context/StoreContext';
import { formatINR } from '../../utils/formatters';
import CardGallery from '../../components/shop/CardGallery';

export default function Creation({ product: p }) {
  const { addToCart, isWishlisted, toggleWishlist } = useStore();
  const navigate = useNavigate();
  const location = useLocation();
  const [saving, setSaving] = useState(false);

  const saveShopContext = () => {
    if (!location.pathname.startsWith('/shop')) return;
    try {
      sessionStorage.setItem('mrcas:last-shop', JSON.stringify({
        path: location.pathname + location.search,
        returnY: window.scrollY,
      }));
    } catch {}
  };

  const linkState = location.pathname.startsWith('/shop')
    ? { fromShop: location.pathname + location.search }
    : { fromShop: '/shop' + location.search };

  const limit = p.type === 'ready' ? Math.min(50, Number(p.stockQty) || 0) : 50;
  const saved = isWishlisted(p.id);
  const needsSelection = (p.colours?.length || 0) > 1 || (p.sizes?.length || 0) > 1 || p.customisable;

  async function handleAdd(e) {
    e.preventDefault();
    e.stopPropagation();
    if (needsSelection) {
      saveShopContext();
      navigate('/product/' + p.slug, { state: linkState });
      return;
    }
    setSaving(true);
    try {
      const selectedColour = p.colours?.length === 1 ? p.colours[0] : undefined;
      const selectedSize = p.sizes?.length === 1 ? p.sizes[0] : undefined;
      await addToCart(p, { qty: 1, selectedColour, selectedSize });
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
    <article className="product">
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
        <div className="card-price">
          <span className="price">{formatINR(p.price)}</span>
        </div>
        <div className="card-actions">
          <Link className="button secondary" to={'/product/' + p.slug} state={linkState} onClick={saveShopContext}>
            View Details
          </Link>
          {!p.readOnly && (
            <button
              type="button"
              className="button primary"
              aria-busy={saving}
              disabled={!limit || saving}
              onClick={handleAdd}
            >
              {saving ? 'Adding...' : 'Add to Cart'}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
