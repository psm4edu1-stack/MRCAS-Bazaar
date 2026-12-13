import { Link } from 'react-router-dom';
import { Heart } from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import ProductCard from '../../components/shop/ProductCard';

export default function WishlistPage() {
  const { products, wishlist } = useStore();
  const savedProducts = products.filter((p) => wishlist.includes(p.id));

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl sm:text-3xl font-bold text-navy-950">My Wishlist</h1>
          <p className="text-sm text-slate-600 mt-1">
            Handmade items you saved for later ({savedProducts.length})
          </p>
        </div>
      </div>

      {savedProducts.length === 0 ? (
        <div className="bg-white border border-slate-200 rounded-2xl p-12 text-center space-y-4">
          <div className="h-14 w-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <Heart className="h-7 w-7" />
          </div>
          <h2 className="text-lg font-bold text-navy-950">Your wishlist is empty</h2>
          <p className="text-sm text-slate-600 max-w-md mx-auto">
            Tap the heart icon on any craft or accessory to save your favourites here.
          </p>
          <Link
            to="/shop"
            className="inline-block px-6 py-3 rounded-xl bg-navy-800 hover:bg-navy-700 text-white text-sm font-semibold"
          >
            Explore products
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4 sm:gap-6">
          {savedProducts.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      )}
    </div>
  );
}
