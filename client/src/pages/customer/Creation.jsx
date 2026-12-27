import {availability,optionLimit,remainingStock,stockLimit} from '../../utils/catalogue';
import { useState, useRef } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { useStore } from '../../context/StoreContext';
import { formatINR } from '../../utils/formatters';
import CardGallery from '../../components/shop/CardGallery';

export default function Creation({ product: p, similar=false }) {
  const { cart, addToCart, isWishlisted, toggleWishlist } = useStore();
  const options = useRef(null);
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
  const choose = p.colours?.length > 1 || p.sizes?.length > 1 || p.customisable;

  const remaining = choose ? remainingStock(p,cart) : optionLimit(p,cart,p.colours?.[0],p.sizes?.[0]);

  async function add(form) {
    if (!remaining || saving) return;
    setSaving(true);
    try {
      const added = await addToCart(p, {
        qty: 1,
        selectedColour:form?.get('colour') || p.colours?.[0] || '',
        selectedSize:form?.get('size') || p.sizes?.[0] || '',
        personalisationNote:form?.get('note')?.trim() || '',
      });
      if (added) options.current?.close();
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
        <div className="card-price">
          <span className="price">{formatINR(p.price)}</span>
        </div>
        <span className="card-stock">{availability(p)}</span>
        {!p.readOnly && <div className="card-actions">
          <button type="button" className="button primary" aria-busy={saving}
            disabled={!remaining || saving} onClick={()=>choose ? options.current.showModal() : add()}>
            {saving ? 'Adding...' : !stockLimit(p) ? 'Unavailable' : !remaining ? 'Cart at limit' : 'Add to Cart'}
          </button>
          {choose && <dialog ref={options} className="card-options" aria-label={'Options for '+p.name}>
            <form onSubmit={e=>{e.preventDefault();add(new FormData(e.currentTarget))}}>
              <h3>{p.name}</h3>
              {p.colours?.length>1 && <label>Colour<select className="market-field" name="colour">
                {p.colours.map(c=><option key={c}>{c}</option>)}
              </select></label>}
              {p.sizes?.length>1 && <label>Size<select className="market-field" name="size">
                {p.sizes.map(size=><option key={size}>{size}</option>)}
              </select></label>}
              {p.customisable && <label>Personalisation (optional)<input className="market-field" name="note" maxLength={240}/></label>}
              <button className="button primary" disabled={saving || !remaining}>Add to Cart</button>
              <button type="button" className="button secondary" onClick={()=>options.current.close()}>Cancel</button>
            </form>
          </dialog>}
        </div>}
      </div>
    </article>
  );
}
