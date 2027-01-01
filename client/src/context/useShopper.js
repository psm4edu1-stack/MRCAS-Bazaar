import {startTransition,useCallback, useEffect, useRef, useState} from 'react';
import {useLocation,useNavigate} from 'react-router-dom';
import {apiRequest} from '../services/apiClient';
import {returnPath} from '../pages/customer/phoneEntry.mjs';
import {PREVIEW} from '../config/constants';
import {useToast} from './ToastContext';

const empty={user:null,cart:[],wishlist:[],bookings:[]};
const post=(path,data={},method='POST')=>apiRequest('/customer/'+path,{method,body:JSON.stringify(data)});
export default function useShopper() {
  const [state,setState]=useState(empty);
  const [ready,setReady]=useState(PREVIEW);
  const [sessionError,setError]=useState('');
  const location=useLocation(), navigate=useNavigate();
  const {showToast}=useToast();
  const generation=useRef(0);
  const busy=useRef(false);
  const reload=useCallback(async()=>{
    if (PREVIEW || busy.current) return;
    const current=++generation.current;
    try {
      const result=await apiRequest('/customer/session');
      if (current===generation.current) {setState(result);setError('');}
    } catch {
      if (current===generation.current) {setState(empty);setError('Cannot reach the account service. Please retry.');}
    } finally { if(current===generation.current) setReady(true); }
  },[]);
  useEffect(()=>{
    reload();
    addEventListener('focus',reload);
    addEventListener('pageshow',reload);
    return ()=>{removeEventListener('focus',reload);removeEventListener('pageshow',reload)};
  },[reload]);

  async function mutate(action, signedIn=state.user) {
    if (!signedIn) {
      const message='Sign in to save products to your cart or wishlist.';
      navigate('/login',{state:{from:location.pathname+location.search,action,message,returnY:window.scrollY}});
      return false;
    }
    if (busy.current) return false;
    busy.current=true;
    const current=++generation.current;
    try {
      const result=await post(action.path,action.data,action.method);
      if (current===generation.current) { setState(old=>({...old,...result,user:{...old.user,...result.user,phoneVerified:old.user?.phone===result.user?.phone&&old.user?.phoneVerified}})); if(action.message)showToast(action.message); }
      return true;
    } catch(err) {
      if(err.status===401){setState(empty);navigate('/login',{state:{from:location.pathname,action}})}
      showToast(err.message,'error');
      return false;
    } finally {busy.current=false}
  }
  async function authenticate(mode, payloadOrEmail, password) {
    const body = typeof payloadOrEmail === 'object' && payloadOrEmail !== null
      ? payloadOrEmail
      : { email: payloadOrEmail, password };
    generation.current++;
    const result = await post(mode, body);
    setState(result); setReady(true); setError('');
    const { from, action, returnY } = location.state || {};
    if (action && ['cart', 'wishlist'].includes(action.path)) await mutate(action, result.user);
    await reload();
    const safe = typeof from === 'string' && /^\/(?![\/\\])/.test(from);
    navigate(safe ? returnPath(from) : '/account', { replace: true, state: { returnY } });
  }
  async function logout() {
    try {
      await post('logout');
      generation.current++;
      startTransition(()=>{setState(empty);navigate('/',{replace:true});reload();});
      showToast('Signed out');
    } catch(err) { showToast(err.message,'error'); }
  }
  const addToCart=(product,opts={})=>mutate({path:'cart',data:{
    productId:product.id,qty:1,selectedSize:product.sizes?.[0]||'',selectedColour:product.colours?.[0]||'',...opts
  },message:'Added to cart'});
  const removeFromCart=key=>mutate({path:'cart/'+encodeURIComponent(key),method:'DELETE'});
  const isWishlisted=id=>state.wishlist.includes(id);
  return {
    registrationClosed:state.registrationClosed===true,googleEnabled:state.googleEnabled===true,user:state.user,cartLines:state.cart,wishlist:state.wishlist,bookings:state.bookings,
    ready,sessionError,authenticate,logout,reload,addToCart,removeFromCart,isWishlisted,
    saveProfile:data=>mutate({path:'profile',data,message:'Profile updated'}),
    moveToCart:p=>mutate({path:'move',data:{productId:p.id,selectedSize:p.sizes?.[0]||'',selectedColour:p.colours?.[0]||''},message:'Moved to cart'}),
    clearCart:()=>mutate({path:'cart',method:'DELETE'}),
    updateCartQty:(cartKey,qty)=>qty<=0 ? removeFromCart(cartKey) : mutate({path:'quantity',data:{cartKey,qty}}),
    toggleWishlist:id=>isWishlisted(id)
      ? mutate({path:'wishlist/'+encodeURIComponent(id),method:'DELETE',message:'Removed from wishlist'})
      : mutate({path:'wishlist',data:{productId:id},message:'Saved to wishlist'}),
  };
}
