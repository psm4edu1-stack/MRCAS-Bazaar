import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import ProductCard from '../../components/shop/ProductCard';

export default function WishlistPage() {
  const { products, wishlist, moveToCart, toggleWishlist, dataMode, backendError } = useStore();
  const savedProducts = products.filter((p) => wishlist.includes(p.id));

  if(dataMode==='connecting') return <p className="p-8" role="status">Loading products...</p>;
  if(backendError && !products.length) return <p className="p-8" role="alert">Catalogue unavailable. Retrying...</p>;
  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="eyebrow mb-3">Saved creations</p>
          <h1 className="text-2xl sm:text-3xl font-semibold text-midnight">My Wishlist</h1>
          <p className="text-sm text-charcoal mt-1">
            Handmade items you saved for later ({savedProducts.length})
          </p>
        </div>
        {savedProducts.length > 0 && <Link to="/shop" className="shrink-0 py-3 text-sm text-midnight underline decoration-gold underline-offset-8">Continue shopping</Link>}
      </div>

      {wishlist.filter(id=>!savedProducts.some(p=>p.id===id)).map(id=>
        <p key={id}>This item is no longer available. <button className="underline" onClick={()=>toggleWishlist(id)}>Remove</button></p>)}
      {wishlist.length === 0 ? (
        <div className="bg-porcelain border border-sand rounded-2xl p-12 text-center space-y-4">
          <div className="h-14 w-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <Heart className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-semibold text-midnight">Your wishlist is empty</h2>
          <p className="text-sm text-charcoal max-w-md mx-auto">
            Tap the heart icon on any craft or accessory to save your favourites here.
          </p>
          <Link
            to="/shop"
            className="inline-block px-6 py-3 rounded-xl bg-midnight hover:bg-deep-navy text-white! text-sm font-semibold"
          >
            Explore products
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {savedProducts.map((product) => (
            <div key={product.id}><ProductCard product={product} />
              {product.type!=='service' && <button className="market-action mt-2 w-full"
                disabled={product.type==='ready' && !(product.stockQty>0)} onClick={()=>moveToCart(product)}>Move to cart</button>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
