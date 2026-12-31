import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import { apiRequest } from '../services/apiClient';
import { normalizeStorefront } from '../services/storefront';
import { API_URL, PREVIEW } from '../config/constants';
import useShopper from './useShopper';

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
  const [canBook,setCanBook]=useState(false);
  const [canRequest,setCanRequest]=useState(false);
  const [settings,setSettings]=useState({});
  const shopper=useShopper();
  const {cartLines,wishlist,clearCart}=shopper;
  const cart=useMemo(()=>{
    const byId=new Map(products.map(p=>[p.id,p]));
    return cartLines.map(line=>({...byId.get(line.productId),...line}));
  },[products,cartLines]);
  const refreshing=useRef(false);
  const refreshStorefront = useCallback(async () => {
    if(refreshing.current) return;
    refreshing.current=true;
    try {
      const data = normalizeStorefront(await apiRequest('/storefront',{signal:AbortSignal.timeout(20000)}));
      setCanBook(data.previewFlags?.submissionsDisabled===false && !PREVIEW);
      setCanRequest(false);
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
      setCanBook(false);setDataMode('offline');
    } finally {refreshing.current=false}
  }, []);

  useEffect(() => {
    refreshStorefront();
    const onFocus = () => refreshStorefront();
    window.addEventListener('focus', onFocus);
    // Avoid campus-NAT rate-limit spikes: SSE + focus handle instant updates; poll every 2 min as fallback.
    const interval = setInterval(refreshStorefront, 120000);
    const events = !PREVIEW && import.meta.env.VITE_POLL_ONLY !== 'true' && typeof EventSource !== 'undefined'
      ? new EventSource(`${API_URL}/pricing-events`) : null;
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

      const res = await apiRequest('/orders', {headers:{'X-MRCAS':'shop'},
        method: 'POST',
        body: JSON.stringify(payload),
      });

      const createdOrder = res.order;
      await clearCart();
      refreshStorefront();
      return createdOrder;
    },
    [cart, refreshStorefront, clearCart]
  );

  const trackOrder = useCallback(async (orderNumber, phone) => {
    const res = await apiRequest('/orders/track', {
      method: 'POST',
      body: JSON.stringify({ orderNumber, phone }),
    });
    return res.order;
  }, []);

  const submitCustomRequest = useCallback(async (form) => {
    const res = await apiRequest('/customer/custom-requests', {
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
        ...form,serviceName:service?.name,whatsappNumber:form.phone.slice(-10)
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

  const cancelOrder=useCallback(id=>apiRequest('/customer/orders/'+encodeURIComponent(id)+'/cancel',
    {method:'POST',body:'{}'}),[]);
  const loadHistory=useCallback(()=>apiRequest('/customer/history'),[]);
  const changeBooking=useCallback((id,body)=>apiRequest('/customer/bookings/'+encodeURIComponent(id),
    {method:'PATCH',body:JSON.stringify(body)}),[]);
  const value = { ...shopper, canRequest, canBook, dataMode, backendError, categories, products, services, offers, makers,
    reviews, blockedDates, settings, cart, cartCount, cartSubtotal, wishlistCount, loadHistory, changeBooking, cancelOrder,
    refreshStorefront, validateCoupon, placeOrder, trackOrder, submitCustomRequest, submitServiceBooking };
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
