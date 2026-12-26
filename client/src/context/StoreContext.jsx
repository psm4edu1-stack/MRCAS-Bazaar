import useShopping from './useShopping';
import { useCustomerAuth } from './CustomerAuth';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { apiRequest } from '../services/apiClient';
import { API_URL, STAGING_PREVIEW } from '../config/constants';
import {
  DEMO_BLOCKED_DATES,
  INITIAL_CATEGORIES,
  INITIAL_MAKERS,
  INITIAL_REVIEWS,
  OFFERS_DATA,
} from '../data/seedData';

const STORAGE_KEYS = {
  LAST_ORDER: 'mrcas_bazaar_v1_last_order',
  MY_ORDERS: 'mrcas_bazaar_v1_my_orders',
};

function readStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed ?? fallback;
  } catch {
    return fallback;
  }
}

function writeStorage(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (err) {
    console.warn(`LocalStorage write failed for ${key}:`, err);
  }
}

const DEFAULT_SERVICES = [
  {
    id: 'srv-1',
    name: 'Mehandi',
    slug: 'mehandi',
    image: '/images/services-mehandi.svg',
    description: 'Bridal, festive, and minimal organic henna art applied by trained CDFT students.',
    startingPrice: null,
    pricePlaceholder: 'Starting price: ₹ [TBD — Price Pending Confirmation]',
  },
  {
    id: 'srv-2',
    name: 'Nail Art',
    slug: 'nail-art',
    image: '/images/services-nailart.svg',
    description: 'Custom French tips, shimmer ombre, floral brush nail art, and reusable press-on sets.',
    startingPrice: null,
    pricePlaceholder: 'Starting price: ₹ [TBD — Price Pending Confirmation]',
  },
  {
    id: 'srv-3',
    name: 'Hair-do',
    slug: 'hair-do',
    image: '/images/services-hairdo.svg',
    description: 'Traditional bridal jadai, jasmine floral buns, and party curls for college & family events.',
    startingPrice: null,
    pricePlaceholder: 'Starting price: ₹ [TBD — Price Pending Confirmation]',
  },
  {
    id: 'srv-4',
    name: 'Saree Pre-pleating',
    slug: 'saree-pre-pleating',
    image: '/images/handpainted-saree.svg',
    description: 'Precision steam-ironed and box-folded shoulder & waist pleats ready for 3-minute draping.',
    startingPrice: null,
    pricePlaceholder: 'Starting price: ₹ [TBD — Price Pending Confirmation]',
  },
];

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [dataMode, setDataMode] = useState('connecting');
  const [backendError, setBackendError] = useState(null);

  const [categories, setCategories] = useState(INITIAL_CATEGORIES);
  const [products, setProducts] = useState([]);
  const [services, setServices] = useState(DEFAULT_SERVICES);
  const [offers, setOffers] = useState(OFFERS_DATA);
  const [makers, setMakers] = useState(INITIAL_MAKERS);
  const [reviews, setReviews] = useState(INITIAL_REVIEWS);
  const [blockedDates, setBlockedDates] = useState(DEMO_BLOCKED_DATES);
  const [settings, setSettings] = useState({
    deliveryFee: 60,
    upiId: '',
    whatsappNumber: '',
  });
  const [previewFlags, setPreviewFlags] = useState({
    purchasesDisabled: STAGING_PREVIEW,
    submissionsDisabled: STAGING_PREVIEW,
  });

  // Customer-session local state (cart, wishlist, recent order numbers placed by this shopper)
  const { requireLogin, session } = useCustomerAuth();
  const { cart:cartLines, wishlist:storedWishlist, shoppingLoading, shoppingError, retryShopping, update } = useShopping();
  const setCart = change => update('cart', typeof change === 'function' ? change : () => change);
  const setWishlist = change => update('wishlist', change);
  const cart = useMemo(() => {
    const prices = new Map(products.map(p => [p.id, p.price]));
    return cartLines.filter(line => prices.has(line.productId)).map(line => ({ ...line, price: prices.get(line.productId) ?? line.price }));
  }, [cartLines, products]);
  const wishlist = [...new Set(storedWishlist)].filter(id => products.some(p => p.id === id && p.status === 'active'));
  const customerId = session?.user.id;
  const ordersKey = STORAGE_KEYS.MY_ORDERS + ':' + customerId;
  const [recent, setRecent] = useState(null);
  const myRecentOrders = customerId
    ? recent?.id === customerId ? recent.orders : readStorage(ordersKey, [])
    : [];

  const refreshStorefront = useCallback(async () => {
    try {
      const data = await apiRequest('/storefront');
      setDataMode(data.dataMode || 'demo_store');
      setBackendError(null);
      if (Array.isArray(data.categories)) setCategories(data.categories);
      if (Array.isArray(data.products)) setProducts(data.products);
      if (Array.isArray(data.services)) setServices(data.services);
      if (Array.isArray(data.offers)) setOffers(data.offers);
      if (Array.isArray(data.makers)) setMakers(data.makers);
      if (Array.isArray(data.reviews)) setReviews(data.reviews);
      if (Array.isArray(data.blockedDates)) setBlockedDates(data.blockedDates);
      if (data.previewFlags) {
        setPreviewFlags({
          purchasesDisabled: STAGING_PREVIEW || Boolean(data.previewFlags.purchasesDisabled),
          submissionsDisabled: STAGING_PREVIEW || Boolean(data.previewFlags.submissionsDisabled),
        });
      }
      if (data.settings) setSettings(data.settings);
    } catch (err) {
      setBackendError(err.message);
      setDataMode('offline');
    }
  }, []);

  useEffect(() => {
    refreshStorefront();
    const onFocus = () => refreshStorefront();
    window.addEventListener('focus', onFocus);
    const interval = setInterval(refreshStorefront, 10000);
    const events =
      API_URL && typeof EventSource !== 'undefined'
        ? new EventSource(`${API_URL}/pricing-events`)
        : null;
    if (events) events.onmessage = refreshStorefront;
    return () => {
      events?.close();
      window.removeEventListener('focus', onFocus);
      clearInterval(interval);
    };
  }, [refreshStorefront]);

  // Expire cached discounts at midnight IST even between storefront refreshes.
  useEffect(() => {
    const end = Math.min(...products.filter(p => p.offerEndsAt).map(p => p.offerEndsAt));
    if (!Number.isFinite(end)) return;
    const timer = setTimeout(() => {
      setProducts(items => items.map(item => {
        if (!item.offerEndsAt || item.offerEndsAt > Date.now()) return item;
        const { originalPrice, offerEndsAt, discountPercent, ...product } = item;
        return { ...product, price: originalPrice };
      }));
    }, Math.min(2147483647, Math.max(0, end - Date.now())));
    return () => clearTimeout(timer);
  }, [products]);

  // Cart Actions
  const addToCart = useCallback(
    (product, { qty = 1, selectedSize = '', selectedColour = '', personalisationNote = '' } = {}) => {
      if (!requireLogin()) return;
      setCart((prev) => {
        const key = `${product.id}__${selectedSize}__${selectedColour}__${personalisationNote}`;
        const existingIndex = prev.findIndex((item) => item.cartKey === key);
        if (existingIndex >= 0) {
          const updated = [...prev];
          updated[existingIndex] = {
            ...updated[existingIndex],
            qty: updated[existingIndex].qty + qty,
          };
          return updated;
        }
        return [
          ...prev,
          {
            cartKey: key,
            productId: product.id,
            slug: product.slug,
            name: product.name,
            price: Number(product.price),
            image: product.image,
            category: product.category,
            qty,
            selectedSize: selectedSize || product.sizes?.[0] || '',
            selectedColour: selectedColour || product.colours?.[0] || '',
            personalisationNote,
          },
        ];
      });
    },
    [requireLogin, update]
  );

  const updateCartQty = useCallback((cartKey, newQty) => {
    setCart((prev) => {
      if (newQty <= 0) return prev.filter((item) => item.cartKey !== cartKey);
      return prev.map((item) => (item.cartKey === cartKey ? { ...item, qty: newQty } : item));
    });
  }, [requireLogin, update]);

  const removeFromCart = useCallback((cartKey) => {
    setCart((prev) => prev.filter((item) => item.cartKey !== cartKey));
  }, [requireLogin, update]);

  const clearCart = useCallback(() => setCart([]), [update]);

  // Wishlist Actions
  const toggleWishlist = useCallback((productId) => {
    if (!requireLogin()) return;
    setWishlist((prev) =>
      prev.includes(productId) ? prev.filter((id) => id !== productId) : [...prev, productId]
    );
  }, [requireLogin, update]);

  const isWishlisted = useCallback((productId) => wishlist.includes(productId), [wishlist]);

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.qty, 0), [cart]);
  const cartSubtotal = useMemo(
    () => cart.reduce((sum, item) => sum + Math.round(item.price * 100) * item.qty, 0) / 100,
    [cart]
  );
  const wishlistCount = wishlist.length;

  // Shared Backend API Actions
  const validateCoupon = useCallback(async (code, subtotal) => {
    const res = await apiRequest('/coupons/validate', {
      method: 'POST',
      body: JSON.stringify({ code, subtotal }),
    });
    return res.coupon;
  }, []);

  const placeOrder = useCallback(
    async ({ customerName, phone, email, pickupOnCampus, address, pincode, notes, couponCode }) => {
      const payload = {
        customerName: customerName.trim(),
        phone: phone.trim(),
        email: email.trim(),
        pickupOnCampus: Boolean(pickupOnCampus),
        address: pickupOnCampus ? '' : address.trim(),
        pincode: pickupOnCampus ? '' : pincode.trim(),
        notes: notes?.trim() || '',
        couponCode: couponCode?.trim() || '',
        items: cart.map((item) => ({
          productId: item.productId,
          qty: item.qty,
          selectedSize: item.selectedSize,
          selectedColour: item.selectedColour,
          personalisationNote: item.personalisationNote,
        })),
      };

      const res = await apiRequest('/orders', {
        method: 'POST',
        body: JSON.stringify(payload),
      });

      const createdOrder = res.order;
      writeStorage(STORAGE_KEYS.LAST_ORDER + ':' + customerId, createdOrder);
      const orders = [
        {
          orderNumber: createdOrder.orderNumber,
          phone: createdOrder.phone,
          total: createdOrder.total,
          orderStatus: createdOrder.orderStatus,
          createdAt: createdOrder.createdAt,
        },
        ...readStorage(ordersKey, []).slice(0, 9),
      ];
      writeStorage(ordersKey, orders);
      setRecent({ id:customerId, orders });
      setCart([]);
      refreshStorefront();
      return createdOrder;
    },
    [cart, refreshStorefront, update, customerId, ordersKey]
  );

  const trackOrder = useCallback(async (orderNumber, phone) => {
    const res = await apiRequest('/orders/track', {
      method: 'POST',
      body: JSON.stringify({ orderNumber, phone }),
    });
    return res.order;
  }, []);

  const submitCustomRequest = useCallback(async (form) => {
    const res = await apiRequest('/custom-requests', {
      method: 'POST',
      body: JSON.stringify(form),
    });
    return res.customRequest;
  }, []);

  const submitServiceBooking = useCallback(async (form) => {
    const res = await apiRequest('/bookings', {
      method: 'POST',
      body: JSON.stringify(form),
    });
    return res.booking;
  }, []);

  const getLastOrder = useCallback(() => customerId ? readStorage(STORAGE_KEYS.LAST_ORDER + ':' + customerId, null) : null, [customerId]);

  const value = useMemo(
    () => ({
      dataMode,
      backendError,
      purchasesDisabled: previewFlags.purchasesDisabled,
      submissionsDisabled: previewFlags.submissionsDisabled,
      stagingPreview: STAGING_PREVIEW,
      categories,
      products,
      services,
      offers,
      makers,
      reviews,
      blockedDates,
      settings,
      cart,
      cartCount,
      cartSubtotal,
      wishlist,
      wishlistCount,
      shoppingLoading, shoppingError, retryShopping,
      myRecentOrders,
      refreshStorefront,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      toggleWishlist,
      isWishlisted,
      validateCoupon,
      placeOrder,
      trackOrder,
      submitCustomRequest,
      submitServiceBooking,
      getLastOrder,
    }),
    [
      dataMode,
      backendError,
      previewFlags,
      categories,
      products,
      services,
      offers,
      makers,
      reviews,
      blockedDates,
      settings,
      cart,
      cartCount,
      cartSubtotal,
      wishlist,
      wishlistCount,
      shoppingLoading, shoppingError, retryShopping,
      myRecentOrders,
      refreshStorefront,
      addToCart,
      updateCartQty,
      removeFromCart,
      clearCart,
      toggleWishlist,
      isWishlisted,
      validateCoupon,
      placeOrder,
      trackOrder,
      submitCustomRequest,
      submitServiceBooking,
      getLastOrder,
    ]
  );

  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
