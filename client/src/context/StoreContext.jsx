import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { apiRequest } from '../services/apiClient';
import { normalizeStorefront } from '../services/storefront';
import { API_URL, PREVIEW } from '../config/constants';
import useShopper from './useShopper';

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

const StoreContext = createContext(null);

export function StoreProvider({ children }) {
  const [dataMode, setDataMode] = useState('connecting');
  const [backendError, setBackendError] = useState(null);

  const [categories, setCategories] = useState([]);
  const [products, setProducts] = useState([]);
  const [services, setServices] = useState([]);
  const [offers, setOffers] = useState([]);
  const [makers, setMakers] = useState([]);
  const [reviews, setReviews] = useState([]);
  const [blockedDates, setBlockedDates] = useState([]);
  const [settings,setSettings]=useState({});
  const shopper=useShopper();
  const {cartLines,wishlist,clearCart}=shopper;
  const cart=useMemo(()=>{
    const byId=new Map(products.map(p=>[p.id,p]));
    return cartLines.map(line=>({...byId.get(line.productId),...line}));
  },[products,cartLines]);
  const accountKey='mrcas_orders_'+shopper.user?.id;
  const [orderVersion,setOrderVersion]=useState(0);
  const myRecentOrders=useMemo(()=>shopper.user ? readStorage(accountKey,[]) : [],[accountKey,orderVersion]);
  const refreshing=useRef(false);
  const refreshStorefront = useCallback(async () => {
    if(refreshing.current) return;
    refreshing.current=true;
    try {
      const data = normalizeStorefront(await apiRequest('/storefront',{signal:AbortSignal.timeout(20000)}));
      setDataMode(data.dataMode || 'demo_store');
      setBackendError(null);
      if (Array.isArray(data.categories)) setCategories(data.categories);
      if (Array.isArray(data.products)) setProducts(data.products);
      if (Array.isArray(data.services)) setServices(data.services);
      if (Array.isArray(data.offers)) setOffers(data.offers);
      if (Array.isArray(data.makers)) setMakers(data.makers);
      if (Array.isArray(data.reviews)) setReviews(data.reviews);
      if (Array.isArray(data.blockedDates)) setBlockedDates(data.blockedDates);
      if (data.settings) setSettings(data.settings);
    } catch (err) {
      setBackendError(err.message);
      setDataMode('offline');
    } finally {refreshing.current=false}
  }, []);

  useEffect(() => {
    refreshStorefront();
    const onFocus = () => refreshStorefront();
    window.addEventListener('focus', onFocus);
    const interval = setInterval(refreshStorefront, 10000);
    const events = !PREVIEW && typeof EventSource !== 'undefined' ? new EventSource(`${API_URL}/pricing-events`) : null;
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

  const cartCount = useMemo(() => cart.reduce((sum, item) => sum + item.qty, 0), [cart]);
  const cartSubtotal = useMemo(
    () => cart.reduce((sum, item) => sum + Math.round((item.price || 0) * 100) * item.qty, 0) / 100,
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
      writeStorage(accountKey+'_last', createdOrder);
      writeStorage(accountKey, [
        {
          orderNumber: createdOrder.orderNumber,
          phone: createdOrder.phone,
          total: createdOrder.total,
          orderStatus: createdOrder.orderStatus,
          createdAt: createdOrder.createdAt,
        },
        ...myRecentOrders.slice(0, 9),
      ]);
      setOrderVersion(n=>n+1);
      await clearCart();
      refreshStorefront();
      return createdOrder;
    },
    [cart, refreshStorefront, accountKey, clearCart, myRecentOrders]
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
    if(!shopper.user) throw Error('Please sign in to request a booking.');
    if(dataMode==='demo_store') {
      const service=services.find(s=>s.id===form.serviceId);
      const {booking}=await apiRequest('/bookings',{method:'POST',headers:{'X-MRCAS':'shop'},body:JSON.stringify({
        ...form,serviceName:service?.name,venueType:'MRCAS campus',whatsappNumber:form.phone.slice(-10)
      })});
      return booking;
    }
    const res = await apiRequest('/customer/bookings', {
      method: 'POST',
      body: JSON.stringify(form),
    });
    shopper.reload();
    return res.booking;
  }, [shopper.user,shopper.reload,dataMode,services]);

  const getLastOrder=()=>shopper.user ? readStorage(accountKey+'_last',null) : null;
  const value = { ...shopper, dataMode, backendError, categories, products, services, offers, makers,
    reviews, blockedDates, settings, cart, cartCount, cartSubtotal, wishlistCount, myRecentOrders,
    refreshStorefront, validateCoupon, placeOrder, trackOrder, submitCustomRequest, submitServiceBooking, getLastOrder };
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
